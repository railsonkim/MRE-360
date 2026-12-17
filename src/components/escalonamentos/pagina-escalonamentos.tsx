"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { AlarmClock, ArrowRight, ArrowUpRight, Gauge, Hourglass, Kanban, Search, Send, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import { ExtrairBase } from "@/components/extrair-base";
import { fmt, fmtPct, Indicador, ListaBarras, soma } from "@/components/anexo/kit";
import { NIVEIS, type Nivel } from "@/lib/data";
import { NOME_NIVEL, br, daCadastrada, useQuadro } from "@/lib/kanban";
import { useDemandas } from "@/lib/store-demandas";
import { REGIONAL_NOME } from "@/lib/radar";
import { base } from "@/lib/exportar";
import {
  COR_NIVEL,
  GATILHO,
  SITUACAO,
  escalonamentosDa,
  montarFila,
  type ItemFila,
  type RegistroEscalonamento,
  type Situacao,
} from "@/lib/escalonamentos";
import { cn } from "@/lib/utils";
import { ListaAnexos } from "@/components/anexos-escalonamento";
import { infoDoKanban, PopupDemanda, type InfoDemanda } from "@/components/popup-demanda";
import { linhaClicavel } from "@/components/popup-detalhes";

const nada = () => () => {};
const plural = (n: number, s: string, p = `${s}s`) => `${fmt(n)} ${n === 1 ? s : p}`;

function SeloNivel({ n, className }: { n: Nivel; className?: string }) {
  return (
    <span
      className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-full border bg-card px-1.5 text-caption font-semibold tabular", className)}
      title={`${n} – ${NOME_NIVEL[n]}`}
    >
      <span className="size-2 rounded-full" style={{ background: COR_NIVEL[n] }} />
      {n}
    </span>
  );
}

function tomConsumo(p: number) {
  return p >= 100 ? ("destructive" as const) : p >= 80 ? ("destructive" as const) : p >= 50 ? ("warning" as const) : ("primary" as const);
}

function TextoRegua({ item }: { item: ItemFila }) {
  if (item.exige)
    return (
      <span className="text-caption text-warning">
        Subir para {item.exige}
        {item.diasAlemRegua > 0 && ` · ${plural(item.diasAlemRegua, "dia")} além da régua`}
      </span>
    );
  if (item.limite) return <span className="text-caption text-muted-foreground">Sobe até {br(item.limite)}</span>;
  return <span className="text-caption text-muted-foreground">Último nível</span>;
}

export function PaginaEscalonamentos() {
  const montado = useSyncExternalStore(nada, () => true, () => false);
  const salvas = useQuadro();
  const cadastradas = useDemandas();
  const demandas = useMemo(() => {
    const conhecidos = new Set(salvas.map((d) => d.protocolo));
    return [...cadastradas.filter((c) => !conhecidos.has(c.protocolo)).map(daCadastrada), ...salvas];
  }, [salvas, cadastradas]);

  const fila = useMemo(() => montarFila(demandas), [demandas]);
  const registros = useMemo(
    () => demandas.flatMap(escalonamentosDa).sort((a, b) => b.data.localeCompare(a.data) || a.demanda.protocolo.localeCompare(b.demanda.protocolo)),
    [demandas],
  );
  const motivos = useMemo(() => [...new Set(registros.map((r) => r.motivo))].sort((a, b) => a.localeCompare(b, "pt-BR")), [registros]);

  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [nivel, setNivel] = useState<Nivel | "">("");
  const [motivo, setMotivo] = useState("");
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState<InfoDemanda | null>(null);

  const q = busca.trim().toLowerCase();
  const casaBusca = (d: ItemFila["d"]) =>
    !q || [d.protocolo, d.assunto, d.municipio, d.origem, d.responsavelOriginal, d.responsavelAtual].some((v) => v.toLowerCase().includes(q));

  // nível e motivo valem para a fila e para o histórico; situação só para a fila
  const filaBase = fila.filter((i) => (!nivel || i.d.nivel === nivel) && (!motivo || i.ultimo?.motivo === motivo) && casaBusca(i.d));
  const filaFiltrada = filaBase.filter((i) => !situacao || i.situacao === situacao);
  const historico = registros.filter((r) => (!nivel || r.para === nivel) && (!motivo || r.motivo === motivo) && casaBusca(r.demanda));

  // mesmo critério do Kanban: régua já pede nível acima (inclui as vencidas)
  const pendentes = fila.filter((i) => i.exige).length;
  const pendentesNoPrazo = fila.filter((i) => i.situacao === "pendente").length;
  const vencidas = fila.filter((i) => i.situacao === "vencida").length;
  const dentro = registros.filter((r) => r.atraso <= 0).length;
  const pctDentro = registros.length ? (dentro / registros.length) * 100 : 100;
  const acimaN1 = fila.filter((i) => i.d.nivel !== "N1");
  const parado = acimaN1.length ? acimaN1.reduce((a, i) => a + i.diasNoNivel, 0) / acimaN1.length : 0;

  const porNivel = NIVEIS.map((n) => {
    const doNivel = fila.filter((i) => i.d.nivel === n.id);
    const recebidos = registros.filter((r) => r.para === n.id);
    return {
      ...n,
      naFila: doNivel.length,
      aguardando: doNivel.filter((i) => i.d.etapa === "intervencao").length,
      pendentes: doNivel.filter((i) => i.exige).length,
      recebidos: recebidos.length,
      noPrazo: recebidos.filter((r) => r.atraso <= 0).length,
      parado: doNivel.length ? doNivel.reduce((a, i) => a + i.diasNoNivel, 0) / doNivel.length : 0,
    };
  });

  const filtrosAtivos = [situacao, nivel, motivo, busca].filter(Boolean).length;
  const limpar = () => {
    setSituacao(null);
    setNivel("");
    setMotivo("");
    setBusca("");
  };

  const bases = () => [
    base("Fila de escalonamentos (demandas abertas)", "escalonamentos-fila", filaFiltrada, [
      { titulo: "Protocolo", valor: (i) => i.d.protocolo },
      { titulo: "Nota", valor: (i) => i.d.nota },
      { titulo: "Assunto", valor: (i) => i.d.assunto },
      { titulo: "Origem", valor: (i) => i.d.origem },
      { titulo: "Município", valor: (i) => i.d.municipio },
      { titulo: "Criticidade", valor: (i) => i.d.criticidade },
      { titulo: "Nível atual", valor: (i) => `${i.d.nivel} – ${NOME_NIVEL[i.d.nivel]}` },
      { titulo: "Situação", valor: (i) => SITUACAO[i.situacao].rotulo },
      { titulo: "Escalonamento pendente para", valor: (i) => i.exige },
      { titulo: "Dias além da régua", valor: (i) => (i.exige ? i.diasAlemRegua : 0) },
      { titulo: "Limite da régua no nível", valor: (i) => i.limite },
      { titulo: "Dias parada no nível", valor: (i) => i.diasNoNivel },
      { titulo: "Prazo consumido (%)", valor: (i) => i.consumo },
      { titulo: "Recebimento", valor: (i) => i.d.recebimento },
      { titulo: "Prazo", valor: (i) => i.d.prazo },
      { titulo: "Último escalonamento", valor: (i) => (i.ultimo ? `${i.ultimo.de} → ${i.ultimo.para}` : null) },
      { titulo: "Data do último escalonamento", valor: (i) => i.ultimo?.data },
      { titulo: "Escalado por", valor: (i) => i.ultimo?.autor },
      { titulo: "Motivo", valor: (i) => i.ultimo?.motivo },
      { titulo: "Decisão esperada", valor: (i) => i.ultimo?.intervencao },
      { titulo: "Responsável original", valor: (i) => i.d.responsavelOriginal },
      { titulo: "Responsável atual", valor: (i) => i.d.responsavelAtual },
      { titulo: "Área executora", valor: (i) => i.d.areaExecutora },
    ]),
    base("Histórico de escalonamentos", "escalonamentos-historico", historico, [
      { titulo: "Data", valor: (r: RegistroEscalonamento) => r.data },
      { titulo: "Protocolo", valor: (r) => r.demanda.protocolo },
      { titulo: "Assunto", valor: (r) => r.demanda.assunto },
      { titulo: "Município", valor: (r) => r.demanda.municipio },
      { titulo: "De", valor: (r) => `${r.de} – ${NOME_NIVEL[r.de]}` },
      { titulo: "Para", valor: (r) => `${r.para} – ${NOME_NIVEL[r.para]}` },
      { titulo: "Escalado por", valor: (r) => r.autor },
      { titulo: "Motivo", valor: (r) => r.motivo },
      { titulo: "Decisão esperada", valor: (r) => r.intervencao },
      { titulo: "Ações anteriores", valor: (r) => r.acoes },
      { titulo: "Anexos", valor: (r) => r.anexos.map((a) => a.nome).join(" | ") || null },
      { titulo: "Prazo consumido na data (%)", valor: (r) => r.consumoNaData },
      { titulo: "Limite da régua", valor: (r) => r.limite },
      { titulo: "Dentro da régua", valor: (r) => r.atraso <= 0 },
      { titulo: "Dias após a régua", valor: (r) => Math.max(0, r.atraso) },
    ]),
  ];

  const cabecalho = (
    <CabecalhoPagina
      titulo="Escalonamentos"
      descricao={`Regional ${REGIONAL_NOME} · quem escalou para quem, motivo, decisão esperada e tempo parado em cada nível`}
      acoes={
        <>
          <Badge variant="info" className="h-9 rounded-md px-3 text-body">Regional {REGIONAL_NOME}</Badge>
          <Link href="/kanban" className={buttonVariants({ variant: "outline" })}>
            <Kanban /> Abrir Kanban
          </Link>
          <ExtrairBase bases={bases} />
        </>
      }
    />
  );

  if (!montado)
    return (
      <>
        {cabecalho}
        <div className="h-[640px] animate-pulse rounded-lg bg-muted" aria-label="Carregando escalonamentos" />
      </>
    );

  return (
    <>
      {cabecalho}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Indicador
          rotulo="Na fila de escalonamento"
          valor={fmt(fila.length)}
          detalhe={`${fmt(acimaN1.length)} acima do N1 · ${fmt(fila.length - acimaN1.length)} ainda no N1`}
          Icone={ArrowUpRight}
        />
        <Indicador
          rotulo="Escalonamento pendente"
          valor={fmt(pendentes)}
          detalhe={`régua pede nível acima · ${fmt(pendentesNoPrazo)} ainda no prazo`}
          Icone={AlarmClock}
          tom={pendentes ? "atencao" : "sucesso"}
        />
        <Indicador rotulo="Prazo vencido" valor={fmt(vencidas)} detalhe="abertas com 100% do prazo consumido" Icone={AlarmClock} tom={vencidas ? "critico" : "sucesso"} />
        <Indicador
          rotulo="Escalonamento dentro da régua"
          valor={fmtPct(pctDentro)}
          detalhe={`meta 100% · ${fmt(dentro)} de ${plural(registros.length, "escalonamento")}`}
          Icone={Gauge}
          tom={pctDentro >= 100 ? "sucesso" : pctDentro >= 80 ? "atencao" : "critico"}
        />
        <Indicador
          rotulo="Tempo parado no nível"
          valor={`${parado.toFixed(1).replace(".", ",")} dias`}
          detalhe="média desde a chegada ao nível atual"
          Icone={Hourglass}
          tom="atencao"
        />
      </section>

      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Escalonamentos por nível</CardTitle>
            <CardDescription>
              Demandas abertas paradas em cada nível, decisões aguardadas e escalonamentos recebidos. Clique em um nível para filtrar.
            </CardDescription>
          </div>
          {nivel && (
            <button type="button" onClick={() => setNivel("")} className="text-caption font-medium text-info hover:underline">
              Ver todos os níveis
            </button>
          )}
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
            {porNivel.map((n) => {
              const ativo = nivel === n.id;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setNivel(ativo ? "" : n.id)}
                    className={cn(
                      "flex h-full w-full flex-col rounded-lg border bg-card p-3 text-left transition-colors hover:border-azul-300 hover:bg-muted/40",
                      ativo && "border-primary ring-2 ring-primary/15",
                      nivel && !ativo && "opacity-55",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-6 w-1 rounded-full" style={{ background: n.cor }} />
                      <span className="min-w-0">
                        <span className="block text-body font-semibold">
                          {n.id} · {n.titulo}
                        </span>
                        <span className="block truncate text-caption text-muted-foreground">
                          {n.papel} · gatilho {n.gatilho}%
                        </span>
                      </span>
                    </span>
                    <span className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-metric font-semibold tabular">{fmt(n.naFila)}</span>
                      <span className="text-caption text-muted-foreground">{n.id === "N1" ? "a escalonar" : "no nível"}</span>
                    </span>
                    <span className="mt-2 grid gap-1 text-caption text-muted-foreground">
                      {n.id !== "N1" && (
                        <span className="flex justify-between gap-2">
                          Aguardando decisão <b className="font-medium text-foreground tabular">{fmt(n.aguardando)}</b>
                        </span>
                      )}
                      <span className="flex justify-between gap-2">
                        Pendentes de subir <b className={cn("font-medium tabular", n.pendentes ? "text-warning" : "text-foreground")}>{fmt(n.pendentes)}</b>
                      </span>
                      {n.id !== "N1" && (
                        <>
                          <span className="flex justify-between gap-2">
                            Recebidos (no prazo) <b className="font-medium text-foreground tabular">{fmt(n.recebidos)} ({fmt(n.noPrazo)})</b>
                          </span>
                          <span className="flex justify-between gap-2">
                            Parado em média <b className="font-medium text-foreground tabular">{n.parado.toFixed(1).replace(".", ",")} d</b>
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-card px-3 text-muted-foreground shadow-xs focus-within:border-ring sm:w-72">
          <Search className="size-4 shrink-0" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Protocolo, assunto, município, responsável…"
            className="w-full bg-transparent text-body text-foreground outline-none placeholder:text-subtle-foreground"
            aria-label="Buscar"
          />
        </label>
        <Select aria-label="Nível atual" value={nivel} onChange={(e) => setNivel(e.target.value as Nivel | "")} className="w-48">
          <option value="">Todos os níveis</option>
          {NIVEIS.map((n) => (
            <option key={n.id} value={n.id}>
              {n.id} – {n.titulo}
            </option>
          ))}
        </Select>
        <Select aria-label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-64">
          <option value="">Todos os motivos</option>
          {motivos.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </Select>
        {filtrosAtivos > 0 && (
          <button type="button" onClick={limpar} className="flex h-9 items-center gap-1 px-1 text-caption font-medium text-info hover:underline">
            <X className="size-3.5" /> Limpar filtros ({filtrosAtivos})
          </button>
        )}
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Fila de escalonamentos</CardTitle>
            <CardDescription>Demandas abertas acima do N1 ou que já deviam ter subido. Vencidas e pendentes primeiro.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro de situação">
            {(Object.keys(SITUACAO) as Situacao[]).map((s) => {
              const ativo = situacao === s;
              const qtd = filaBase.filter((i) => i.situacao === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setSituacao(ativo ? null : s)}
                  className={cn(
                    "h-8 rounded-full border px-3 text-caption font-medium transition-colors",
                    ativo ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {SITUACAO[s].rotulo}
                  <span className="ml-1.5 tabular opacity-70">{fmt(qtd)}</span>
                </button>
              );
            })}
          </div>
        </CardHeader>

        {filaFiltrada.length === 0 ? (
          <CardContent>
            <p className="rounded-md bg-muted/60 px-4 py-8 text-center text-body text-muted-foreground">Nenhuma demanda em escalonamento com esses filtros.</p>
          </CardContent>
        ) : (
          <>
            {/* Tabela (tablet e desktop) */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Demanda</TableHead>
                    <TableHead>Nível atual e último escalonamento</TableHead>
                    <TableHead>Motivo e decisão esperada</TableHead>
                    <TableHead className="w-44">Prazo e régua</TableHead>
                    <TableHead className="text-right">Parada</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filaFiltrada.map((i) => (
                    <TableRow
                      key={i.d.protocolo}
                      {...linhaClicavel(() => setAberta(infoDoKanban(i.d)), `Ver detalhes de ${i.d.protocolo}`)}
                      className={cn(linhaClicavel(() => {}).className, "align-top")}
                    >
                      <TableCell className="max-w-56 py-2.5 whitespace-normal">
                        <button type="button" onClick={() => setAberta(infoDoKanban(i.d))} className="font-medium text-info tabular hover:underline">
                          {i.d.protocolo}
                        </button>
                        <span className="block truncate" title={i.d.assunto}>
                          {i.d.assunto}
                        </span>
                        <span className="block text-caption text-muted-foreground">
                          {i.d.municipio} · {i.d.origem}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-60 py-2.5 whitespace-normal">
                        {i.ultimo && i.ultimo.para === i.d.nivel ? (
                          <span className="flex items-center gap-1">
                            <SeloNivel n={i.ultimo.de} />
                            <ArrowRight className="size-3.5 text-muted-foreground" />
                            <SeloNivel n={i.ultimo.para} />
                          </span>
                        ) : (
                          <SeloNivel n={i.d.nivel} />
                        )}
                        <span className="mt-1 block text-caption text-muted-foreground">
                          Com {i.d.responsavelAtual}
                          {i.ultimo ? ` · escalado em ${br(i.ultimo.data)} por ${i.ultimo.autor}` : " · ainda não escalonada"}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-64 min-w-48 py-2.5 whitespace-normal">
                        {i.ultimo ? (
                          <>
                            <span className="block">{i.ultimo.motivo}</span>
                            {i.ultimo.intervencao && <span className="block text-caption text-muted-foreground">{i.ultimo.intervencao}</span>}
                          </>
                        ) : (
                          <span className="text-caption text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="w-44 py-2.5 whitespace-normal">
                        <span className="flex items-baseline justify-between gap-2 text-caption">
                          <span className="font-medium tabular">{i.consumo}%</span>
                          <span className="text-muted-foreground">vence {br(i.d.prazo).slice(0, 5)}</span>
                        </span>
                        <Progress value={i.consumo} tone={tomConsumo(i.consumo)} marker={i.proximo ? GATILHO[i.proximo] : undefined} className="mt-1" />
                        <span className="mt-1 block">
                          <TextoRegua item={i} />
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5 text-right tabular">
                        <span className="font-medium">{fmt(i.diasNoNivel)}</span>
                        <span className="block text-caption text-muted-foreground">{i.diasNoNivel === 1 ? "dia" : "dias"}</span>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <Badge variant={SITUACAO[i.situacao].tom}>{SITUACAO[i.situacao].rotulo}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Cartões (celular) */}
            <ul className="divide-y border-t md:hidden">
              {filaFiltrada.map((i) => (
                <li
                  key={i.d.protocolo}
                  {...linhaClicavel(() => setAberta(infoDoKanban(i.d)), `Ver detalhes de ${i.d.protocolo}`)}
                  className={cn(linhaClicavel(() => {}).className, "space-y-2 px-4 py-3 hover:bg-muted/50")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" onClick={() => setAberta(infoDoKanban(i.d))} className="text-caption font-medium text-info tabular hover:underline">
                        {i.d.protocolo}
                      </button>
                      <p className="truncate text-body font-medium">{i.d.assunto}</p>
                      <p className="text-caption text-muted-foreground">
                        {i.d.municipio} · {i.d.origem}
                      </p>
                    </div>
                    <SeloNivel n={i.d.nivel} />
                  </div>
                  {i.ultimo && (
                    <p className="flex flex-wrap items-center gap-1 text-caption text-muted-foreground">
                      <SeloNivel n={i.ultimo.de} />
                      <ArrowRight className="size-3.5" />
                      <SeloNivel n={i.ultimo.para} />
                      <span>
                        {br(i.ultimo.data)} · {i.ultimo.motivo}
                      </span>
                    </p>
                  )}
                  <div>
                    <span className="flex items-baseline justify-between gap-2 text-caption">
                      <span className="font-medium tabular">{i.consumo}% do prazo</span>
                      <span className="text-muted-foreground">parada há {plural(i.diasNoNivel, "dia")}</span>
                    </span>
                    <Progress value={i.consumo} tone={tomConsumo(i.consumo)} className="mt-1" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={SITUACAO[i.situacao].tom}>{SITUACAO[i.situacao].rotulo}</Badge>
                    <TextoRegua item={i} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <section className="grid gap-4 2xl:grid-cols-12">
        <Card className="2xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Motivos dos escalonamentos</CardTitle>
              <CardDescription>Todos os escalonamentos registrados (filtros de nível e motivo aplicados)</CardDescription>
            </div>
          </CardHeader>
          {/* Motivos + caminho entre níveis preenchem a altura do histórico ao lado; a nota fica no pé. */}
          <CardContent className="flex flex-1 flex-col">
            {historico.length ? (
              <>
                <ListaBarras itens={soma(historico, (r) => r.motivo, () => 1)} colunaRotulo="13rem" />
                <p className="mt-5 mb-2 text-caption font-medium text-muted-foreground">Caminho entre níveis</p>
                <ListaBarras itens={soma(historico, (r) => `${r.de} → ${r.para}`, () => 1)} colunaRotulo="13rem" tom="bg-azul-300" />
              </>
            ) : (
              <p className="text-body text-muted-foreground">Sem escalonamentos registrados.</p>
            )}
            <div className="mt-auto pt-4">
              <p className="rounded-md bg-info-bg px-3 py-2 text-caption text-info">
                Todo escalonamento exige motivo e a decisão esperada do próximo nível. O responsável original acompanha a demanda até o encerramento.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden 2xl:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Histórico de escalonamentos</CardTitle>
              <CardDescription>Mais recentes primeiro · comparado com o limite da régua para sair do nível de origem</CardDescription>
            </div>
          </CardHeader>
          {historico.length ? (
            <div className="max-h-[440px] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted">
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Demanda</TableHead>
                    <TableHead>De → para</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Anexos</TableHead>
                    <TableHead className="text-right">Prazo usado</TableHead>
                    <TableHead>Régua</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historico.map((r) => (
                    <TableRow key={`${r.demanda.protocolo}-${r.para}-${r.data}`} {...linhaClicavel(() => setAberta(infoDoKanban(r.demanda)), `Ver detalhes de ${r.demanda.protocolo}`)}>
                      <TableCell className="tabular">{br(r.data)}</TableCell>
                      <TableCell>
                        <button type="button" onClick={() => setAberta(infoDoKanban(r.demanda))} className="font-medium text-info tabular hover:underline">
                          {r.demanda.protocolo}
                        </button>
                        <span className="block max-w-56 truncate text-caption text-muted-foreground" title={r.demanda.assunto}>
                          {r.demanda.assunto}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1">
                          <SeloNivel n={r.de} />
                          <ArrowRight className="size-3.5 text-muted-foreground" />
                          <SeloNivel n={r.para} />
                        </span>
                        <span className="mt-0.5 block max-w-52 truncate text-caption text-muted-foreground" title={r.autor}>por {r.autor}</span>
                      </TableCell>
                      <TableCell className="max-w-56 truncate" title={r.intervencao ? `Decisão esperada: ${r.intervencao}` : undefined}>
                        {r.motivo}
                      </TableCell>
                      <TableCell>
                        {r.anexos.length ? (
                          <ListaAnexos anexos={r.anexos} compacto className="max-w-64" />
                        ) : (
                          <span className="text-caption text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular">{r.consumoNaData}%</TableCell>
                      <TableCell>
                        {r.atraso <= 0 ? (
                          <Badge variant="success">Dentro da régua</Badge>
                        ) : (
                          <Badge variant="warning" title={`Limite da régua: ${br(r.limite)}`}>
                            {plural(r.atraso, "dia")} depois
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <CardContent>
              <p className="text-body text-muted-foreground">Nenhum escalonamento com esses filtros.</p>
            </CardContent>
          )}
        </Card>
      </section>

      <p className="flex items-start gap-2 text-caption text-muted-foreground">
        <Send className="mt-0.5 size-3.5 shrink-0" />
        Régua (gatilho máximo pelo prazo consumido): {NIVEIS.map((n) => `${n.id} ${n.gatilho}%`).join(" · ")} · 100% = violação do prazo. O escalonamento pode ser
        antecipado por criticidade ou impedimento. Dados do quadro Kanban deste navegador.
      </p>
      <PopupDemanda info={aberta} onFechar={() => setAberta(null)} />
    </>
  );
}
