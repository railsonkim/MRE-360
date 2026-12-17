"use client";

import { useMemo, useState } from "react";
import { AlarmClock, CalendarClock, CalendarDays, Database, FileText, Search } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import { MUNICIPIO_POR_CHAVE, REGIONAL_NOME } from "@/lib/radar";
import type { DadosBacklog, LinhaBacklog } from "@/lib/tipos-snowflake";
import { ExtrairBase } from "@/components/extrair-base";
import { base } from "@/lib/exportar";
import { linhaClicavel } from "@/components/popup-detalhes";
import { fmt, fmtBRL, fmtPct, Indicador, ListaBarras, soma } from "./kit";
import { grupoDeNotas, PopupGrupo, PopupNota, type Grupo } from "./popup-nota";

type Nota = {
  nota: string;
  municipio: string;
  servico: string;
  carteira: string | null;
  giro: string | null;
  abertura: string | null;
  prazo: string | null;
  foraPrazo: boolean;
  valorMulta: number;
};

const SEM_CARTEIRA = "Sem carteira";
const SEM_GIRO = "Sem giro informado";
const nomeMunicipio = (c: string) => MUNICIPIO_POR_CHAVE.get(c)?.nome ?? c;
const dias = (de: string | null, ate: Date) => (de ? Math.round((ate.getTime() - new Date(`${de}T00:00:00`).getTime()) / 86400000) : null);
const fmtData = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");

/** Quantos dias faltam para vencer (0 = hoje; negativo = já venceu). */
// A data-base é a da exportação (não a do relógio), para "vencendo hoje" fazer sentido.
const diasParaVencer = (n: Nota, base: Date) => (n.prazo ? -(dias(n.prazo, base) ?? 0) : null);
const venceHoje = (n: Nota, base: Date) => !n.foraPrazo && diasParaVencer(n, base) === 0;
const proximos5 = (n: Nota, base: Date) => !n.foraPrazo && (diasParaVencer(n, base) ?? 99) >= 1 && (diasParaVencer(n, base) ?? 99) <= 5;

function textoStatus(n: Nota, base: Date) {
  if (n.foraPrazo) return "Fora do prazo";
  if (venceHoje(n, base)) return "Vence hoje";
  const d = diasParaVencer(n, base);
  return d !== null && d <= 5 ? `Vence em ${d} d` : "A vencer";
}

function StatusPrazo({ n, base }: { n: Nota; base: Date }) {
  if (n.foraPrazo) return <Badge variant="destructive">Fora do prazo</Badge>;
  if (venceHoje(n, base)) return <Badge variant="warning">Vence hoje</Badge>;
  const d = diasParaVencer(n, base);
  return d !== null && d <= 5 ? <Badge variant="warning">Vence em {d} d</Badge> : <Badge variant="success">A vencer</Badge>;
}

function TabelaNotas({ notas, base, vazio, limite = 50, onAbrir }: { notas: Nota[]; base: Date; vazio: string; limite?: number; onAbrir: (n: Nota) => void }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nota</TableHead>
          <TableHead>Município</TableHead>
          <TableHead>Serviço</TableHead>
          <TableHead>Carteira</TableHead>
          <TableHead>Prazo</TableHead>
          <TableHead className="text-right">Dias em aberto</TableHead>
          <TableHead>Status prazo</TableHead>
          <TableHead className="text-right">Multa</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {notas.slice(0, limite).map((n) => (
          <TableRow key={n.nota} {...linhaClicavel(() => onAbrir(n), `Ver detalhes da nota ${n.nota}`)}>
            <TableCell className="font-medium tabular">{n.nota}</TableCell>
            <TableCell>{nomeMunicipio(n.municipio)}</TableCell>
            <TableCell className="max-w-64 truncate" title={n.servico}>{n.servico}</TableCell>
            <TableCell>{n.carteira ?? <span className="text-muted-foreground">—</span>}</TableCell>
            <TableCell className="tabular">{fmtData(n.prazo)}</TableCell>
            <TableCell className="text-right tabular">{fmt(Math.max(dias(n.abertura, base) ?? 0, 0))}</TableCell>
            <TableCell><StatusPrazo n={n} base={base} /></TableCell>
            <TableCell className="text-right font-medium tabular">{fmtBRL(n.valorMulta)}</TableCell>
          </TableRow>
        ))}
        {!notas.length && (
          <TableRow>
            <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">{vazio}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function PaginaNotasPrazos({ dados }: { dados: DadosBacklog }) {
  const BRUTO = dados as unknown as { geradoEm: string | null; dataBase: string; exemplo: boolean; linhas: Nota[] };
  // Somente Regional Sul
  const NOTAS = useMemo(() => BRUTO.linhas.filter((l) => MUNICIPIO_POR_CHAVE.has(l.municipio)), [BRUTO]);
  const BASE = useMemo(() => new Date(`${BRUTO.dataBase}T00:00:00`), [BRUTO.dataBase]);
  const [municipio, setMunicipio] = useState("");
  const [carteira, setCarteira] = useState("");
  const [busca, setBusca] = useState("");
  const [notaAberta, setNotaAberta] = useState<LinhaBacklog | null>(null);
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const abrirNota = (n: Nota) => setNotaAberta(n as LinhaBacklog);
  /** Abre a lista das notas por trás de um número (cartão, barra). */
  const abrir = (visao: string, titulo: string, ns: Nota[], soFora = false) => setGrupo(grupoDeNotas(titulo, ns as LinhaBacklog[], { visao, soFora }));

  const notas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return NOTAS.filter(
      (n) =>
        (!municipio || n.municipio === municipio) &&
        (!carteira || (n.carteira ?? SEM_CARTEIRA) === carteira) &&
        (!q || n.nota.includes(q) || nomeMunicipio(n.municipio).toLowerCase().includes(q) || n.servico.toLowerCase().includes(q)),
    );
  }, [NOTAS, municipio, carteira, busca]);

  const hoje = notas.filter((n) => venceHoje(n, BASE)).sort((a, b) => b.valorMulta - a.valorMulta);
  const fora = notas.filter((n) => n.foraPrazo);
  const aVencer = notas.filter((n) => !n.foraPrazo);
  const prox = notas.filter((n) => proximos5(n, BASE)).sort((a, b) => (a.prazo ?? "").localeCompare(b.prazo ?? "") || b.valorMulta - a.valorMulta);
  const porCarteira = soma(notas, (n) => n.carteira ?? SEM_CARTEIRA, () => 1);
  const top10 = [...notas].sort((a, b) => b.valorMulta - a.valorMulta).slice(0, 10);

  const giro = useMemo(() => {
    const m = new Map<string, { total: number; fora: number; vencer: number; multa: number }>();
    for (const n of notas) {
      const g = m.get(n.giro ?? SEM_GIRO) ?? { total: 0, fora: 0, vencer: 0, multa: 0 };
      g.total += 1;
      if (n.foraPrazo) g.fora += 1;
      else g.vencer += 1;
      g.multa += n.valorMulta;
      m.set(n.giro ?? SEM_GIRO, g);
    }
    return [...m.entries()].map(([chave, v]) => ({ chave, ...v })).sort((a, b) => b.total - a.total);
  }, [notas]);

  const abrirGiro = (g: { chave: string; total: number; fora: number; vencer: number; multa: number }) =>
    setGrupo({
      titulo: `Giro ${g.chave}`,
      sobretitulo: <span className="text-caption font-semibold text-azul-800">Notas pendentes por giro</span>,
      resumo: [
        { rotulo: "Notas", valor: fmt(g.total) },
        { rotulo: "Fora do prazo", valor: fmt(g.fora), tom: g.fora ? "text-destructive" : undefined },
        { rotulo: "A vencer", valor: fmt(g.vencer) },
        { rotulo: "Multa", valor: fmtBRL(g.multa, true) },
      ],
      notas: notas.filter((n) => (n.giro ?? SEM_GIRO) === g.chave) as LinhaBacklog[],
    });

  const carteiras = [...new Set(NOTAS.map((n) => n.carteira ?? SEM_CARTEIRA))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const municipios = [...new Set(NOTAS.map((n) => n.municipio))].sort((a, b) => nomeMunicipio(a).localeCompare(nomeMunicipio(b), "pt-BR"));

  return (
    <>
      <CabecalhoPagina
        titulo="Notas e prazos"
        descricao={`Regional ${REGIONAL_NOME} · notas pendentes do Anexo IV · posição de ${fmtData(BRUTO.dataBase)}`}
        acoes={
          <>
            <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME}</Badge>
            <ExtrairBase
              bases={() => [
                base("Notas pendentes", "notas-e-prazos", notas, [
                  { titulo: "Nota", valor: (n) => n.nota },
                  { titulo: "Município", valor: (n) => nomeMunicipio(n.municipio) },
                  { titulo: "Serviço", valor: (n) => n.servico },
                  { titulo: "Carteira", valor: (n) => n.carteira },
                  { titulo: "Giro", valor: (n) => n.giro },
                  { titulo: "Abertura", valor: (n) => n.abertura },
                  { titulo: "Prazo", valor: (n) => n.prazo },
                  { titulo: "Dias em aberto", valor: (n) => Math.max(dias(n.abertura, BASE) ?? 0, 0) },
                  { titulo: "Dias para vencer", valor: (n) => diasParaVencer(n, BASE) },
                  { titulo: "Status prazo", valor: (n) => textoStatus(n, BASE) },
                  { titulo: "Valor da multa (R$)", valor: (n) => n.valorMulta },
                  { titulo: "Data-base", valor: () => BRUTO.dataBase },
                ]),
              ]}
            />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Município" value={municipio} onChange={(e) => setMunicipio(e.target.value)} className="w-52">
          <option value="">Todos os municípios</option>
          {municipios.map((m) => (
            <option key={m} value={m}>{nomeMunicipio(m)}</option>
          ))}
        </Select>
        <Select aria-label="Carteira" value={carteira} onChange={(e) => setCarteira(e.target.value)} className="w-48">
          <option value="">Todas as carteiras</option>
          {carteiras.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <div className="relative w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar notas" placeholder="Buscar nota, município ou serviço" value={busca} onChange={(e) => setBusca(e.target.value)} className="pl-9" />
        </div>
      </div>

      {BRUTO.exemplo && (
        <Alert variant="warning">
          <Database />
          <AlertTitle>Dados de exemplo</AlertTitle>
          <AlertDescription>
            Fonte: SB_ATENDIMENTO.EQTL_PA.ANEXOIV_PENDENTES_BASE. Carteira = coluna CARTEIRA; Giro = coluna AGE; dias em aberto = data-base − INICIO_DESEJADO;
            prazo = CONCLUSAO_DESEJADA. Os valores reais entram quando o script scripts/exportar_snowflake.py for executado.
          </AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Vencendo hoje" valor={fmt(hoje.length)} detalhe={`${fmtBRL(hoje.reduce((a, n) => a + n.valorMulta, 0), true)} em multa a vencer`} Icone={CalendarClock} tom={hoje.length ? "atencao" : "sucesso"} onAbrir={() => abrir("Indicador", "Vencendo hoje", hoje)} />
        <Indicador rotulo="Fora do prazo" valor={fmt(fora.length)} detalhe={`${fmtBRL(fora.reduce((a, n) => a + n.valorMulta, 0), true)} em multa`} Icone={AlarmClock} tom={fora.length ? "critico" : "sucesso"} onAbrir={() => abrir("Indicador", "Fora do prazo", notas, true)} />
        <Indicador rotulo="A vencer" valor={fmt(aVencer.length)} detalhe={`${fmt(prox.length)} nos próximos 5 dias`} Icone={CalendarDays} onAbrir={() => abrir("Indicador", "A vencer", aVencer)} />
        <Indicador rotulo="Total de notas" valor={fmt(notas.length)} detalhe={`${fmtPct(notas.length ? (fora.length / notas.length) * 100 : 0)} fora do prazo`} Icone={FileText} onAbrir={() => abrir("Indicador", "Total de notas", notas)} />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Quantidade por carteira</CardTitle>
              <CardDescription>Notas pendentes · notas sem carteira aparecem como &quot;{SEM_CARTEIRA}&quot;</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={porCarteira.map((c) => ({ ...c, detalhe: `${fmt(fora.filter((n) => (n.carteira ?? SEM_CARTEIRA) === c.chave).length)} fora` }))}
              colunaRotulo="9rem"
              detalheFora
              onAbrir={(i, soFora) => abrir("Quantidade por carteira", i.chave, notas.filter((n) => (n.carteira ?? SEM_CARTEIRA) === i.chave), soFora)}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Top 10 maiores multas</CardTitle>
              <CardDescription>Fora do prazo (vencida) e a vencer (projetada)</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ListaBarras
              itens={top10.map((n, i) => ({ chave: `${n.nota} · ${nomeMunicipio(n.municipio)}`, id: String(i), valor: n.valorMulta, detalhe: n.foraPrazo ? "fora" : "a vencer" }))}
              onAbrir={(i) => abrirNota(top10[Number(i.id)])}
              formato={(v) => fmtBRL(v)}
              colunaRotulo="15rem"
              tom="bg-destructive"
            />
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Notas vencendo hoje</CardTitle>
            <CardDescription>Prazo em {fmtData(BRUTO.dataBase)} · maior multa primeiro · até 10 notas</CardDescription>
          </div>
          <Badge variant={hoje.length ? "warning" : "success"}>{fmt(hoje.length)} notas</Badge>
        </CardHeader>
        <CardContent className="p-0">
          <TabelaNotas onAbrir={abrirNota} base={BASE} notas={hoje} vazio="Nenhuma nota vence hoje." limite={10} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Próximos 5 dias</CardTitle>
            <CardDescription>Notas que vencem de amanhã até 5 dias · por data de vencimento · até 10 notas</CardDescription>
          </div>
          <Badge variant="info">{fmt(prox.length)} notas</Badge>
        </CardHeader>
        <CardContent className="p-0">
          <TabelaNotas onAbrir={abrirNota} base={BASE} notas={prox} vazio="Nenhuma nota vence nos próximos 5 dias." limite={10} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Giro</CardTitle>
            <CardDescription>Notas pendentes por giro (coluna AGE): total, fora do prazo, a vencer e multa</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Giro</TableHead>
                <TableHead className="text-right">Notas</TableHead>
                <TableHead className="text-right">Fora do prazo</TableHead>
                <TableHead className="text-right">A vencer</TableHead>
                <TableHead className="text-right">% fora</TableHead>
                <TableHead className="text-right">Multa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {giro.map((g) => (
                <TableRow key={g.chave} {...linhaClicavel(() => abrirGiro(g), `Ver as notas do giro ${g.chave}`)}>
                  <TableCell className="font-medium">{g.chave}</TableCell>
                  <TableCell className="text-right tabular">{fmt(g.total)}</TableCell>
                  <TableCell className="text-right tabular text-destructive">{fmt(g.fora)}</TableCell>
                  <TableCell className="text-right tabular">{fmt(g.vencer)}</TableCell>
                  <TableCell className="text-right tabular">{fmtPct((g.fora / g.total) * 100)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{fmtBRL(g.multa)}</TableCell>
                </TableRow>
              ))}
              {!giro.length && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Nenhuma nota encontrada.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Todas as notas</CardTitle>
            <CardDescription>Fora do prazo primeiro, depois por vencimento · mostrando até 50 de {fmt(notas.length)}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <TabelaNotas
            onAbrir={abrirNota}
            base={BASE}
            notas={[...notas].sort((a, b) => Number(b.foraPrazo) - Number(a.foraPrazo) || (a.prazo ?? "").localeCompare(b.prazo ?? ""))}
            vazio="Nenhuma nota encontrada com esses filtros."
          />
        </CardContent>
      </Card>
      <PopupNota nota={notaAberta} dataBase={BRUTO.dataBase} onFechar={() => setNotaAberta(null)} />
      <PopupGrupo grupo={grupo} dataBase={BRUTO.dataBase} onFechar={() => setGrupo(null)} />
    </>
  );
}
