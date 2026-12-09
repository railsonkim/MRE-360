# Exportação agendada do Snowflake (Docker → Planilha Google)

Um container no seu computador roda `scripts/exportar_snowflake.py` **uma vez por dia** (padrão 06:00, configurável),
filtra a **Regional Sul** e grava o resultado numa **Planilha Google privada**, que é a fonte de dados do site para tudo que vem do Snowflake. O site (Vercel) lê a planilha
pelo servidor, com uma **conta de serviço do Google Cloud**. A planilha nunca fica pública.

```
Seu PC (Docker) ──► Snowflake (SB_ATENDIMENTO.EQTL_PA)
       │                 RECLAMACAO_FECHADA · ANEXOIV_FECHADAS_BASE · ANEXOIV_PENDENTES_BASE
       ▼
  Planilha Google privada ──(conta de serviço, só leitura)──► site na Vercel
```

| Aba da planilha | Conteúdo | Página |
| --- | --- | --- |
| `sinais` | contagens por município | Mapa de calor |
| `anexo_iv_fechados` | mês × município × serviço | Anexo IV · Compensação |
| `anexo_iv_backlog` | uma linha por nota pendente (sem dados do cliente) | Anexo IV · Backlog e Notas e prazos |
| `meta` | data da exportação, data-base, dias, regional | todas |

- As abas são criadas sozinhas e substituídas a cada envio. Não edite os dados à mão: a próxima rodada sobrescreve.
- Nenhum dado real vai para o repositório: credenciais ficam em `docker/.env` e `docker/segredos/` (fora do git).
- Se a planilha estiver vazia ou inacessível, o site mostra os **dados de exemplo** de `src/data/`.
- O site reflete a planilha em até 15 min depois do envio (ou na hora, com o aviso opcional do passo 4).
- O computador precisa estar ligado e com o Docker Desktop aberto para a exportação rodar.

## 1. Google Cloud: conta de serviço

1. Acesse [console.cloud.google.com](https://console.cloud.google.com), crie (ou escolha) um projeto, ex.: `mre-360`.
2. **APIs e serviços → Biblioteca → Google Sheets API → Ativar**.
3. **IAM e administrador → Contas de serviço → Criar conta de serviço** (ex.: `mre360-planilha`). Não precisa de papel no projeto.
4. Na conta criada: **Chaves → Adicionar chave → Criar nova chave → JSON**. Baixe o arquivo e salve como
   `docker/segredos/conta-servico.json`. Guarde bem: quem tem esse arquivo acessa a planilha.
5. Anote o e-mail da conta (algo como `mre360-planilha@mre-360.iam.gserviceaccount.com`).

> Se a organização bloquear a criação de chaves (política `iam.disableServiceAccountKeyCreation`), peça à TI uma exceção para esse projeto.

## 2. Planilha privada

1. Crie uma planilha em branco no Google Planilhas, ex.: **MRE 360 · Dados Snowflake (Regional Sul)**.
2. **Compartilhar** → adicione o e-mail da conta de serviço como **Editor** e desmarque "Notificar".
   Mantenha **Acesso geral: Restrito** (nunca "Qualquer pessoa com o link").
3. Copie o id da planilha: o trecho da URL entre `/d/` e `/edit`.

## 3. Vercel: variáveis do site

Em **Settings → Environment Variables** do projeto **me360** (Production e Preview):

| Variável | Valor |
| --- | --- |
| `GOOGLE_SHEETS_ID` | id da planilha |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | conteúdo inteiro do `conta-servico.json` (pode colar o JSON) |
| `REVALIDAR_TOKEN` | opcional: senha longa para a atualização imediata (passo 4) |

Depois faça um novo deploy (Deployments → Redeploy).

## 4. Login no Snowflake sem navegador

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

Para a atualização imediata do site, preencha também `SITE_URL` e `REVALIDAR_TOKEN` (o mesmo da Vercel) no `.env`.

## 5. Configurar e testar uma vez

No PowerShell, na pasta do repositório:

```powershell
cd docker
copy .env.exemplo .env      # depois edite o .env no Bloco de Notas
docker compose build
docker compose run --rm -e UMA_VEZ=1 exportador
```

Deve terminar com `Planilha: aba ...` para as 4 abas e `== concluído`. Confira a planilha e o site
(Mapa de calor, Backlog e Notas e prazos: o aviso "Dados de exemplo" some).

## 6. Deixar agendado

```powershell
docker compose up -d        # roda agora e depois todo dia no HORARIO
docker compose logs -f      # acompanhar (Ctrl+C para sair)
docker compose down         # parar
```

O container reinicia sozinho (`restart: unless-stopped`). No Docker Desktop, ative
**Settings → General → Start Docker Desktop when you sign in** para voltar depois de reiniciar o PC.

Para mudar o horário, altere `HORARIO` no `.env` (ou use `INTERVALO_HORAS` para um intervalo fixo) e rode `docker compose up -d` de novo. Se o PC estiver desligado no horário, a exportação roda assim que o Docker Desktop abrir.
Depois de atualizar o repositório (`git pull`), rode `docker compose up -d --build`.

## Problemas comuns

- **`Could not connect to Snowflake backend`** ou erro de SSL: rede corporativa. Com proxy, adicione
  `HTTPS_PROXY=http://proxy:porta` no `.env`. Com inspeção de TLS (ex.: Zscaler), o certificado da empresa
  precisa estar no container; fale com a TI.
- **`PERMISSION_DENIED` / 403 na planilha**: a planilha não foi compartilhada com o e-mail da conta de serviço,
  ou a Google Sheets API não está ativada no projeto.
- **`Chave da conta de serviço não encontrada`**: falta `docker/segredos/conta-servico.json`.
- **Falha numa rodada**: os dados anteriores continuam na planilha e no site; o container tenta de novo na próxima rodada (ou rode o teste do passo 5 na hora).
- **Ver colunas das tabelas**: `docker compose run --rm exportador python /app/scripts/exportar_snowflake.py --mostrar-colunas`.
