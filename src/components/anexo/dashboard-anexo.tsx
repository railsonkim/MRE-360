"use client";

import { useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, ClipboardCheck, Database, MapPinned, Timer } from "lucide-react";
import anexoJson from "@/data/anexo-iv.json";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import { MUNICIPIO_POR_CHAVE } from "@/lib/radar";
import { cn } from "@/lib/utils";

type Linha = { mes: string; municipio: string; servico: string; total: number; foraPrazo: number };
const DADOS = anexoJson as { geradoEm: string | null; exemplo: boolean; dias: number; linhas: Linha[] };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);
const fmtPct = (v: number) => `${v.toFixed(1).replace(".", ",")}%`;
const fmt = (n: number) => n.toLocaleString("pt-BR");
const titulo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

const LIMITE_ATENCAO = 5;
const LIMITE_CRITICO = 10;

function faixa(p: number) {
  if (p > LIMITE_CRITICO) return { variant: "destructive" as const, Icone: AlertOctagon, rotulo: "Crítico", tone: "destructive" as const };
  if (p > LIMITE_ATENCAO) return { variant: "warning" as const, Icone: AlertTriangle, rotulo: "Atenção", tone: "warning" as const };
  return { variant: "success" as const, Icone: CheckCircle2, rotulo: "No limite", tone: "success" as const };
}

function agrupar<K extends string>(linhas: Linha[], chave: (l: Linha) => K) {
  const m = new Map<K, { total: number; fora: number }>();
  for (const l of linhas) {
    const k = chave(l);
    const v = m.get(k) ?? { total: 0, fora: 0 };
    v.total += l.total;
    v.fora += l.foraPrazo;
    m.set(k, v);
  }
  return [...m.entries()].map(([k, v]) => ({ chave: k, ...v, pct: pct(v.fora, v.total) }));
}

function Indicador({ rotulo, valor, detalhe, Icone, chip }: { rotulo: string; valor: string; detalhe: string; Icone: typeof Timer; chip: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-caption font-medium text-muted-foreground">{rotulo}</span>
        <span className={cn("grid size-7 place-items-center rounded-md", chip)}>
          <Icone className="size-4" />
        </span>
      </div>
      <p className="mt-2 text-metric font-semibold tracking-tight tabular">{valor}</p>
      <p className="mt-0.5 text-caption text-muted-foreground">{detalhe}</p>
    </Card>
  );
}

export function DashboardAnexoIV() {
  const regionais = useMemo(
    () => [...new Set(DADOS.linhas.map((l) => MUNICIPIO_POR_CHAVE.get(l.municipio)?.regional ?? "N/I"))].sort(),
    [],
  );
  const servicos = useMemo(() => [...new Set(DADOS.linhas.map((l) => l.servico))].sort(), []);
  const [regional, setRegional] = useState("");
  const [servico, setServico] = useState("");

  const linhas = useMemo(
    () =>
      DADOS.linhas.filter(
        (l) => (!regional || MUNICIPIO_POR_CHAVE.get(l.municipio)?.regional === regional) && (!servico || l.servico === servico),
      ),
    [regional, servico],
  );

  const total = linhas.reduce((a, l) => a + l.total, 0);
  const fora = linhas.reduce((a, l) => a + l.foraPrazo, 0);
  const porMes = agrupar(linhas, (l) => l.mes).sort((a, b) => a.chave.localeCompare(b.chave));
  const porServico = agrupar(linhas, (l) => l.servico).sort((a, b) => b.pct - a.pct);
  const porMunicipio = agrupar(linhas, (l) => l.municipio).sort((a, b) => b.fora - a.fora);
  const porRegional = agrupar(linhas, (l) => MUNICIPIO_POR_CHAVE.get(l.municipio)?.regional ?? "N/I").sort((a, b) => b.pct - a.pct);
  const acimaLimite = porMunicipio.filter((m) => m.pct > LIMITE_CRITICO).length;
  const maxMes = Math.max(1, ...porMes.map((m) => m.total));
  const ultimo = porMes.at(-1);
  const penultimo = porMes.at(-2);
  const variacao = ultimo && penultimo ? ultimo.pct - penultimo.pct : 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Anexo IV"
        descricao={`Serviços comerciais fechados e cumprimento de prazo regulatório · últimos ${DADOS.dias} dias`}
        acoes={
          <>
            <Select aria-label="Regional" value={regional} onChange={(e) => setRegional(e.target.value)} className="w-44">
              <option value="">Todas as regionais</option>
              {regionais.map((r) => (
                <option key={r} value={r}>
                  {titulo(r)}
                </option>
              ))}
            </Select>
            <Select aria-label="Serviço" value={servico} onChange={(e) => setServico(e.target.value)} className="w-60">
              <option value="">Todos os serviços</option>
              {servicos.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </>
        }
      />

      {DADOS.exemplo ? (
        <Alert variant="warning">
          <Database />
          <AlertTitle>Dados de exemplo</AlertTitle>
          <AlertDescription>
            Esta tela passa a mostrar a base real de SB_ATENDIMENTO.EQTL_PA.ANEXOIV_FECHADAS_BASE depois que o script
            scripts/exportar_snowflake.py é executado e o resultado é enviado ao GitHub.
          </AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Database className="size-3.5" /> Snowflake · ANEXOIV_FECHADAS_BASE · atualizado em{" "}
          {DADOS.geradoEm ? new Date(DADOS.geradoEm).toLocaleString("pt-BR") : "—"}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Serviços fechados" valor={fmt(total)} detalhe={`${porMunicipio.length} municípios`} Icone={ClipboardCheck} chip="bg-navy-50 text-navy-700" />
        <Indicador rotulo="No prazo" valor={fmtPct(100 - pct(fora, total))} detalhe={`${fmt(total - fora)} serviços`} Icone={CheckCircle2} chip="bg-success-bg text-success" />
        <Indicador
          rotulo="Fora do prazo"
          valor={fmt(fora)}
          detalhe={`${fmtPct(pct(fora, total))} do total · ${variacao >= 0 ? "+" : ""}${variacao.toFixed(1).replace(".", ",")} p.p. no último mês`}
          Icone={Timer}
          chip="bg-destructive-bg text-destructive"
        />
        <Indicador rotulo={`Municípios acima de ${LIMITE_CRITICO}%`} valor={fmt(acimaLimite)} detalhe="de serviços fora do prazo" Icone={MapPinned} chip="bg-warning-bg text-warning" />
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Evolução mensal</CardTitle>
              <CardDescription>Serviços fechados no prazo e fora do prazo</CardDescription>
            </div>
            <div className="flex gap-3 text-caption text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-navy-700" /> No prazo</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive" /> Fora do prazo</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex h-56 items-end gap-4 border-b pb-px">
              {porMes.map((m) => (
                <div key={m.chave} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${rotuloMes(m.chave)}: ${fmt(m.total)} fechados · ${fmt(m.fora)} fora do prazo (${fmtPct(m.pct)})`}>
                  <span className="text-caption font-medium tabular">{fmtPct(m.pct)}</span>
                  <div className="flex w-full max-w-14 flex-col gap-0.5" style={{ height: `${(m.total / maxMes) * 82}%` }}>
                    <div className="rounded-t-[4px] bg-destructive" style={{ height: `${pct(m.fora, m.total)}%`, minHeight: 2 }} />
                    <div className="flex-1 bg-navy-700 group-hover:bg-navy-900" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-4">
              {porMes.map((m) => (
                <span key={m.chave} className="flex-1 text-center text-caption text-muted-foreground">
                  {rotuloMes(m.chave)}
                </span>
              ))}
            </div>
            <p className="mt-3 text-caption text-muted-foreground">Rótulo acima de cada coluna: percentual fora do prazo no mês.</p>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Fora do prazo por serviço</CardTitle>
              <CardDescription>Percentual de serviços fechados após o prazo</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {porServico.map((s) => {
                const f = faixa(s.pct);
                return (
                  <li key={s.chave} className="grid grid-cols-[1fr_6rem_3.5rem] items-center gap-3 py-2.5 text-body" title={`${s.chave}: ${fmt(s.fora)} de ${fmt(s.total)}`}>
                    <span className="truncate">{s.chave}</span>
                    <Progress value={(s.pct / 20) * 100} tone={f.tone} marker={(LIMITE_CRITICO / 20) * 100} />
                    <span className="text-right font-medium tabular">{fmtPct(s.pct)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-caption text-muted-foreground">Escala 0–20%. O traço marca o limite de {LIMITE_CRITICO}%.</p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader className="border-b pb-4">
            <div>
              <CardTitle>Municípios com mais serviços fora do prazo</CardTitle>
              <CardDescription>Faixas: até {LIMITE_ATENCAO}% no limite · até {LIMITE_CRITICO}% atenção · acima de {LIMITE_CRITICO}% crítico</CardDescription>
            </div>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Município</TableHead>
                <TableHead>Regional</TableHead>
                <TableHead className="text-right">Fechados</TableHead>
                <TableHead className="text-right">Fora do prazo</TableHead>
                <TableHead className="w-48">% fora do prazo</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {porMunicipio.slice(0, 12).map((m) => {
                const mun = MUNICIPIO_POR_CHAVE.get(m.chave);
                const f = faixa(m.pct);
                return (
                  <TableRow key={m.chave}>
                    <TableCell className="font-medium">{mun?.nome ?? "Não identificado"}</TableCell>
                    <TableCell className="text-muted-foreground">{mun ? titulo(mun.regional) : "—"}</TableCell>
                    <TableCell className="text-right tabular">{fmt(m.total)}</TableCell>
                    <TableCell className="text-right tabular">{fmt(m.fora)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Progress value={(m.pct / 20) * 100} tone={f.tone} className="w-24" />
                        <span className="text-caption font-medium tabular">{fmtPct(m.pct)}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={f.variant}>
                        <f.Icone /> {f.rotulo}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader className="border-b pb-4">
            <div>
              <CardTitle>Por regional</CardTitle>
              <CardDescription>Volume e percentual fora do prazo</CardDescription>
            </div>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Regional</TableHead>
                <TableHead className="text-right">Fechados</TableHead>
                <TableHead className="text-right">% fora</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {porRegional.map((r) => {
                const f = faixa(r.pct);
                return (
                  <TableRow key={r.chave}>
                    <TableCell className="font-medium">{titulo(r.chave)}</TableCell>
                    <TableCell className="text-right tabular">{fmt(r.total)}</TableCell>
                    <TableCell className="text-right">
                      <span className={cn("inline-flex items-center gap-1 font-medium tabular", f.tone === "destructive" ? "text-destructive" : f.tone === "warning" ? "text-warning" : "text-success")}>
                        <f.Icone className="size-3.5" /> {fmtPct(r.pct)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      </section>
    </>
  );
}
