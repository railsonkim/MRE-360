"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock3,
  Columns3,
  Inbox,
  Layers,
  MapPin,
  PlusCircle,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PainelHierarquia } from "@/components/kanban/painel-hierarquia";
import { NIVEIS, type Nivel } from "@/lib/data";
import {
  ETAPAS,
  NOME_NIVEL,
  ORDEM_NIVEL,
  RESPONSAVEL_NIVEL,
  aberta,
  br,
  consumo,
  daCadastrada,
  escalonamentoPendente,
  hojeISO,
  proximoGatilho,
  restaurarExemplo,
  salvarDemanda,
  useQuadro,
  vencida,
  type DemandaKanban,
  type Etapa,
} from "@/lib/kanban";
import { useDemandas } from "@/lib/store-demandas";
import { cn } from "@/lib/utils";

type Agrupar = "etapa" | "nivel";
type Coluna = { id: string; titulo: string; descricao: string; Icone: typeof Inbox; itens: DemandaKanban[] };

const ICONE_ETAPA: Record<Etapa, typeof Inbox> = {
  nova: CircleDashed,
  tratamento: CircleDot,
  intervencao: ArrowUpRight,
  validacao: ShieldCheck,
  encerrada: CheckCircle2,
};

const TOM_CRITICIDADE = { Baixa: "neutral", Média: "info", Alta: "warning", Emergencial: "destructive" } as const;

const MOTIVOS = [
  "Incapacidade de resolução no nível",
  "Descumprimento de prazo",
  "Falta de autonomia",
  "Impedimento",
  "Aumento da criticidade",
];

function tomPrazo(p: number, d: DemandaKanban) {
  if (!aberta(d)) return "success" as const;
  if (p >= 80) return "destructive" as const;
  if (p >= 50) return "warning" as const;
  return "primary" as const;
}

const iniciais = (nome: string) =>
  nome
    .split(" ")
    .filter((p) => p.length > 2 || /^[A-Z]/.test(p))
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

// ---------------------------------------------------------------------------
// Ações (registram histórico)
// ---------------------------------------------------------------------------
type Pendente =
  | { tipo: "escalonar"; d: DemandaKanban; para: Nivel }
  | { tipo: "solucao"; d: DemandaKanban }
  | { tipo: "encerrar"; d: DemandaKanban };

function registrar(d: DemandaKanban, texto: string, mudancas: Partial<DemandaKanban>, autor = "Frederico Nolasco") {
  salvarDemanda({ ...d, ...mudancas, historico: [...d.historico, { data: hojeISO(), texto, autor }] });
}

/** Mover sem formulário (voltar etapa, devolver a nível inferior, iniciar tratamento). */
function moverSimples(d: DemandaKanban, etapa: Etapa) {
  const titulo = ETAPAS.find((e) => e.id === etapa)!.titulo;
  const reabriu = !aberta(d) && etapa !== "validacao" && etapa !== "encerrada";
  registrar(d, reabriu ? `Reaberta: ${titulo}` : `Etapa alterada para ${titulo}`, {
    etapa,
    resolvidaEm: reabriu ? undefined : d.resolvidaEm,
    solucaoData: reabriu ? undefined : d.solucaoData,
  });
}

function devolver(d: DemandaKanban, para: Nivel) {
  registrar(d, `Devolvida ao ${para} – ${NOME_NIVEL[para]}`, {
    nivel: para,
    responsavelAtual: para === "N1" ? d.responsavelOriginal : RESPONSAVEL_NIVEL[para],
  });
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------
export function QuadroKanban() {
  const salvas = useQuadro();
  const cadastradas = useDemandas();
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // Demandas cadastradas em "Nova demanda" entram no quadro como "Nova / N1".
  const demandas = useMemo(() => {
    const conhecidos = new Set(salvas.map((d) => d.protocolo));
    return [...cadastradas.filter((c) => !conhecidos.has(c.protocolo)).map(daCadastrada), ...salvas];
  }, [salvas, cadastradas]);

  const [agrupar, setAgrupar] = useState<Agrupar>("etapa");
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [criticidade, setCriticidade] = useState("");
  const [nivel, setNivel] = useState<Nivel | null>(null);
  const [soVencidas, setSoVencidas] = useState(false);
  const [soPendentes, setSoPendentes] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [painel, setPainel] = useState(true);

  const opcoes = (k: "origem" | "municipio" | "criticidade") => [...new Set(demandas.map((d) => d[k]))].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return demandas.filter(
      (d) =>
        (!q || [d.protocolo, d.assunto, d.municipio, d.origem, d.responsavelOriginal, d.responsavelAtual].some((v) => v.toLowerCase().includes(q))) &&
        (!origem || d.origem === origem) &&
        (!municipio || d.municipio === municipio) &&
        (!criticidade || d.criticidade === criticidade) &&
        (!nivel || d.nivel === nivel) &&
        (!soVencidas || vencida(d)) &&
        (!soPendentes || escalonamentoPendente(d)),
    );
  }, [demandas, busca, origem, municipio, criticidade, nivel, soVencidas, soPendentes]);

  const filtrosAtivos = [busca, origem, municipio, criticidade, nivel, soVencidas, soPendentes].filter(Boolean).length;
  const limpar = () => {
    setBusca("");
    setOrigem("");
    setMunicipio("");
    setCriticidade("");
    setNivel(null);
    setSoVencidas(false);
    setSoPendentes(false);
  };

  const ordenar = (l: DemandaKanban[]) => [...l].sort((a, b) => consumo(b) - consumo(a));
  const colunas: Coluna[] =
    agrupar === "etapa"
      ? ETAPAS.map((e) => ({ ...e, Icone: ICONE_ETAPA[e.id], itens: ordenar(filtradas.filter((d) => d.etapa === e.id)) }))
      : NIVEIS.map((n) => ({
          id: n.id,
          titulo: `${n.id} ${n.titulo}`,
          descricao: `${n.papel} · gatilho ${n.gatilho}%`,
          Icone: Layers,
          itens: ordenar(filtradas.filter((d) => aberta(d) && d.nivel === n.id)),
        }));

  const soltar = (colunaId: string) => {
    const d = demandas.find((x) => x.protocolo === arrastando);
    setArrastando(null);
    setAlvo(null);
    if (!d) return;
    if (agrupar === "nivel") {
      const para = colunaId as Nivel;
      const delta = ORDEM_NIVEL.indexOf(para) - ORDEM_NIVEL.indexOf(d.nivel);
      if (delta > 0) setPendente({ tipo: "escalonar", d, para });
      else if (delta < 0) devolver(d, para);
      return;
    }
    const etapa = colunaId as Etapa;
    if (etapa === d.etapa) return;
    if (etapa === "intervencao") {
      const prox = escalonamentoPendente(d) ?? proximoGatilho(d)?.id;
      if (prox) setPendente({ tipo: "escalonar", d, para: prox });
      else moverSimples(d, etapa);
    } else if (etapa === "validacao") setPendente({ tipo: "solucao", d });
    else if (etapa === "encerrada") setPendente({ tipo: "encerrar", d });
    else moverSimples(d, etapa);
  };

  const detalhe = demandas.find((d) => d.protocolo === aberto) ?? null;
  const resumo = {
    abertas: demandas.filter(aberta).length,
    vencidas: demandas.filter((d) => vencida(d)).length,
    pendentes: demandas.filter((d) => escalonamentoPendente(d)).length,
  };

  if (!montado) return <div className="h-[600px] animate-pulse rounded-lg bg-muted" aria-label="Carregando quadro" />;

  return (
    <div className="space-y-4">
      {/* Barra de filtros (no estilo do Plane: busca + filtros + exibição) */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-9 w-64 items-center gap-2 rounded-md border border-input bg-card px-2.5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Protocolo, assunto, responsável…"
            className="w-full bg-transparent text-body outline-none placeholder:text-subtle-foreground"
          />
        </label>
        <Filtro rotulo="Origem" valor={origem} onChange={setOrigem} opcoes={opcoes("origem")} />
        <Filtro rotulo="Município" valor={municipio} onChange={setMunicipio} opcoes={opcoes("municipio")} />
        <Filtro rotulo="Criticidade" valor={criticidade} onChange={setCriticidade} opcoes={["Baixa", "Média", "Alta", "Emergencial"]} />
        <Filtro rotulo="Nível" valor={nivel ?? ""} onChange={(v) => setNivel((v || null) as Nivel | null)} opcoes={ORDEM_NIVEL} rotuloOpcao={(n) => `${n} ${NOME_NIVEL[n as Nivel]}`} />
        <Chip ativo={soVencidas} onClick={() => setSoVencidas(!soVencidas)} Icone={AlertOctagon} tom="destructive">
          Vencidas · {resumo.vencidas}
        </Chip>
        <Chip ativo={soPendentes} onClick={() => setSoPendentes(!soPendentes)} Icone={AlertTriangle} tom="warning">
          Escalonamento pendente · {resumo.pendentes}
        </Chip>
        {filtrosAtivos > 0 && (
          <Button variant="ghost" size="sm" onClick={limpar}>
            <X /> Limpar filtros ({filtrosAtivos})
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPainel(!painel)} aria-pressed={painel}>
            <Layers /> {painel ? "Ocultar hierarquia" : "Painel de hierarquia"}
          </Button>
          <div role="tablist" aria-label="Agrupar por" className="inline-flex rounded-md border border-input bg-card p-0.5 text-caption">
            {(
              [
                ["etapa", "Por etapa", Columns3],
                ["nivel", "Por nível", Layers],
              ] as const
            ).map(([id, rotulo, Icone]) => (
              <button
                key={id}
                role="tab"
                aria-selected={agrupar === id}
                onClick={() => setAgrupar(id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 font-medium transition-colors",
                  agrupar === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icone className="size-3.5" />
                {rotulo}
              </button>
            ))}
          </div>
        </div>
      </div>

      {painel && <PainelHierarquia demandas={demandas} nivelAtivo={nivel} onNivel={setNivel} />}

      {/* Quadro */}
      <div className="min-w-0">
          {agrupar === "nivel" && (
            <p className="mb-2 text-caption text-muted-foreground">
              Somente demandas abertas. Arraste para um nível acima para escalonar (exige justificativa) ou abaixo para devolver.
            </p>
          )}
          <div className="flex gap-3 overflow-x-auto pb-3">
            {colunas.map((c) => (
              <section
                key={c.id}
                aria-label={c.titulo}
                onDragOver={(e) => {
                  e.preventDefault();
                  setAlvo(c.id);
                }}
                onDragLeave={() => setAlvo((a) => (a === c.id ? null : a))}
                onDrop={() => soltar(c.id)}
                className={cn(
                  "flex min-w-[248px] flex-1 basis-0 flex-col rounded-lg bg-muted/70 transition-colors",
                  alvo === c.id && arrastando && "bg-navy-50 ring-2 ring-navy-300",
                )}
              >
                <header className="flex items-start gap-2 px-3 pt-3 pb-2" title={c.descricao}>
                  <c.Icone className="mt-0.5 size-4 shrink-0 text-navy-700" />
                  <div className="min-w-0 flex-1">
                    <h2 className="flex items-center gap-2 text-body font-semibold text-foreground">
                      <span className="truncate">{c.titulo}</span>
                      <span className="rounded-full bg-card px-1.5 text-[11px] font-medium text-muted-foreground tabular">{c.itens.length}</span>
                    </h2>
                    <p className="truncate text-[11px] text-muted-foreground">{c.descricao}</p>
                  </div>
                  {c.id === "nova" && (
                    <Link href="/nova-demanda" className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-card hover:text-foreground" aria-label="Cadastrar nova demanda">
                      <PlusCircle className="size-4" />
                    </Link>
                  )}
                </header>
                <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
                  {c.itens.map((d) => (
                    <CartaoDemanda
                      key={d.protocolo}
                      d={d}
                      arrastando={arrastando === d.protocolo}
                      onDragStart={() => setArrastando(d.protocolo)}
                      onDragEnd={() => {
                        setArrastando(null);
                        setAlvo(null);
                      }}
                      onAbrir={() => setAberto(d.protocolo)}
                    />
                  ))}
                  {c.itens.length === 0 && (
                    <div className="grid flex-1 place-items-center rounded-md border border-dashed border-input py-6 text-caption text-subtle-foreground">Sem demandas</div>
                  )}
                </div>
              </section>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
            <span>
              {filtradas.length} de {demandas.length} demandas · {resumo.abertas} abertas · Regional Sul · dados de exemplo salvos neste navegador
            </span>
            <button onClick={restaurarExemplo} className="inline-flex items-center gap-1 hover:text-foreground">
              <RotateCcw className="size-3" /> Restaurar exemplo
            </button>
          </div>
      </div>

      {detalhe && <Detalhe d={detalhe} onFechar={() => setAberto(null)} onAcao={setPendente} />}
      {pendente && <DialogoAcao p={pendente} onFechar={() => setPendente(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Peças
// ---------------------------------------------------------------------------
function Filtro({
  rotulo,
  valor,
  onChange,
  opcoes,
  rotuloOpcao = (o) => o,
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  opcoes: string[];
  rotuloOpcao?: (o: string) => string;
}) {
  return (
    <select
      aria-label={rotulo}
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 rounded-md border bg-card px-2.5 text-body outline-none focus:border-ring",
        valor ? "border-navy-300 bg-navy-50 font-medium text-navy-900" : "border-input text-muted-foreground",
      )}
    >
      <option value="">{rotulo}: todos</option>
      {opcoes.map((o) => (
        <option key={o} value={o}>
          {rotuloOpcao(o)}
        </option>
      ))}
    </select>
  );
}

function Chip({
  ativo,
  onClick,
  Icone,
  tom,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  Icone: typeof Inbox;
  tom: "warning" | "destructive";
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={ativo}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body transition-colors",
        ativo
          ? tom === "warning"
            ? "border-warning-border bg-warning-bg font-medium text-warning"
            : "border-destructive-border bg-destructive-bg font-medium text-destructive"
          : "border-input bg-card text-muted-foreground hover:bg-muted",
      )}
    >
      <Icone className="size-3.5" />
      {children}
    </button>
  );
}

function CartaoDemanda({
  d,
  arrastando,
  onDragStart,
  onDragEnd,
  onAbrir,
}: {
  d: DemandaKanban;
  arrastando: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onAbrir: () => void;
}) {
  const pct = consumo(d);
  const pend = escalonamentoPendente(d);
  const venc = vencida(d);
  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", d.protocolo);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onAbrir}
      onKeyDown={(e) => e.key === "Enter" && onAbrir()}
      tabIndex={0}
      className={cn(
        "cursor-grab rounded-md border bg-card p-3 shadow-card transition-[box-shadow,opacity] outline-none hover:border-navy-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/40 active:cursor-grabbing",
        arrastando && "opacity-40",
        venc && "border-l-[3px] border-l-destructive",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="font-medium text-navy-800 tabular">{d.protocolo}</span>
        <span className="rounded border bg-muted px-1 font-semibold text-foreground" title={`${d.nivel} – ${NOME_NIVEL[d.nivel]}`}>
          {d.nivel}
        </span>
      </div>
      <p className="mt-1 line-clamp-2 text-body font-medium text-foreground">{d.assunto}</p>
      <p className="mt-1 flex items-center gap-1 text-caption text-muted-foreground">
        <MapPin className="size-3" />
        <span className="truncate">
          {d.municipio} · {d.origem}
        </span>
      </p>

      <div className="mt-2.5 flex items-center gap-2">
        <Progress value={pct} tone={tomPrazo(pct, d)} className="flex-1" marker={aberta(d) ? proximoGatilho(d)?.gatilho : undefined} />
        <span className="w-9 text-right text-[11px] font-medium tabular">{Math.min(pct, 999)}%</span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge variant={TOM_CRITICIDADE[d.criticidade]}>{d.criticidade}</Badge>
        {venc && (
          <Badge variant="destructive">
            <AlertOctagon /> Vencida
          </Badge>
        )}
        {pend && !venc && (
          <Badge variant="warning" title={`A régua pede ${pend} – ${NOME_NIVEL[pend]}`}>
            <AlertTriangle /> Escalonar p/ {pend}
          </Badge>
        )}
        {d.resolvidaEm && (
          <Badge variant="success">
            <CheckCircle2 /> Resolvida no {d.resolvidaEm}
          </Badge>
        )}
        <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground" title={`Prazo ${br(d.prazo)}`}>
          <Clock3 className="size-3" />
          {br(d.prazo).slice(0, 5)}
        </span>
        <span
          className="grid size-6 place-items-center rounded-full bg-navy-100 text-[10px] font-semibold text-navy-900"
          title={`Responsável original: ${d.responsavelOriginal}${d.responsavelAtual !== d.responsavelOriginal ? ` · atual: ${d.responsavelAtual}` : ""}`}
        >
          {iniciais(d.responsavelOriginal)}
        </span>
      </div>
    </article>
  );
}

function Detalhe({ d, onFechar, onAcao }: { d: DemandaKanban; onFechar: () => void; onAcao: (p: Pendente) => void }) {
  const pct = consumo(d);
  const prox = proximoGatilho(d);
  const pend = escalonamentoPendente(d);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-foreground/20" onClick={onFechar}>
      <aside
        role="dialog"
        aria-label={`Demanda ${d.protocolo}`}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <p className="text-caption font-medium text-navy-800 tabular">{d.protocolo}</p>
            <h2 className="mt-0.5 text-[17px] font-semibold text-foreground">{d.assunto}</h2>
            <p className="mt-1 text-caption text-muted-foreground">
              {d.origem} · {d.municipio} · recebida em {br(d.recebimento)}
            </p>
          </div>
          <button onClick={onFechar} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-body">
          <Campo t="Etapa">{ETAPAS.find((e) => e.id === d.etapa)!.titulo}</Campo>
          <Campo t="Nível atual">
            {d.nivel} – {NOME_NIVEL[d.nivel]}
          </Campo>
          <Campo t="Responsável original">{d.responsavelOriginal}</Campo>
          <Campo t="Responsável atual">{d.responsavelAtual}</Campo>
          <Campo t="Área executora">{d.areaExecutora}</Campo>
          <Campo t="Criticidade">{d.criticidade}</Campo>
          <div className="col-span-2">
            <dt className="text-caption text-muted-foreground">Prazo consumido · vence {br(d.prazo)}</dt>
            <dd className="mt-1.5 flex items-center gap-2">
              <Progress value={pct} tone={tomPrazo(pct, d)} marker={aberta(d) ? prox?.gatilho : undefined} />
              <span className="w-10 text-right font-semibold tabular">{pct}%</span>
            </dd>
            {aberta(d) && (
              <p className="mt-1.5 text-caption text-muted-foreground">
                {pend ? (
                  <span className="font-medium text-warning">
                    A régua já pede {pend} – {NOME_NIVEL[pend]}.
                  </span>
                ) : prox ? (
                  <>
                    Próximo gatilho: {prox.id} – {prox.titulo}, aos {prox.gatilho}% do prazo.
                  </>
                ) : (
                  "Último nível da hierarquia."
                )}
              </p>
            )}
          </div>
        </dl>

        {aberta(d) && (
          <div className="flex flex-wrap gap-2 border-y bg-muted/40 px-5 py-3">
            {prox && (
              <Button size="sm" onClick={() => onAcao({ tipo: "escalonar", d, para: pend ?? prox.id })}>
                <ArrowUpRight /> Escalonar para {pend ?? prox.id}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => onAcao({ tipo: "solucao", d })}>
              <ShieldCheck /> Registrar solução
            </Button>
          </div>
        )}
        {d.etapa === "validacao" && (
          <div className="border-y bg-muted/40 px-5 py-3">
            <Button size="sm" onClick={() => onAcao({ tipo: "encerrar", d })}>
              <CheckCircle2 /> Encerrar demanda
            </Button>
          </div>
        )}

        <div className="px-5 py-4">
          <h3 className="mb-3 text-body font-semibold">Histórico</h3>
          <ol className="relative space-y-3 border-l border-border pl-4">
            {[...d.historico].reverse().map((h, i) => (
              <li key={i} className="relative">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-card bg-navy-700" />
                <p className="text-body text-foreground">{h.texto}</p>
                <p className="text-caption text-muted-foreground">
                  {br(h.data)} · {h.autor}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-caption text-muted-foreground">
            O escalonamento não transfere a responsabilidade: {d.responsavelOriginal} acompanha a demanda até o encerramento.
          </p>
        </div>
      </aside>
    </div>
  );
}

function Campo({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-muted-foreground">{t}</dt>
      <dd className="mt-0.5 font-medium text-foreground">{children}</dd>
    </div>
  );
}

const campoCls = "w-full rounded-md border border-input bg-card px-3 py-2 text-body outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/25";

function DialogoAcao({ p, onFechar }: { p: Pendente; onFechar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const [acoes, setAcoes] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [solucao, setSolucao] = useState("");
  const [evidencia, setEvidencia] = useState(false);
  const [retorno, setRetorno] = useState(false);
  const { d } = p;

  const titulo = p.tipo === "escalonar" ? `Escalonar para ${p.para} – ${NOME_NIVEL[p.para]}` : p.tipo === "solucao" ? "Registrar solução" : "Encerrar demanda";
  const valido =
    p.tipo === "escalonar" ? motivo && intervencao.trim() : p.tipo === "solucao" ? solucao.trim() : evidencia && retorno && (d.resolvidaEm || solucao.trim());

  const confirmar = () => {
    if (!valido) return;
    if (p.tipo === "escalonar") {
      registrar(d, `Escalonamento ${p.para} – ${NOME_NIVEL[p.para]}: ${motivo}. Intervenção: ${intervencao.trim()}${acoes.trim() ? `. Ações anteriores: ${acoes.trim()}` : ""}`, {
        nivel: p.para,
        etapa: "intervencao",
        responsavelAtual: RESPONSAVEL_NIVEL[p.para],
        proximaAcao: intervencao.trim(),
      });
    } else if (p.tipo === "solucao") {
      registrar(d, `Solução registrada no ${d.nivel}: ${solucao.trim()}`, { etapa: "validacao", resolvidaEm: d.nivel, solucaoData: hojeISO() });
    } else {
      registrar(d, `Encerrada com evidência e retorno ao cliente${solucao.trim() ? `: ${solucao.trim()}` : ""}`, {
        etapa: "encerrada",
        resolvidaEm: d.resolvidaEm ?? d.nivel,
        solucaoData: d.solucaoData ?? hojeISO(),
      });
    }
    onFechar();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/30 p-4" onClick={onFechar}>
      <form
        role="dialog"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          confirmar();
        }}
        className="w-full max-w-lg rounded-lg bg-card shadow-xl"
      >
        <div className="border-b px-5 py-4">
          <h2 className="text-[17px] font-semibold">{titulo}</h2>
          <p className="mt-0.5 text-caption text-muted-foreground">
            {d.protocolo} · {d.assunto} · prazo consumido {consumo(d)}%
          </p>
        </div>
        <div className="space-y-4 px-5 py-4">
          {p.tipo === "escalonar" && (
            <>
              <p className="rounded-md bg-info-bg px-3 py-2 text-caption text-info">
                Todo escalonamento precisa de motivo e da decisão esperada do próximo nível. A responsabilidade continua com {d.responsavelOriginal}.
              </p>
              <label className="block space-y-1">
                <span className="text-caption font-medium">Motivo da não resolução *</span>
                <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campoCls} required>
                  <option value="">Selecione…</option>
                  {MOTIVOS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-caption font-medium">Ações já realizadas e evidências</span>
                <textarea value={acoes} onChange={(e) => setAcoes(e.target.value)} rows={2} className={campoCls} />
              </label>
              <label className="block space-y-1">
                <span className="text-caption font-medium">Decisão ou intervenção necessária do {p.para} *</span>
                <textarea value={intervencao} onChange={(e) => setIntervencao(e.target.value)} rows={2} className={campoCls} required />
              </label>
            </>
          )}
          {(p.tipo === "solucao" || (p.tipo === "encerrar" && !d.resolvidaEm)) && (
            <label className="block space-y-1">
              <span className="text-caption font-medium">Solução efetiva {p.tipo === "solucao" ? `(resolvida no ${d.nivel})` : ""} *</span>
              <textarea value={solucao} onChange={(e) => setSolucao(e.target.value)} rows={3} className={campoCls} required />
            </label>
          )}
          {p.tipo === "encerrar" && (
            <div className="space-y-2">
              <p className="text-caption text-muted-foreground">Nenhum encerramento sem evidência e retorno ao cliente.</p>
              <label className="flex items-center gap-2 text-body">
                <input type="checkbox" checked={evidencia} onChange={(e) => setEvidencia(e.target.checked)} className="size-4 accent-[var(--brand-navy-900)]" />
                Evidência de execução anexada e validada
              </label>
              <label className="flex items-center gap-2 text-body">
                <input type="checkbox" checked={retorno} onChange={(e) => setRetorno(e.target.checked)} className="size-4 accent-[var(--brand-navy-900)]" />
                Retorno ao cliente realizado
              </label>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-5 py-3">
          <Button type="button" variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!valido}>
            Confirmar
          </Button>
        </div>
      </form>
    </div>
  );
}
