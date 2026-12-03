# Deploy no Google Cloud (e2-micro gratuita)

Como colocar o Nosso Lar no ar numa VM e2-micro do free tier do Google Cloud (D05), com SQLite no próprio
servidor (D02) e fotos em disco (D03). Os scripts ficam em `deploy/`:

| Script | Onde roda | Para quê |
| --- | --- | --- |
| `deploy/setup-server.sh` | no servidor, **uma vez** | instala Node, Caddy, firewall, serviço, `.env` e backup |
| `deploy/deploy.sh` | na sua máquina (Git Bash), **a cada versão** | build, envio, migração e troca da versão no ar |

## O que o servidor precisa ter

- **e2-micro** (1 GB de RAM) numa região do free tier: `us-west1`, `us-central1` ou `us-east1`.
- **Ubuntu 24.04 LTS** (x86/64), **disco padrão** ("Standard persistent disk") de até 30 GB.
  O disco "Balanced", que vem marcado por padrão, é cobrado.
- **IP externo**, de preferência **estático** (o efêmero muda quando a VM é parada e ligada, e o
  endereço `IP.sslip.io` muda junto).
- **"Allow HTTP traffic" e "Allow HTTPS traffic"** marcados na VM (firewall da VPC, portas 80/443).
- **Chave SSH** cadastrada na VM. O `USUARIO` dos comandos abaixo é o nome que aparece no fim da
  chave pública (ex.: `ssh-ed25519 AAAA... pedro` → `pedro`).

Os scripts também servem para qualquer outra VM Ubuntu 24.04 (por exemplo, a da Oracle).

Na sua máquina: Git Bash com `ssh`, `scp`, `tar`, Node e `npm` (os mesmos de desenvolvimento).

## Primeira instalação

1. Copie o script para o servidor e rode (troque `IP` e o caminho da chave):

   ```sh
   scp -i ~/.ssh/nossolar deploy/setup-server.sh USUARIO@IP:
   ssh -i ~/.ssh/nossolar USUARIO@IP 'bash setup-server.sh'
   ```

   Sem domínio próprio, nada mais a informar: o endereço será `https://IP.sslip.io` (o
   [sslip.io](https://sslip.io) devolve o próprio IP como nome, e o Caddy consegue o certificado
   HTTPS sozinho). Com domínio próprio, veja [Trocar para domínio próprio](#trocar-para-domínio-próprio).

   O script instala Node 22, Caddy, `sqlite3` e ferramentas de compilação; cria 2 GB de swap se
   não houver; reforça as portas 80/443 no `iptables` da VM (no Google Cloud ele já aceita tudo; na Oracle
   as regras entram antes do `REJECT`, com `netfilter-persistent save`); cria o usuário `nossolar`, as pastas, o `.env`, o serviço
   `nosso-lar` e o backup diário. Pode rodar de novo sem medo: não sobrescreve `.env`, banco nem fotos.

2. Confira o `.env` que ele criou e ajuste se precisar:

   ```sh
   ssh -i ~/.ssh/nossolar USUARIO@IP 'sudo cat /srv/nosso-lar/shared/.env'
   ssh -t -i ~/.ssh/nossolar USUARIO@IP 'sudo nano /srv/nosso-lar/shared/.env'
   ```

   | Variável | Valor | Observação |
   | --- | --- | --- |
   | `NODE_ENV` | `production` | liga o cookie `secure` e o modo offline do PWA |
   | `HOST` / `PORT` | `127.0.0.1` / `3333` | só o Caddy fala com o app |
   | `APP_URL` | `https://IP.sslip.io` | usada no QR Code do convite; tem de ser a URL pública com `https` |
   | `APP_KEY` | gerada aleatória | cifra cookies e sessões. **Guarde uma cópia**; se mudar, todos são deslogados |
   | `TZ` | `America/Sao_Paulo` | veja a nota abaixo |
   | `SESSION_DRIVER` | `cookie` | sessão dentro do cookie, sem estado no servidor |

   > **Fuso horário.** O servidor usa `TZ=America/Sao_Paulo` para que "hoje" (fechar o mês, mês
   > atual) siga o relógio de Brasília (R2). Com `UTC`, o dia viraria às 21h. Defina isso antes de
   > ter dados: trocar depois desloca a leitura dos horários já gravados.

3. Faça o primeiro deploy (próxima seção). O serviço só sobe depois dele.

## Cada deploy

Na raiz do projeto, no Git Bash:

```sh
SERVER=USUARIO@IP SSH_KEY=~/.ssh/nossolar bash deploy/deploy.sh
```

O script:

1. roda `NODE_ENV=production node ace build` (sem `NODE_ENV=production` o PWA sai sem service
   worker, P39) e recusa seguir se o build não tiver o registro do service worker;
2. empacota `build/` (sem `node_modules`, `.env`, `tmp`, `storage`) e envia por `scp` para uma
   release nova em `/srv/nosso-lar/releases/AAAAMMDDHHMMSS`;
3. no servidor, roda `npm ci --omit=dev` (compila o `better-sqlite3` e baixa o `sharp` para a
   arquitetura de lá; na e2-micro pode levar alguns minutos);
4. liga `tmp/`, `storage/` e `.env` da release a `/srv/nosso-lar/shared/` por symlink, então o
   banco (`tmp/db.sqlite3`) e as fotos (`storage/uploads`) sobrevivem a qualquer troca de versão;
5. faz um backup, roda `node ace migration:run --force` e sobe a release numa porta de teste
   (3334) para conferir que responde;
6. só então troca o symlink `current`, reinicia o serviço e confere `http://127.0.0.1:3333/`
   (HTTP 200 ou 302). Se essa conferência falhar, volta para a versão anterior;
7. mantém as 5 últimas releases (`KEEP=10` muda isso).

Se a migração ou o teste da porta 3334 falharem, o `current` **não** é trocado e a versão que
estava no ar continua nela. Outras variáveis: `SSH_PORT` (padrão 22) e `SKIP_BUILD=1` (reaproveita o
`build/` que já existe).

Depois do primeiro deploy, abra `https://IP.sslip.io`. O certificado leva alguns segundos para sair
na primeira visita. Sem o seeder de demonstração (ele só roda em desenvolvimento e teste), crie a
conta em `/cadastro`.

### Voltar para a versão anterior

```sh
ssh -i ~/.ssh/nossolar USUARIO@IP
ls /srv/nosso-lar/releases                     # escolha uma anterior
sudo ln -sfn /srv/nosso-lar/releases/AAAAMMDDHHMMSS /srv/nosso-lar/current
sudo systemctl restart nosso-lar
```

Atenção: a migração já pode ter alterado o banco. Se a versão antiga não entende o banco novo,
restaure também o backup (abaixo).

## Logs e operação

```sh
journalctl -u nosso-lar -f              # logs do app (no servidor)
journalctl -u nosso-lar --since today
sudo systemctl status nosso-lar
sudo systemctl restart nosso-lar        # depois de editar o .env
journalctl -u caddy -n 50               # certificado/HTTPS
```

## Backup e restauração (P08)

Todo dia às 03:15 UTC o cron (`/etc/cron.d/nosso-lar-backup`) roda `/usr/local/bin/nosso-lar-backup`,
que grava em `/srv/nosso-lar/backups`:

- `db-AAAAMMDD-HHMMSS.sqlite3.gz`: cópia consistente do banco (`sqlite3 .backup`, seguro mesmo com
  o app rodando);
- `storage-AAAAMMDD-HHMMSS.tar.gz`: as fotos (`shared/storage`).

Arquivos com mais de 14 dias são apagados. O `deploy.sh` também chama o backup antes de cada migração.
A pasta é do usuário `nossolar`, então use `sudo`. Para rodar na hora:

```sh
sudo -u nossolar /usr/local/bin/nosso-lar-backup
```

**Isso é cópia no mesmo disco.** Se a VM for perdida, o backup vai junto. Baixe de vez em quando
(na sua máquina):

```sh
ssh -i ~/.ssh/nossolar USUARIO@IP 'sudo tar -cf - -C /srv/nosso-lar backups' > backups-nosso-lar.tar
```

### Restaurar

```sh
sudo systemctl stop nosso-lar
cd /srv/nosso-lar
# banco
sudo -u nossolar rm -f shared/tmp/db.sqlite3 shared/tmp/db.sqlite3-wal shared/tmp/db.sqlite3-shm
sudo gunzip -c backups/db-AAAAMMDD-HHMMSS.sqlite3.gz | sudo -u nossolar tee shared/tmp/db.sqlite3 > /dev/null
# fotos (opcional)
sudo -u nossolar rm -rf shared/storage
sudo tar -xzf backups/storage-AAAAMMDD-HHMMSS.tar.gz -C shared
sudo chown -R nossolar:nossolar shared
sudo systemctl start nosso-lar
```

## Trocar para domínio próprio

1. No DNS do domínio, crie um registro `A` apontando para o IP da VM (e espere propagar).
2. No servidor, rode o setup de novo informando o domínio. Ele reescreve o Caddyfile, troca só a
   linha `APP_URL` do `.env` e recarrega o Caddy:

   ```sh
   ssh -i ~/.ssh/nossolar USUARIO@IP 'DOMAIN=casa.exemplo.com.br bash setup-server.sh'
   ssh -i ~/.ssh/nossolar USUARIO@IP 'sudo systemctl restart nosso-lar'
   ```

   (Se o `setup-server.sh` não estiver mais na home do servidor, copie de novo com `scp`.)

Para voltar ao `sslip.io`, rode o setup com `DOMAIN=IP.sslip.io`. Quem instalou o app no celular
pelo endereço antigo precisa instalar de novo pelo novo, e as sessões do endereço antigo não valem.

## Como está montado

```
/srv/nosso-lar/
  current -> releases/AAAAMMDDHHMMSS      versão no ar
  releases/<versão>/                      código do build + node_modules
     tmp -> ../../shared/tmp              banco SQLite (app.tmpPath)
     storage -> ../../shared/storage      fotos (app.makePath('storage'))
     .env -> ../../shared/.env
  shared/{.env,tmp,storage}               dados que sobrevivem aos deploys
  backups/                                backups diários (14 dias)
```

- O app escuta só em `127.0.0.1:3333`; o **Caddy** recebe 80/443, cuida do HTTPS e repassa
  (`X-Forwarded-Proto`). O Adonis confia nesses cabeçalhos só de conexões locais
  (`trustProxy: 'loopback'` em `config/app.ts`). Corpo de requisição limitado a 20 MB, mais que
  suficiente para as fotos de 5 MB.
- O serviço `nosso-lar` (systemd) roda como `nossolar`, com `Restart=always`, e lê o `.env` por
  `EnvironmentFile`. Isso importa: o Adonis decide `NODE_ENV` (e, com ela, o cookie `secure`) a partir
  do ambiente do processo, **antes** de abrir o `.env`.
- O Node 22 mostra avisos `EBADENGINE` no `npm ci` (alguns pacotes declaram Node 24+). São só avisos:
  o app foi conferido rodando no Node 22.
- Só há **uma** instância do app: SQLite não combina com vários processos escrevendo.

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| `https://IP.sslip.io` não abre | "Allow HTTP/HTTPS traffic" desmarcados na VM; veja `journalctl -u caddy` |
| O endereço mudou sozinho | o IP era efêmero e a VM foi parada; promova para estático e rode o setup com `DOMAIN=NOVOIP.sslip.io` |
| Entra mas o login "não pega" | acesso por `http://`; use sempre o endereço `https://` (cookie `secure`) |
| `502` do Caddy | o serviço caiu: `journalctl -u nosso-lar -n 50` |
| QR do convite com endereço errado | `APP_URL` do `.env` desatualizada |
| `npm ci` morre por falta de memória | confira o swap com `free -h` e `swapon --show` |
