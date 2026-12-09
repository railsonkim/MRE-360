# Exportação agendada do Snowflake (Docker)

Um container no seu computador roda `scripts/exportar_snowflake.py` a cada **3 horas** (configurável),
filtra a **Regional Sul**, gera os JSON e envia para um **Vercel Blob privado**. O site lê os dados de lá.

```
Seu PC (Docker) ──► Snowflake (SB_ATENDIMENTO.EQTL_PA)
       │                 RECLAMACAO_FECHADA · ANEXOIV_FECHADAS_BASE · ANEXOIV_PENDENTES_BASE
       ▼
  JSON agregados ──► Vercel Blob privado (snowflake/*.json) ──► site (Vercel)
```

| Arquivo no Blob | Página |
| --- | --- |
| `snowflake/sinais-snowflake.json` | Mapa de calor |
| `snowflake/anexo-iv.json` | Anexo IV · Compensação (serviços fechados) |
| `snowflake/anexo-iv-backlog.json` | Anexo IV · Backlog e Notas e prazos |

- Nenhum dado real vai para o repositório: credenciais ficam em `docker/.env` e os JSON só no Blob.
- Se o Blob estiver vazio ou fora do ar, o site mostra os **dados de exemplo** de `src/data/`.
- O site atualiza em até 15 min depois do envio (ou na hora, com o aviso opcional do passo 2).
- O computador precisa estar ligado e com o Docker Desktop aberto para a exportação rodar.

## 1. Criar o Blob privado na Vercel

1. Vercel → projeto **me360** → **Storage** → **Create** → **Blob** → acesso **Private**.
2. Conecte o Blob ao projeto (Production e Preview). A Vercel cria a variável `BLOB_READ_WRITE_TOKEN` no projeto.
3. Copie o valor de `BLOB_READ_WRITE_TOKEN` (aba **.env.local** do Blob): ele vai no `docker/.env`.

## 2. (Opcional) Atualização imediata do site

Na Vercel → **Settings → Environment Variables**, crie `REVALIDAR_TOKEN` com uma senha longa
(ex.: gerada com `openssl rand -hex 32`) e faça um novo deploy. Coloque o mesmo valor em `REVALIDAR_TOKEN`
e o endereço do site em `SITE_URL` no `docker/.env`.

## 3. Login no Snowflake sem navegador

O SSO pelo navegador (o do Power BI) **não funciona dentro do Docker**. Use uma destas opções:

- **Token de acesso programático (PAT)**, recomendado: Snowsight → seu perfil → **Settings → Authentication →
  Programmatic access tokens → Generate new token**. Escolha o papel com acesso ao `SB_ATENDIMENTO` e copie o
  token para `SNOWFLAKE_TOKEN`. Se a opção não aparecer ou o login for recusado, a conta pode exigir uma
  *network policy*: peça à TI para liberar o PAT para o seu usuário.
- **Par de chaves (key-pair)**: gere a chave e peça à TI para registrar a pública no seu usuário:
  ```
  openssl genrsa 2048 | openssl pkcs8 -topk8 -inform PEM -out docker/segredos/rsa_key.p8 -nocrypt
  openssl rsa -in docker/segredos/rsa_key.p8 -pubout -out rsa_key.pub
  -- no Snowflake (TI): ALTER USER <seu_usuario> SET RSA_PUBLIC_KEY='<conteúdo de rsa_key.pub sem cabeçalho>';
  ```
  No `.env`: `SNOWFLAKE_PRIVATE_KEY_FILE=/segredos/rsa_key.p8`.

## 4. Configurar e testar uma vez

No PowerShell, na pasta do repositório:

```powershell
cd docker
copy .env.exemplo .env      # depois edite o .env no Bloco de Notas
docker compose build
docker compose run --rm -e UMA_VEZ=1 exportador
```

Deve terminar com `Blob: snowflake/... ` para os 3 arquivos e `== concluído`. Abra o site e confira o
Mapa de calor, o Backlog e Notas e prazos (o aviso "Dados de exemplo" some).

## 5. Deixar agendado

```powershell
docker compose up -d        # roda agora e depois a cada INTERVALO_HORAS
docker compose logs -f      # acompanhar (Ctrl+C para sair)
docker compose down         # parar
```

O container reinicia sozinho (`restart: unless-stopped`). No Docker Desktop, ative
**Settings → General → Start Docker Desktop when you sign in** para voltar depois de reiniciar o PC.

Para mudar a frequência, altere `INTERVALO_HORAS` no `.env` e rode `docker compose up -d` de novo.
Depois de atualizar o repositório (`git pull`), rode `docker compose up -d --build`.

## Problemas comuns

- **`Could not connect to Snowflake backend`**: rede corporativa. Se a empresa usa proxy, adicione
  `HTTPS_PROXY=http://proxy:porta` no `.env`. Se usa inspeção de TLS (ex.: Zscaler), o certificado da empresa
  precisa estar no container; fale com a TI ou rode o script direto no Windows.
- **`Defina BLOB_READ_WRITE_TOKEN`**: falta o token do Blob no `.env`.
- **Falha numa rodada**: os dados anteriores continuam no site; o container tenta de novo no próximo ciclo.
- **Ver colunas das tabelas**: `docker compose run --rm exportador python /app/scripts/exportar_snowflake.py --mostrar-colunas`.
