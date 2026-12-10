# MRE 360 · Central de Gestão de Relacionamento

Painel Executivo do MRE 360 em **Next.js (App Router, TypeScript)** + **Tailwind CSS v4**, com o componente **Alert** do [shadcn/ui](https://ui.shadcn.com/docs/components/alert) em `src/components/ui/alert.tsx`.

> Protótipo conceitual com dados ilustrativos (`src/lib/data.ts`), não conectado à operação.

## Rodar localmente

```bash
npm install
npm run dev   # http://localhost:3000
npm run build # build de produção
```

## Escopo

O MRE 360 trabalha **sempre com a Regional Sul** (37 municípios). A constante fica em `src/lib/radar.ts` (`REGIONAL`), e o script do Snowflake exporta só essa regional.

## Telas

- `/` – Painel gerencial (indicadores, resolução por nível, situação, fila, origem, régua de escalonamento e metas)
- `/nova-demanda` – Cadastro de demandas, com evidências (foto, e-mail, documento) e previsão de escalonamento. Não grava no Snowflake (fica no navegador até existir backend).
- `/mapa-de-calor` – **Mapa de calor** por município da Regional Sul, com fontes ligáveis, Top 15 ofensores e detalhe por município.
- `/anexo-iv/compensacao` – **Anexo IV · Compensação**: valor compensado por competência × meta, característica, área, serviço e serviços fechados no/fora do prazo
- `/anexo-iv/backlog` – **Anexo IV · Backlog**: pendentes, backlog com obras, status CCS, pendência de manutenção, aging, 15 maiores multas fora do prazo, município e serviço
- `/notas-e-prazos` – **Notas e prazos** (menu Operação): vencendo hoje, fora do prazo, a vencer, total; filtros de município, carteira e busca; notas por carteira, top 10 multas; tabelas de vencendo hoje, próximos 5 dias, giro e todas as notas. Carteira = `CARTEIRA`, Giro = `AGE`, dias em aberto = data-base − `INICIO_DESEJADO`
- `/anexo-iv` redireciona para a Compensação

## Design system

- Tokens em `src/app/globals.css`: azul-marinho Equatorial como cor primária e de dados, verde da marca só como acento; cores de status reservadas (sucesso, atenção, crítico, info) sempre com ícone + rótulo; neutros slate.
- Tipografia Inter (escala `caption` 12, `body` 14, `title` 16, `heading` 22, `metric` 28), espaçamento em múltiplos de 4px, raio 8px.
- Componentes em `src/components/ui` no padrão shadcn/ui: Alert, Badge, Button, Card, Input/Select/Textarea/Label, Table, Progress.
- Shell do sistema em `src/components/shell.tsx`: menu lateral por grupos, barra superior com trilha, busca e alertas.

## Dados do Snowflake (mapa de calor e Anexo IV)

Os dados reais **não ficam no repositório** (ele é público). Um container Docker no computador com acesso ao Snowflake roda `scripts/exportar_snowflake.py` uma vez por dia, filtra a Regional Sul e grava o resultado (só contagens e notas sem dados do cliente) numa **Planilha Google privada** (`scripts/enviar_planilha.py`). O site lê a planilha pelo servidor com uma conta de serviço do Google Cloud (`src/lib/dados-snowflake.ts`, revalida a cada 15 min) e, se ela estiver vazia, usa os arquivos de exemplo de `src/data/`.

Passo a passo: **[docker/README.md](docker/README.md)**.

> Não faça commit de JSON com dados reais em `src/data/`: esses arquivos são só o exemplo/fallback.

Arquivos de exemplo em `src/data/` (os reais ficam nas abas `sinais`, `anexo_iv_fechados` e `anexo_iv_backlog` da planilha):

- `src/data/sinais-snowflake.json` – reclamações fechadas (`RECLAMACAO_FECHADA`, mesmos filtros do Radar) e Anexo IV por município → mapa de calor.
- `src/data/anexo-iv.json` – `ANEXOIV_FECHADAS_BASE` por mês × município × serviço → dashboard de Anexo IV. Até a primeira exportação ele contém **dados de exemplo**.
- `src/data/anexo-iv-backlog.json` – `ANEXOIV_PENDENTES_BASE` (Regional Sul, uma linha por nota, sem dados do cliente) → Anexo IV · Backlog. Colunas usadas: `NOTA, MUNICIPIO, DESCRICAO, DESCRICAO_2` (obra = "Conexão com obras"), `STATUS_CCS, STATUS_PRAZO` (FP = fora do prazo), `GERENCIA` (Manutenção), `TXT_MEDIDA_PENDENTE, CONCLUSAO_DESEJADA, VALOR_MULTA / VALOR_MULTA_MAIS_UM_DIA / VALOR_MULTA_A_VENCER`.
- `src/data/anexo-iv-compensacao.json` – ainda **exemplo**, com os campos do BI ANEXO IV COMPENSAÇÃO (a origem do BI é o Oracle `TEC_ANEXO3_CALCULO_PA`, fora do Snowflake).

Pesos no índice do mapa: Reclamação 1 × 50, Grandes Clientes 5 × 70 (iguais ao Radar), Anexo IV 2 × 60 e fora do prazo 2 × 100 (proposta).

Dados fixos: `src/data/municipios-pa.json` (144 municípios, IBGE 2022) e `src/data/sinais-radar.json` (notícias do coletor do Radar).

## Estrutura

- `src/app/page.tsx` – Painel Gerencial (KPIs, alertas, funil N1–N6, status, origem, fila, fluxo e metas)
- `src/components/painel/` – gráficos, filtros e fila de demandas (busca e filtro por status)
- `src/components/ui/alert.tsx` – Alert (shadcn/ui)
- `src/app/globals.css` – paleta Equatorial (azul-marinho + verde) como tokens Tailwind (`eq-navy-*`, `eq-green-*`)

Para adicionar outros componentes shadcn: `npx shadcn@latest add <componente>` (o `components.json` já está configurado).

## Login (Supabase)

Todas as páginas exigem login com e-mail e senha (Supabase Auth, plano gratuito). O `src/proxy.ts` renova a sessão e manda para `/login` quem não estiver logado; o botão **Sair** fica no rodapé do menu lateral (e no topo, em telas pequenas). Cada usuário tem um perfil na tabela `profiles` com o nível **N1 a N6** (padrão N1), para uso no Kanban.

**Sem as variáveis do Supabase o site continua abrindo** em "modo demonstração" (aviso no menu e na tela de login), útil para previews.

### Passo a passo (uma vez)

1. **Criar o projeto**: https://supabase.com/dashboard → *New project* (plano Free, região *South America (São Paulo)*). Guarde a senha do banco.
2. **Rodar o SQL**: *SQL Editor* → *New query* → cole o conteúdo de `supabase/migrations/20261210_perfis.sql` → *Run*. Isso cria a tabela `profiles`, o gatilho que cria o perfil N1 de cada novo usuário e as regras de segurança (RLS).
3. **Fechar o cadastro público**: *Authentication* → *Sign In / Providers* → desligue **Allow new users to sign up**. Assim só entra quem o administrador cadastrar.
4. **Cadastrar usuários**: *Authentication* → *Users* → *Add user* → *Create new user* (e-mail + senha, marque *Auto Confirm User*). Passe a senha à pessoa por um canal seguro. (Convite por e-mail ainda não é suportado pela tela de login.)
5. **Definir o nível**: *Table Editor* → `profiles` → edite a coluna `nivel` (N1 a N6). Por SQL: `update public.profiles set nivel = 'N4' where email = 'pessoa@...';`
6. **Chaves na Vercel**: no Supabase, *Project Settings* → *API Keys*: copie a **Project URL** e a chave **anon / publishable**. Na Vercel, projeto → *Settings* → *Environment Variables*, crie para *Production* e *Preview*:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://xxxx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = a chave anon (ou `sb_publishable_...`)
   
   Depois faça *Redeploy*. Nunca use a chave `service_role`/`secret` no site e não commite chaves no repositório.

Para rodar localmente com login, crie `.env.local` com as duas variáveis (o arquivo já é ignorado pelo git).

## Deploy na Vercel

1. Acesse https://vercel.com/new e importe este repositório do GitHub.
2. Framework: **Next.js** (detectado automaticamente). Variáveis: veja "Login (Supabase)" e "Dados do Snowflake".
3. Clique em **Deploy**. Cada push na `main` gera um novo deploy.


### Modo offline (xlsx)
Sem acesso ao Snowflake, gere os JSON a partir de exportações xlsx das duas tabelas:

```bash
python scripts/exportar_snowflake.py --xlsx-pendentes PENDENTES.xlsx --xlsx-fechadas FECHADAS.xlsx
```

O repositório é público: os JSON com dados reais não devem ser commitados enquanto ele não for privado.
