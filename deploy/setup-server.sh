#!/usr/bin/env bash
# Nosso Lar: preparo único do servidor (Ubuntu 24.04; feito para a e2-micro gratuita do
# Google Cloud, mas serve em qualquer VM Ubuntu, inclusive a da Oracle).
#
# Rode com o seu usuário da VM (com sudo), na própria VM:
#   bash setup-server.sh
#   DOMAIN=casa.exemplo.com.br bash setup-server.sh   # domínio próprio em vez de <IP>.sslip.io
#
# Pode rodar de novo à vontade: cada passo confere o que já existe antes de mexer.
# Nunca sobrescreve o `.env`, o banco nem as fotos.
set -euo pipefail

APP_USER="nossolar"
BASE="/srv/nosso-lar"
NODE_MAJOR="22"
SWAP_FILE="/swapfile"
SWAP_SIZE_MB="2048"

log() { printf '\n\033[1;34m==>\033[0m %s\n' "$*"; }
ok() { printf '    \033[32mok\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mErro:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -ne 0 ] || die "rode como o usuário ubuntu, não como root (o script usa sudo quando precisa)."
sudo -n true 2>/dev/null || sudo -v || die "este usuário precisa de sudo."
command -v apt-get >/dev/null || die "este script é para Ubuntu/Debian."

if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  [ "${ID:-}" = "ubuntu" ] || log "Aviso: pensado para Ubuntu 24.04; este sistema é ${PRETTY_NAME:-desconhecido}."
fi

export DEBIAN_FRONTEND=noninteractive

# ---------------------------------------------------------------------------
log "1/9 Pacotes base"
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg openssl sqlite3 \
  build-essential python3 debian-keyring debian-archive-keyring apt-transport-https \
  cron iptables iptables-persistent netfilter-persistent
ok "pacotes base instalados"

# ---------------------------------------------------------------------------
log "2/9 Swap de 2 GB (a micro AMD tem só 1 GB de RAM)"
if [ "$(swapon --show --noheadings | wc -l)" -gt 0 ]; then
  ok "já existe swap ativa: $(swapon --show --noheadings | awk '{print $1" "$3}' | paste -sd, -)"
else
  if [ ! -f "$SWAP_FILE" ]; then
    sudo fallocate -l "${SWAP_SIZE_MB}M" "$SWAP_FILE" \
      || sudo dd if=/dev/zero of="$SWAP_FILE" bs=1M count="$SWAP_SIZE_MB" status=none
    sudo chmod 600 "$SWAP_FILE"
    sudo mkswap "$SWAP_FILE" >/dev/null
  fi
  sudo swapon "$SWAP_FILE"
  ok "swap de 2 GB ativada em $SWAP_FILE"
fi
if ! grep -qE "^${SWAP_FILE}[[:space:]]" /etc/fstab; then
  echo "$SWAP_FILE none swap sw 0 0" | sudo tee -a /etc/fstab >/dev/null
  ok "swap registrada no /etc/fstab"
fi

# ---------------------------------------------------------------------------
log "3/9 Node.js ${NODE_MAJOR} (NodeSource)"
if command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" = "$NODE_MAJOR" ]; then
  ok "Node $(node -v) já instalado"
else
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash -
  sudo apt-get install -y nodejs
  ok "Node $(node -v) instalado"
fi

# ---------------------------------------------------------------------------
log "4/9 Caddy (repositório oficial)"
if command -v caddy >/dev/null; then
  ok "Caddy $(caddy version | awk '{print $1}') já instalado"
else
  curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
  ok "Caddy instalado"
fi

# ---------------------------------------------------------------------------
log "5/9 Firewall interno (iptables)"
# No Google Cloud o iptables da VM já aceita tudo (quem filtra é o firewall da VPC, no console),
# então estas regras só reforçam. A imagem da Oracle, ao contrário, termina num REJECT: as
# portas 80 e 443 entram ANTES dele (sem ufw por cima, que brigaria com essas regras).
abrir_porta() {
  local porta="$1"
  if sudo iptables -C INPUT -p tcp --dport "$porta" -m state --state NEW -j ACCEPT 2>/dev/null; then
    ok "porta $porta já liberada"
    return
  fi
  local linha
  linha="$(sudo iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" {print $1; exit}')"
  if [ -n "$linha" ]; then
    sudo iptables -I INPUT "$linha" -p tcp --dport "$porta" -m state --state NEW -j ACCEPT
  else
    sudo iptables -A INPUT -p tcp --dport "$porta" -m state --state NEW -j ACCEPT
  fi
  ok "porta $porta liberada"
}
abrir_porta 80
abrir_porta 443
# HTTP/3 (QUIC) do Caddy usa UDP 443; é opcional, o navegador cai para HTTPS comum.
if ! sudo iptables -C INPUT -p udp --dport 443 -j ACCEPT 2>/dev/null; then
  linha="$(sudo iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" {print $1; exit}')"
  if [ -n "$linha" ]; then
    sudo iptables -I INPUT "$linha" -p udp --dport 443 -j ACCEPT
  else
    sudo iptables -A INPUT -p udp --dport 443 -j ACCEPT
  fi
fi
sudo netfilter-persistent save >/dev/null
ok "regras salvas (netfilter-persistent)"

# ---------------------------------------------------------------------------
log "6/9 Usuário do serviço e pastas"
if id "$APP_USER" >/dev/null 2>&1; then
  ok "usuário $APP_USER já existe"
else
  sudo useradd --system --create-home --home-dir "/home/$APP_USER" --shell /usr/sbin/nologin "$APP_USER"
  ok "usuário $APP_USER criado"
fi

sudo mkdir -p "$BASE/releases" "$BASE/shared/tmp" "$BASE/shared/storage" "$BASE/backups"
# O usuário do deploy (ubuntu) envia as releases (scp/ssh); o nossolar só precisa ler o código e escrever em shared/.
sudo chown "$(id -un):$(id -gn)" "$BASE" "$BASE/releases"
sudo chown -R "$APP_USER:$APP_USER" "$BASE/shared" "$BASE/backups"
sudo chmod 755 "$BASE" "$BASE/releases"
sudo chmod 750 "$BASE/backups"
ok "estrutura em $BASE"

# ---------------------------------------------------------------------------
log "7/9 Arquivo .env"
CADDYFILE="/etc/caddy/Caddyfile"
DOMAIN_INFORMADO="${DOMAIN:-}"

descobrir_ip() {
  # 1) metadados do Google Cloud; 2) da Oracle; 3) serviços de "qual é meu IP".
  local ip
  local gcp='http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip'
  ip="$(curl -fsS --max-time 5 -H 'Metadata-Flavor: Google' "$gcp" 2>/dev/null || true)"
  if [ -n "$ip" ]; then
    printf '%s' "$ip"
    return
  fi
  ip="$(curl -fsS --max-time 5 -H 'Authorization: Bearer Oracle' http://169.254.169.254/opc/v2/vnics/ 2>/dev/null \
    | sed -n 's/.*"publicIp"[[:space:]]*:[[:space:]]*"\([0-9.]*\)".*/\1/p' | head -1 || true)"
  [ -n "$ip" ] || ip="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || true)"
  [ -n "$ip" ] || ip="$(curl -fsS --max-time 5 https://ifconfig.me 2>/dev/null || true)"
  printf '%s' "$ip"
}

if [ -z "$DOMAIN_INFORMADO" ] && [ -f "$CADDYFILE" ] && grep -q '^# nosso-lar: dominio ' "$CADDYFILE"; then
  # Rodando de novo sem DOMAIN: mantém o domínio já configurado.
  DOMAIN="$(sed -n 's/^# nosso-lar: dominio //p' "$CADDYFILE" | head -1)"
elif [ -n "$DOMAIN_INFORMADO" ]; then
  DOMAIN="$DOMAIN_INFORMADO"
else
  IP_PUBLICO="$(descobrir_ip)"
  [ -n "$IP_PUBLICO" ] || die "não consegui descobrir o IP público. Rode de novo com DOMAIN=<IP>.sslip.io (ou seu domínio)."
  DOMAIN="${IP_PUBLICO}.sslip.io"
fi
ok "domínio: $DOMAIN"

ENV_FILE="$BASE/shared/.env"
if sudo test -f "$ENV_FILE"; then
  ok ".env já existe, não vou sobrescrever ($ENV_FILE)"
  if [ -n "$DOMAIN_INFORMADO" ]; then
    sudo sed -i "s|^APP_URL=.*|APP_URL=https://${DOMAIN}|" "$ENV_FILE"
    ok "APP_URL ajustada para https://${DOMAIN} (única linha alterada)"
  fi
else
  APP_KEY="$(openssl rand -base64 48 | tr -d '\n=+/' | cut -c1-48)"
  sudo tee "$ENV_FILE" >/dev/null <<ENVEOF
# Nosso Lar, produção. Criado por deploy/setup-server.sh.
# Depois de editar: sudo systemctl restart nosso-lar
NODE_ENV=production
HOST=127.0.0.1
PORT=3333
# Fuso do casal: "hoje" (mês atual, fechamentos) segue o relógio de Brasília (R2).
TZ=America/Sao_Paulo
LOG_LEVEL=info
SESSION_DRIVER=cookie

# URL pública (HTTPS). O QR Code do convite usa este endereço.
APP_URL=https://${DOMAIN}

# Chave que cifra cookies e sessão. Se mudar, todo mundo é deslogado. Guarde uma cópia segura.
APP_KEY=${APP_KEY}
ENVEOF
  sudo chown "$APP_USER:$APP_USER" "$ENV_FILE"
  sudo chmod 600 "$ENV_FILE"
  ok ".env criado com APP_KEY aleatória"
fi

# ---------------------------------------------------------------------------
log "8/9 Serviço systemd (nosso-lar) e Caddy"
# O Adonis lê NODE_ENV do processo ANTES de abrir o .env (é daí que vem `secure` nos
# cookies), por isso o systemd carrega o arquivo com EnvironmentFile. O .env também fica
# ligado dentro da release, para os comandos `node ace` (migrações).
sudo tee /etc/systemd/system/nosso-lar.service >/dev/null <<UNITEOF
[Unit]
Description=Nosso Lar (AdonisJS)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
Group=${APP_USER}
WorkingDirectory=${BASE}/current
EnvironmentFile=${BASE}/shared/.env
ExecStart=/usr/bin/node bin/server.js
Restart=always
RestartSec=3
# Limite de memória para a micro de 1 GB não travar a VM inteira se algo vazar.
MemoryMax=800M
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=${BASE}/shared
SyslogIdentifier=nosso-lar

[Install]
WantedBy=multi-user.target
UNITEOF
sudo systemctl daemon-reload
sudo systemctl enable nosso-lar >/dev/null 2>&1
ok "nosso-lar.service instalado (só sobe depois do primeiro deploy)"

# Caddy: HTTPS automático (Let's Encrypt). Corpo de até 20 MB: cobre a foto de 5 MB e o
# limite do bodyparser (config/bodyparser.ts).
sudo tee "$CADDYFILE" >/dev/null <<CADDYEOF
# nosso-lar: dominio ${DOMAIN}
# Gerado por deploy/setup-server.sh. Para trocar de domínio, rode o setup de novo com
# DOMAIN=novo.dominio (ou edite a linha do domínio abaixo e: sudo systemctl reload caddy).
${DOMAIN} {
	encode zstd gzip

	request_body {
		max_size 20MB
	}

	# O Caddy envia X-Forwarded-For/Proto/Host; o Adonis confia em conexões de loopback.
	reverse_proxy 127.0.0.1:3333
}
CADDYEOF
if sudo caddy validate --config "$CADDYFILE" --adapter caddyfile >/dev/null 2>&1; then
  sudo systemctl enable caddy >/dev/null 2>&1
  sudo systemctl reload caddy 2>/dev/null || sudo systemctl restart caddy
  ok "Caddyfile válido, Caddy recarregado"
else
  sudo caddy validate --config "$CADDYFILE" --adapter caddyfile || true
  die "o Caddyfile não passou na validação (veja a saída acima)."
fi

# ---------------------------------------------------------------------------
log "9/9 Backup diário (cron)"
sudo tee /usr/local/bin/nosso-lar-backup >/dev/null <<'BKEOF'
#!/usr/bin/env bash
# Backup do Nosso Lar: cópia consistente do SQLite + tar das fotos. Guarda 14 dias.
set -euo pipefail

BASE="/srv/nosso-lar"
DEST="$BASE/backups"
DB="$BASE/shared/tmp/db.sqlite3"
FOTOS="$BASE/shared/storage"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

mkdir -p "$DEST"
umask 077

if [ -f "$DB" ]; then
  sqlite3 "$DB" ".timeout 10000" ".backup '$DEST/db-$STAMP.sqlite3'"
  gzip -f "$DEST/db-$STAMP.sqlite3"
else
  echo "Aviso: $DB ainda não existe, nada a copiar do banco." >&2
fi

if [ -d "$FOTOS" ]; then
  tar -czf "$DEST/storage-$STAMP.tar.gz" -C "$BASE/shared" storage
fi

find "$DEST" -maxdepth 1 -type f \( -name 'db-*.sqlite3.gz' -o -name 'storage-*.tar.gz' \) -mtime +14 -delete
echo "Backup $STAMP concluído em $DEST"
BKEOF
sudo chmod 755 /usr/local/bin/nosso-lar-backup

# Roda como nossolar (dono dos arquivos), todo dia às 03:15 UTC.
sudo tee /etc/cron.d/nosso-lar-backup >/dev/null <<CRONEOF
# Backup diário do Nosso Lar (banco + fotos), 14 dias de retenção.
15 3 * * * ${APP_USER} /usr/local/bin/nosso-lar-backup >> ${BASE}/backups/backup.log 2>&1
CRONEOF
sudo chmod 644 /etc/cron.d/nosso-lar-backup
ok "cron diário às 03:15 UTC (/usr/local/bin/nosso-lar-backup)"

# ---------------------------------------------------------------------------
cat <<FIM

Servidor pronto.

  Endereço do app : https://${DOMAIN}
  Arquivo .env    : ${BASE}/shared/.env  (confira o APP_URL)
  Backups         : ${BASE}/backups

Próximo passo, na sua máquina: SERVER=<usuario>@<IP> SSH_KEY=<chave> bash deploy/deploy.sh

Lembrete: as portas 80 e 443 precisam estar liberadas também no firewall do provedor
(Google Cloud: "Allow HTTP/HTTPS traffic" na VM).
FIM
