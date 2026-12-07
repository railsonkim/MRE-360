# MRE 360 · Central de Gestão de Relacionamento

Painel Executivo do MRE 360 em **Next.js (App Router, TypeScript)** + **Tailwind CSS v4**, com o componente **Alert** do [shadcn/ui](https://ui.shadcn.com/docs/components/alert) em `src/components/ui/alert.tsx`.

> Protótipo conceitual com dados ilustrativos (`src/lib/data.ts`), não conectado à operação.

## Rodar localmente

```bash
npm install
npm run dev   # http://localhost:3000
npm run build # build de produção
```

## Telas

- `/` – Painel Gerencial
- `/nova-demanda` – Cadastro de demandas com **mapa de calor** por município do Pará (Leaflet + leaflet.heat, base CARTO/OpenStreetMap). O índice de risco segue o modelo do Radar Equatorial: pontos = peso da fonte × severidade; índice = 50% volume + 50% intensidade por 10 mil habitantes; níveis Crítico / Atenção / Baixo Risco / Sem Evidências. Os cadastros ficam no `localStorage` até existir um backend.

Dados do mapa: `src/data/municipios-pa.json` (144 municípios, regional, lat/long e população IBGE 2022) e `src/data/sinais-radar.json` (sinais elegíveis agregados do coletor de notícias do Radar).

## Estrutura

- `src/app/page.tsx` – Painel Gerencial (KPIs, alertas, funil N1–N6, status, origem, fila, fluxo e metas)
- `src/components/painel/` – gráficos, filtros e fila de demandas (busca e filtro por status)
- `src/components/ui/alert.tsx` – Alert (shadcn/ui)
- `src/app/globals.css` – paleta Equatorial (azul-marinho + verde) como tokens Tailwind (`eq-navy-*`, `eq-green-*`)

Para adicionar outros componentes shadcn: `npx shadcn@latest add <componente>` (o `components.json` já está configurado).

## Deploy na Vercel

1. Acesse https://vercel.com/new e importe este repositório do GitHub.
2. Framework: **Next.js** (detectado automaticamente). Não há variáveis de ambiente.
3. Clique em **Deploy**. Cada push na `main` gera um novo deploy.
