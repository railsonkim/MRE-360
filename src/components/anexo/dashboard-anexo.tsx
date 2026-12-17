"use client";

import { useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, ClipboardCheck, MapPinned, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MUNICIPIO_POR_CHAVE } from "@/lib/radar";
import type { DadosBacklog, DadosFechados, LinhaFechados } from "@/lib/tipos-snowflake";
import { linhaClicavel } from "@/components/popup-detalhes";
import { PopupGrupo, type Grupo } from "./popup-nota";
import { cn } from "@/lib/utils";
import { CARTAO_ROLAVEL, ColunaRolavel, CONTEUDO_ROLAVEL } from "./kit";

type Linha = LinhaFechados;
// Somente Regional Sul (MUNICIPIO_POR_CHAVE contém apenas os municípios da regional)
const linhasSul = (d: DadosFechados) => d.linhas.filter((l) => MUNICIPIO_POR_CHAVE.has(l.municipio));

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

export const servicosFechados = (d: DadosFechados) => [...new Set(linhasSul(d).map((l) => l.servico))].sort();

/** Serviços fechados no período: prazo, evolução, serviços e municípios. */
export function AnaliseFechados({ servico, dados, backlog }: { servico: string; dados: DadosFechados; backlog?: DadosBacklog }) {
  const [grupo, setGrupo] = useState<Grupo | null>(null);

  const linhas = useMemo(
    () =>
      linhasSul(dados).filter((l) => !servico || l.servico === servico),
    [dados, servico],
  );

  const total = linhas.reduce((a, l) => a + l.total, 0);
  const fora = linhas.reduce((a, l) => a + l.foraPrazo, 0);
  const porMes = agrupar(linhas, (l) => l.mes).sort((a, b) => a.chave.localeCompare(b.chave));
  const porServico = agrupar(linhas, (l) => l.servico).sort((a, b) => b.pct - a.pct);
  const porMunicipio = agrupar(linhas, (l) => l.municipio).sort((a, b) => b.fora - a.fora);

  const acimaLimite = porMunicipio.filter((m) => m.pct > LIMITE_CRITICO).length;
  const maxMes = Math.max(1, ...porMes.map((m) => m.total));
  const ultimo = porMes.at(-1);
  const penultimo = porMes.at(-2);
  const variacao = ultimo && penultimo ? ultimo.pct - penultimo.pct : 0;

  const quebra = (titulo: string, ls: Linha[], chave: (l: Linha) => string, ordem: "fora" | "chave" = "fora", rotulo = (k: string) => k) => ({
    titulo,
    linhas: agrupar(ls, chave)
      .sort((a, b) => (ordem === "chave" ? a.chave.localeCompare(b.chave) : b.fora - a.fora || b.total - a.total))
      .map((x) => ({ ...x, chave: rotulo(x.chave) })),
  });
  const resumoDe = (t: number, f: number) => [
    { rotulo: "Fechados", valor: fmt(t) },
    { rotulo: "No prazo", valor: fmt(t - f) },
    { rotulo: "Fora do prazo", valor: fmt(f), tom: f ? "text-destructive" : undefined },
    { rotulo: "% fora", valor: fmtPct(pct(f, t)) },
  ];
  const nomeMun = (c: string) => MUNICIPIO_POR_CHAVE.get(c)?.nome ?? c;

  const abrirMunicipio = (m: (typeof porMunicipio)[number]) => {
    const ls = linhas.filter((l) => l.municipio === m.chave);
    const f = faixa(m.pct);
    setGrupo({
      titulo: nomeMun(m.chave),
      sobretitulo: (
        <Badge variant={f.variant}>
          <f.Icone /> {f.rotulo}
        </Badge>
      ),
      resumo: resumoDe(m.total, m.fora),
      quebras: [quebra("Por serviço", ls, (l) => l.servico), quebra("Por mês", ls, (l) => l.mes, "chave", rotuloMes)],
      ...(backlog && {
        tituloNotas: "Notas pendentes hoje neste município (backlog)",
        notas: backlog.linhas.filter((n) => n.municipio === m.chave && (!servico || n.servico === servico)),
      }),
    });
  };
  const abrirServico = (r: (typeof porServico)[number]) => {
    const ls = linhas.filter((l) => l.servico === r.chave);
    const f = faixa(r.pct);
    setGrupo({
      titulo: r.chave,
      sobretitulo: (
        <Badge variant={f.variant}>
          <f.Icone /> {f.rotulo}
        </Badge>
      ),
      resumo: resumoDe(r.total, r.fora),
      quebras: [quebra("Por município", ls, (l) => nomeMun(l.municipio)), quebra("Por mês", ls, (l) => l.mes, "chave", rotuloMes)],
      ...(backlog && {
        tituloNotas: "Pendentes hoje deste serviço",
        notas: backlog.linhas.filter((n) => MUNICIPIO_POR_CHAVE.has(n.municipio) && n.servico === r.chave),
        arquivo: "notas-pendentes-servico",
      }),
    });
  };
  const abrirMes = (r: (typeof porMes)[number]) => {
    const ls = linhas.filter((l) => l.mes === r.chave);
    setGrupo({
      titulo: `Serviços fechados em ${rotuloMes(r.chave)}`,
      sobretitulo: <span className="text-caption font-semibold text-azul-800">Resumo mensal</span>,
      resumo: resumoDe(r.total, r.fora),
      quebras: [quebra("Por município", ls, (l) => nomeMun(l.municipio)), quebra("Por serviço", ls, (l) => l.servico)],
    });
  };

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Serviços fechados" valor={fmt(total)} detalhe={`${porMunicipio.length} municípios`} Icone={ClipboardCheck} chip="bg-azul-50 text-azul-700" />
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

      {/* Evolução + resumo mensal empilhados à esquerda; a lista de serviços (longa) acompanha a altura deles e rola por dentro. */}
      <section className="grid gap-4 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-7">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Evolução mensal</CardTitle>
                <CardDescription>Serviços fechados no prazo e fora do prazo</CardDescription>
              </div>
              <div className="flex flex-wrap gap-3 text-caption text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-azul-700" /> No prazo</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive" /> Fora do prazo</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto"><div className="min-w-[520px]">
              <div className="flex h-56 items-end gap-4 border-b pb-px">
                {porMes.map((m) => (
                  <div key={m.chave} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${rotuloMes(m.chave)}: ${fmt(m.total)} fechados · ${fmt(m.fora)} fora do prazo (${fmtPct(m.pct)})`}>
                    <span className="text-caption font-medium tabular">{fmtPct(m.pct)}</span>
                    <div className="flex w-full max-w-14 flex-col gap-0.5" style={{ height: `${(m.total / maxMes) * 82}%` }}>
                      <div className="rounded-t-[4px] bg-destructive" style={{ height: `${pct(m.fora, m.total)}%`, minHeight: 2 }} />
                      <div className="flex-1 bg-azul-700 group-hover:bg-azul-900" />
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
              </div></div>
              <p className="mt-3 text-caption text-muted-foreground">Rótulo acima de cada coluna: percentual fora do prazo no mês.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b pb-4">
              <div>
                <CardTitle>Resumo mensal</CardTitle>
                <CardDescription>Fechados e percentual fora do prazo por mês · clique para detalhar</CardDescription>
              </div>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mês</TableHead>
                  <TableHead className="text-right">Fechados</TableHead>
                  <TableHead className="text-right">% fora</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...porMes].reverse().map((r) => {
                  const f = faixa(r.pct);
                  return (
                    <TableRow key={r.chave} {...linhaClicavel(() => abrirMes(r), `Ver detalhes de ${rotuloMes(r.chave)}`)}>
                      <TableCell className="font-medium">{rotuloMes(r.chave)}</TableCell>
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
        </div>
        <ColunaRolavel className="xl:col-span-5">
          <Card className={CARTAO_ROLAVEL}>
            <CardHeader>
              <div>
                <CardTitle>Fora do prazo por serviço</CardTitle>
                <CardDescription>Percentual de serviços fechados após o prazo · {fmt(porServico.length)} serviços</CardDescription>
              </div>
            </CardHeader>
            <CardContent className={CONTEUDO_ROLAVEL}>
              <ul className="divide-y">
                {porServico.map((s) => {
                  const f = faixa(s.pct);
                  return (
                    <li
                      key={s.chave}
                      {...linhaClicavel(() => abrirServico(s), `Ver detalhes de ${s.chave}`, "-mx-2 grid grid-cols-[1fr_6rem_3.5rem] items-center gap-3 rounded-md px-2 py-2.5 text-body hover:bg-muted/70")}
                      title={`${s.chave}: ${fmt(s.fora)} de ${fmt(s.total)} · clique para detalhar`}
                    >
                      <span className="truncate">{s.chave}</span>
                      <Progress value={(s.pct / 20) * 100} tone={f.tone} marker={(LIMITE_CRITICO / 20) * 100} />
                      <span className="text-right font-medium tabular">{fmtPct(s.pct)}</span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
            <p className="border-t px-5 py-2.5 text-caption text-muted-foreground">Escala 0–20%. O traço marca o limite de {LIMITE_CRITICO}%.</p>
          </Card>
        </ColunaRolavel>
      </section>

      <Card>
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
                <TableRow key={m.chave} {...linhaClicavel(() => abrirMunicipio(m), `Ver detalhes de ${mun?.nome ?? m.chave}`)}>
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
      <PopupGrupo grupo={grupo} dataBase={backlog?.dataBase ?? dados.geradoEm?.slice(0, 10) ?? ""} onFechar={() => setGrupo(null)} />
    </>
  );
}
