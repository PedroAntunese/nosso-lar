# Deploy no Render (grátis) com Supabase

Produção do Nosso Lar no plano gratuito do **Render** (o app) com o **Supabase** (banco Postgres e
fotos). Nenhum dos dois cobra nada nos limites descritos aqui e nenhum exige CNPJ (D05).

## Como as peças se encaixam

| Peça | Onde fica | Por quê |
| --- | --- | --- |
| App (Node) | Render, web service grátis, região **Virginia** | Lê o `render.yaml` da raiz |
| Banco | Supabase, Postgres, **Session pooler** | O disco do Render grátis é apagado a cada deploy, reinício e adormecimento: SQLite em disco não sobrevive (D02) |
| Fotos | Supabase Storage, bucket **privado**, pela API compatível com S3 | Pelo mesmo motivo (D03). O navegador nunca recebe o endereço do bucket: a foto passa pela rota autenticada `/fotos/:id` |

Em dev e nos testes nada muda: SQLite em `tmp/` e fotos em `storage/`, sem conta em lugar nenhum.
O que escolhe é a variável de ambiente (`DB_CONNECTION` e `DRIVE_DISK`).

> **Região.** Crie o projeto do Supabase na **mesma região do Render: East US (North Virginia),
> `us-east-1`**, e não em São Paulo. O app roda nos EUA e cada tela faz várias consultas ao banco;
> com os dois lado a lado cada consulta leva milissegundos, com o banco em São Paulo ela levaria
> mais de 100 ms, e o app ficaria lento. A distância até o seu celular (Brasil → EUA) é paga uma
> vez por tela, não por consulta.

## 1. Supabase

1. Entre em <https://supabase.com> e crie uma organização (plano **Free**).
2. **New project**: nome `nosso-lar`, **Region: East US (North Virginia)**.
3. **Database password**: gere uma senha e guarde. Prefira só letras e números. Se tiver
   caracteres especiais, eles precisam de *URL-encoding* na connection string (veja o passo 4).
4. Espere o projeto terminar de subir (1 a 2 minutos).

### Connection string (Session pooler)

1. No projeto, clique em **Connect** (barra do topo).
2. Em **Method**, escolha **Session pooler**. Não use *Direct connection* (só IPv6; o Render
   grátis não alcança) nem *Transaction pooler* (porta 6543; não serve para migrações).
3. Copie a URI. O formato é:

   ```
   postgresql://postgres.<ref>:<senha>@aws-N-us-east-1.pooler.supabase.com:5432/postgres
   ```

   Troque `[YOUR-PASSWORD]` pela senha do banco. **Senha com caractere especial precisa ser
   codificada** (URL-encoding), senão a URL quebra:

   | Caractere | `@` | `:` | `/` | `?` | `#` | `%` | espaço |
   | --- | --- | --- | --- | --- | --- | --- | --- |
   | Escreva | `%40` | `%3A` | `%2F` | `%3F` | `%23` | `%25` | `%20` |

   Se não quiser lidar com isso, redefina a senha em *Project Settings → Database → Reset database
   password* para uma só com letras e números.

Esse valor é o `DATABASE_URL`. O usuário `postgres.<ref>` e o host `aws-N-...pooler...` já vêm
certos na URI copiada.

### Certificado SSL (recomendado)

O app sempre fala com o banco por TLS. Com o certificado do Supabase ele também **confere** que está
falando com o servidor certo; sem o certificado, o TLS vale, mas sem conferir a autoridade.

1. *Project Settings → Database → SSL Configuration → Download certificate* (arquivo `.crt`).
2. O Render guarda a variável em uma linha, então troque as quebras de linha por `\n`:

   ```sh
   awk 'NF { printf "%s\\n", $0 }' prod-ca-2021.crt
   ```

   O resultado (`-----BEGIN CERTIFICATE-----\nMIID...\n-----END CERTIFICATE-----\n`) é o
   `DB_SSL_CA`.
3. Se o app reclamar de certificado ao conectar (`self-signed certificate`, `hostname/IP does not
   match`), deixe `DB_SSL_CA` vazia: continua criptografado, só não confere a autoridade.

### Bucket privado e chaves S3

1. **Storage → New bucket**: nome `fotos`, **Public bucket desligado** (privado). Opcional: limite de
   5 MB por arquivo, igual ao do app.
2. **Storage → Settings → S3 Connection** (também em *Project Settings → Storage*). Anote:
   - **Endpoint**: `https://<ref>.storage.supabase.co/storage/v1/s3`. É o `S3_ENDPOINT`. O `<ref>`
     é o *Reference ID* do projeto (*Project Settings → General*).
   - **Region**: `us-east-1`. É o `S3_REGION`.
3. **New access key**: copie o *Access key ID* (`S3_ACCESS_KEY_ID`) e o *Secret access key*
   (`S3_SECRET_ACCESS_KEY`). O segredo só aparece uma vez. Essa chave acessa **todos** os buckets do
   projeto; trate como senha.
4. `S3_BUCKET` é o nome do bucket: `fotos`.

## 2. Render

1. Publique o repositório no GitHub (ou GitLab) com o `render.yaml` na raiz.
2. No Render: **New → Blueprint**, conecte o repositório e escolha a branch. Ele lê o
   `render.yaml`, que cria o web service `nosso-lar` (Node 22, plano **Free**, região **Virginia**,
   health check em `/saude`).
3. O Render pede as variáveis marcadas como segredo. Preencha:

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | URI do **Session pooler**, com a senha (e URL-encoding, se preciso) |
   | `DB_SSL_CA` | Certificado em uma linha, com `\n` (opcional; veja acima) |
   | `S3_ENDPOINT` | `https://<ref>.storage.supabase.co/storage/v1/s3` |
   | `S3_REGION` | `us-east-1` |
   | `S3_BUCKET` | `fotos` |
   | `S3_ACCESS_KEY_ID` | *Access key ID* do Supabase |
   | `S3_SECRET_ACCESS_KEY` | *Secret access key* do Supabase |
   | `APP_URL` | `https://nosso-lar.onrender.com` (o endereço do serviço, sem `/` no fim) |

   O nome pode ter um sufixo (`nosso-lar-ab12.onrender.com`) se o Render já tiver outro igual:
   confira o endereço na página do serviço. Se ainda não souber, deixe `APP_URL` em branco, termine
   o deploy e preencha depois (salvar a variável reinicia o serviço). Sem `APP_URL`, o QR do convite
   usa o endereço da requisição, que também funciona.

   As demais já vêm no `render.yaml`: `NODE_ENV=production`, `HOST=0.0.0.0`, `TZ=America/Sao_Paulo`,
   `LOG_LEVEL=info`, `SESSION_DRIVER=cookie`, `DB_CONNECTION=pg`, `DRIVE_DISK=s3`, `NODE_VERSION=22`
   e `APP_KEY` (gerada pelo Render; **não a troque depois**, ou todo mundo é deslogado). A `PORT`
   vem do Render.
4. **Apply**. O primeiro deploy leva alguns minutos. O que roda:
   - **Build**: `npm ci --include=dev`, `NODE_ENV=production node ace build` e `npm ci --omit=dev`
     dentro de `build/`. O `NODE_ENV=production` no build é obrigatório: sem ele o service worker
     do PWA (consulta offline) não entra (P39).
   - **Início**: `node ace migration:run --force` (cria/atualiza as tabelas no Supabase; sem
     pendências não faz nada) e `node bin/server.js`.
5. Quando o serviço ficar *Live*, abra o endereço dele.

O Render só serve por HTTPS e fala com o app por um proxy. O app confia nele em produção
(`trustProxy` em `config/app.ts`), então o cookie de sessão `secure` e o QR do convite saem certos.

## 3. Primeiro acesso

Abra `https://<seu-serviço>.onrender.com/cadastro` e crie a primeira conta: ela cria o casal. A
segunda pessoa entra pelo QR Code de convite (*Perfil*). O seeder de demonstração **não** roda em
produção.

## 4. Limites do plano grátis

- **O app dorme após 15 minutos sem acesso** e leva cerca de 1 minuto para acordar no próximo
  acesso (a tela fica carregando; é normal).
- **O Supabase pausa o projeto após 1 semana sem uso.** Usar o app com login pelo menos uma vez por
  semana evita (o `/saude` não toca o banco, de propósito: ele não mantém o Supabase acordado). Se
  pausar: *dashboard do Supabase → projeto → Restore project*. Os dados continuam lá por cerca de
  90 dias; depois disso só dá para recuperar de um backup baixado (próxima seção).
- **500 MB de banco e 1 GB de arquivos.** O banco do casal é pequeno (centavos e textos); as fotos
  são reduzidas a 1600 px e limitadas a 3 por item, então o 1 GB dura bastante.
- Cerca de 750 horas por mês no Render: com um serviço só, sobra.
- O disco do Render é descartável. Se algo for gravado nele, some no próximo deploy. O app não
  grava nada lá em produção.

## 5. Backup

O plano grátis do Supabase **não** tem backup baixável. Faça um de vez em quando (por exemplo, a
cada mês e antes de mudar algo grande) e guarde fora do Supabase e do Render.

**Banco**: com o `pg_dump` (cliente do Postgres 17, de <https://www.postgresql.org/download/>) e a
mesma connection string do Session pooler:

```sh
pg_dump "postgresql://postgres.<ref>:<senha>@aws-N-us-east-1.pooler.supabase.com:5432/postgres" \
  --no-owner --no-privileges --schema=public -f nosso-lar-$(date +%F).sql
```

Para restaurar num projeto novo (vazio), rode `psql "<DATABASE_URL novo>" -f nosso-lar-AAAA-MM-DD.sql`
antes do primeiro deploy.

**Fotos**: com a AWS CLI, usando as chaves S3 do Supabase:

```sh
AWS_ACCESS_KEY_ID=<id> AWS_SECRET_ACCESS_KEY=<segredo> AWS_DEFAULT_REGION=us-east-1 \
  aws s3 sync s3://fotos ./fotos-backup --endpoint-url https://<ref>.storage.supabase.co/storage/v1/s3
```

**Exportação do próprio app**: *Evolução → Exportar planilha* baixa uma planilha Excel com contas,
lançamentos, fechamentos, meta e cômodos (`/exportar`). Não é um backup que se restaura sozinho,
mas guarda os números legíveis. Vale baixar junto com o `pg_dump`.

## 6. Logs, atualizações e problemas

- **Logs**: página do serviço no Render → *Logs*.
- **Atualizar**: o Render faz deploy a cada push na branch conectada. As migrações novas rodam no
  início. O disco é descartável, então um deploy não perde dados (eles estão no Supabase).
- `DB_CONNECTION=pg exige DATABASE_URL`: a variável está vazia ou não começa com `postgresql://`.
- `password authentication failed`: senha errada, ou com caractere especial sem URL-encoding.
- `DRIVE_DISK=s3 exige as variáveis: ...`: falta alguma das `S3_*`.
- Foto não aparece (404): o arquivo não está no bucket (nome do bucket errado, ou foi apagado).
- `self-signed certificate` / `hostname does not match`: esvazie `DB_SSL_CA`.

## 7. Rodando a suíte contra um Postgres local (opcional)

Os testes padrão (`npm test`) continuam em SQLite. Para conferir o Postgres (15 ou mais novo), suba
um Postgres local e aponte o ambiente para ele; `DB_SSL=false` desliga o TLS, que um Postgres local
costuma não ter:

```sh
docker run --name nl-pg -e POSTGRES_PASSWORD=nl -p 5432:5432 -d postgres:17
docker exec nl-pg createdb -U postgres nl_test

DB_CONNECTION=pg DB_SSL=false DATABASE_URL=postgres://postgres:nl@localhost:5432/nl_test npm test
```

As migrações rodam antes e voltam atrás no fim, como no SQLite. Para testar as fotos em S3 de
verdade, use `DRIVE_DISK=s3` com as `S3_*` de um bucket de teste (os testes de fotos conferem a
pasta do disco `fs`, então rode-os com `fs`).
