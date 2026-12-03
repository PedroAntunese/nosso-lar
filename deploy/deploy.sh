#!/usr/bin/env bash
# Nosso Lar: publica uma versão nova no servidor. Rode na SUA máquina (Git Bash), na raiz
# do projeto ou de qualquer lugar:
#
#   SERVER=ubuntu@203.0.113.10 SSH_KEY=~/.ssh/oracle.key bash deploy/deploy.sh
#
# Variáveis:
#   SERVER       obrigatória. usuario@ip do servidor (o mesmo do setup-server.sh)
#   SSH_KEY      caminho da chave privada (opcional se o ssh já a encontra sozinho)
#   SSH_PORT     porta do ssh (padrão 22)
#   KEEP         releases guardadas (padrão 5)
#   SKIP_BUILD   1 para reaproveitar o build/ atual em vez de gerar de novo
#
# Fluxo: build local -> envio -> npm ci no servidor -> migração -> teste da release numa
# porta à parte -> troca do symlink `current` -> reinício -> conferência. Se a migração ou o
# teste falharem, `current` continua apontando para a versão que já estava no ar.
set -euo pipefail

log() { printf '\n\033[1;34m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mErro:\033[0m %s\n' "$*" >&2; exit 1; }

SERVER="${SERVER:-}"
SSH_KEY="${SSH_KEY:-}"
SSH_PORT="${SSH_PORT:-22}"
KEEP="${KEEP:-5}"
SKIP_BUILD="${SKIP_BUILD:-0}"
BASE="/srv/nosso-lar"

[ -n "$SERVER" ] || die "informe o servidor: SERVER=ubuntu@IP bash deploy/deploy.sh"
for cmd in node npm ssh scp tar; do
  command -v "$cmd" >/dev/null || die "não encontrei '$cmd' no PATH (use o Git Bash)."
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
[ -f ace.js ] || die "não achei o ace.js em $ROOT; rode a partir do projeto Nosso Lar."

# O ssh do Windows (OpenSSH) e o do Git Bash aceitam o mesmo formato de -i.
SSH_OPTS=(-p "$SSH_PORT" -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -o ServerAliveCountMax=6)
SCP_OPTS=(-P "$SSH_PORT" -o StrictHostKeyChecking=accept-new)
if [ -n "$SSH_KEY" ]; then
  [ -f "$SSH_KEY" ] || die "chave SSH não encontrada: $SSH_KEY"
  SSH_OPTS+=(-i "$SSH_KEY" -o IdentitiesOnly=yes)
  SCP_OPTS+=(-i "$SSH_KEY" -o IdentitiesOnly=yes)
fi
# shellcheck disable=SC2029  # a expansão no cliente é intencional
remoto() { ssh "${SSH_OPTS[@]}" "$SERVER" "$@"; }

RELEASE="$(date -u +%Y%m%d%H%M%S)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# ---------------------------------------------------------------------------
log "1/5 Conferindo o servidor ($SERVER)"
remoto "test -d $BASE/releases && sudo -n test -f $BASE/shared/.env" \
  || die "o servidor não está preparado (falta $BASE ou shared/.env). Rode deploy/setup-server.sh nele primeiro, e confira se o ssh e o sudo funcionam."

# ---------------------------------------------------------------------------
if [ "$SKIP_BUILD" = "1" ] && [ -d build/public/assets ]; then
  log "2/5 Reaproveitando o build/ existente (SKIP_BUILD=1)"
else
  log "2/5 Build de produção (NODE_ENV=production: sem isso o PWA sai sem service worker, P39)"
  NODE_ENV=production node ace build
fi
[ -f build/bin/server.js ] || die "o build não gerou build/bin/server.js."
[ -f build/package-lock.json ] || die "o build não trouxe o package-lock.json (o servidor precisa dele para o npm ci)."
[ -d build/public/assets ] || die "o build não trouxe public/assets (o Vite não rodou?)."
grep -q "serviceWorker" build/public/assets/*.js \
  || die "o build não registra o service worker: gere com NODE_ENV=production (P39)."

# ---------------------------------------------------------------------------
log "3/5 Empacotando e enviando a release $RELEASE"
# node_modules, .env, tmp e storage nunca vão: o servidor instala as dependências para a
# arquitetura dele e usa o .env e as pastas de dados de shared/.
tar -czf "$WORK/release.tgz" -C build \
  --exclude='./node_modules' --exclude='./.env' --exclude='./tmp' --exclude='./storage' \
  --exclude='./tests' --exclude='./vite.config.js' --exclude='*.map' .
du -h "$WORK/release.tgz" | awk '{print "    pacote: " $1}'
# Os arquivos vão para a home do usuário (caminho relativo) e o scp roda de dentro de
# $WORK: assim o Git Bash não precisa converter caminhos /tmp para o ssh do Windows.
( cd "$WORK" && scp "${SCP_OPTS[@]}" release.tgz "$SERVER:nosso-lar-$RELEASE.tgz" )

# ---------------------------------------------------------------------------
log "4/5 Instalando no servidor"
# O script abaixo roda no servidor. Qualquer erro interrompe tudo (set -e) e a release
# incompleta é apagada, sem tocar no `current`.
cat > "$WORK/remoto.sh" <<'REMOTE'
set -euo pipefail

BASE="/srv/nosso-lar"
REL="$BASE/releases/$RELEASE"
PACOTE="$HOME/nosso-lar-$RELEASE.tgz"
APP_USER="nossolar"
PORTA_TESTE=3334
TROCOU=0
PREV=""
CANDIDATO_PID=""
PIDFILE=""
LOG_TESTE="/tmp/nosso-lar-teste-$RELEASE.log"

say() { printf '    %s\n' "$*"; }

parar_candidato() {
  if [ -n "$PIDFILE" ] && [ -f "$PIDFILE" ]; then
    sudo kill "$(cat "$PIDFILE")" 2>/dev/null || true
    sudo rm -f "$PIDFILE"
  fi
  wait 2>/dev/null || true
  CANDIDATO_PID=""
}

limpar() {
  status=$?
  [ -n "$CANDIDATO_PID" ] && parar_candidato
  rm -f "$LOG_TESTE"
  rm -f "$PACOTE"
  if [ "$status" -ne 0 ] && [ "$TROCOU" -eq 0 ]; then
    echo "    falhou antes da troca: 'current' continua na versão anterior." >&2
    rm -rf "$REL"
  fi
}
trap limpar EXIT

saude() {  # saude PORTA: espera até 45 s por HTTP 200/302 em /
  local porta="$1" codigo=""
  for _ in $(seq 1 45); do
    codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${porta}/" || true)"
    case "$codigo" in 200|302) say "health ok na porta $porta (HTTP $codigo)"; return 0 ;; esac
    sleep 1
  done
  say "health falhou na porta $porta (último HTTP: ${codigo:-nenhum})" >&2
  return 1
}

mkdir -p "$REL"
tar -xzf "$PACOTE" -C "$REL"
# O tar vindo do Windows pode trazer permissões estranhas; o serviço roda como outro usuário.
chmod -R u=rwX,go=rX "$REL"

say "npm ci --omit=dev (compila better-sqlite3/sharp para $(uname -m); pode levar alguns minutos)"
( cd "$REL" && NODE_OPTIONS="--max-old-space-size=768" npm ci --omit=dev --no-audit --no-fund )

# Dados e configuração ficam em shared/ e aparecem dentro da release por symlink:
#   tmp/ (banco: app.tmpPath), storage/ (fotos: app.makePath('storage')) e .env.
rm -rf "$REL/tmp" "$REL/storage" "$REL/.env"
ln -s "$BASE/shared/tmp" "$REL/tmp"
ln -s "$BASE/shared/storage" "$REL/storage"
ln -s "$BASE/shared/.env" "$REL/.env"

# Cópia de segurança antes de mexer no banco (só se já houver banco).
if [ -f "$BASE/shared/tmp/db.sqlite3" ] && [ -x /usr/local/bin/nosso-lar-backup ]; then
  say "backup antes da migração"
  sudo -u "$APP_USER" /usr/local/bin/nosso-lar-backup
fi

say "migrações (node ace migration:run --force)"
( cd "$REL" && sudo -u "$APP_USER" env NODE_ENV=production node ace migration:run --force )

say "testando a release numa porta à parte ($PORTA_TESTE) antes de trocar"
PIDFILE="/tmp/nosso-lar-teste-$RELEASE.pid"
# shellcheck disable=SC2024  # o log é do usuário que faz o deploy, de propósito
sudo -u "$APP_USER" bash -c 'echo $$ > "$1"; cd "$2"; exec timeout 120 env NODE_ENV=production PORT="$3" node bin/server.js'   _ "$PIDFILE" "$REL" "$PORTA_TESTE" >"$LOG_TESTE" 2>&1 </dev/null &
CANDIDATO_PID=1
if ! saude "$PORTA_TESTE"; then
  echo "--- saída da release de teste ---" >&2
  tail -n 30 "$LOG_TESTE" >&2 || true
  exit 1
fi
parar_candidato
rm -f "$LOG_TESTE"

PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"
say "trocando current -> $REL"
ln -sfn "$REL" "$BASE/current.novo"
mv -T "$BASE/current.novo" "$BASE/current"
TROCOU=1

sudo systemctl restart nosso-lar
if ! saude 3333; then
  echo "    o serviço não respondeu depois da troca." >&2
  sudo journalctl -u nosso-lar -n 30 --no-pager >&2 || true
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    echo "    voltando para $PREV" >&2
    ln -sfn "$PREV" "$BASE/current.novo"
    mv -T "$BASE/current.novo" "$BASE/current"
    sudo systemctl restart nosso-lar || true
  fi
  exit 1
fi

# Mantém as últimas $KEEP releases (nunca apaga a que está no ar).
ATUAL="$(readlink -f "$BASE/current")"
# shellcheck disable=SC2012  # nomes são só timestamps
ls -1 "$BASE/releases" | sort -r | tail -n +"$((KEEP + 1))" | while read -r antiga; do
  [ "$BASE/releases/$antiga" = "$ATUAL" ] && continue
  say "removendo release antiga $antiga"
  rm -rf "${BASE:?}/releases/$antiga"
done
REMOTE
( cd "$WORK" && scp "${SCP_OPTS[@]}" remoto.sh "$SERVER:nosso-lar-deploy-$RELEASE.sh" )
remoto "RELEASE=$RELEASE KEEP=$KEEP bash nosso-lar-deploy-$RELEASE.sh; status=\$?; rm -f nosso-lar-deploy-$RELEASE.sh; exit \$status"

# ---------------------------------------------------------------------------
log "5/5 Pronto"
APP_URL="$(remoto "sudo -n sed -n 's/^APP_URL=//p' $BASE/shared/.env | head -1" 2>/dev/null || true)"
echo "    release $RELEASE no ar${APP_URL:+: $APP_URL}"
echo "    logs: ssh $SERVER 'journalctl -u nosso-lar -f'"
