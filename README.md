# MRE 360 · Central de Gestão de Relacionamento

Painel Executivo do MRE 360 em **Next.js (App Router, TypeScript)** + **Tailwind CSS v4**, com o componente **Alert** do [shadcn/ui](https://ui.shadcn.com/docs/components/alert) em `src/components/ui/alert.tsx`.

> Protótipo conceitual com dados ilustrativos (`src/lib/data.ts`), não conectado à operação.

## Rodar localmente

```bash
npm install
npm run dev   # http://localhost:3000
npm run build # build de produção
```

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
