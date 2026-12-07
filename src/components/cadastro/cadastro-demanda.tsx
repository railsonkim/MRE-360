"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  MapPin,
  Paperclip,
  Save,
  Siren,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  calcularRisco,
  COR_NIVEL,
  CRITICIDADES,
  DEMANDAS_ABERTAS_EXEMPLO,
  MUNICIPIO_POR_CHAVE,
  MUNICIPIOS,
  ORIGENS_CADASTRO,
  type Criticidade,
  type Nivel,
  type Origem,
} from "@/lib/radar";
import {
  adicionarDemanda,
  proximoProtocolo,
  removerDemanda,
  useDemandas,
  type DemandaCadastrada,
} from "@/lib/store-demandas";
import { cn } from "@/lib/utils";

const MapaCalor = dynamic(() => import("./mapa-calor"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted-foreground">Carregando mapa…</div>,
});

const CATEGORIAS = [
  "Qualidade do fornecimento",
  "Interrupções recorrentes",
  "Reforço / extensão de rede",
  "Ligação nova",
  "Faturamento",
  "Iluminação pública",
  "Ressarcimento de danos",
  "Segurança / risco",
  "Imagem / repercussão",
  "Outros",
];
const AREAS = ["Operação e Manutenção", "Comercial", "Obras / Expansão", "Atendimento", "Jurídico", "Comunicação"];

const hoje = () => new Date().toISOString().slice(0, 10);
const emDias = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const br = (iso: string) => iso.split("-").reverse().join("/");

const inputCls =
  "w-full rounded-lg border bg-card px-3 py-2 text-sm outline-none transition focus:border-eq-blue-600 focus:ring-2 focus:ring-ring/30";

function Campo({ rotulo, obrigatorio, children, className }: { rotulo: string; obrigatorio?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="text-xs font-semibold text-eq-navy-900">
        {rotulo} {obrigatorio && <span className="text-destructive">*</span>}
      </span>
      {children}
    </label>
  );
}

type Form = {
  origem: Origem | "";
  solicitante: string;
  municipio: string;
  assunto: string;
  categoria: string;
  descricao: string;
  criticidade: Criticidade;
  emergencial: boolean;
  recebimento: string;
  prazo: string;
  responsavel: string;
  areaExecutora: string;
  anexos: string[];
};

const formInicial = (): Form => ({
  origem: "",
  solicitante: "",
  municipio: "",
  assunto: "",
  categoria: CATEGORIAS[0],
  descricao: "",
  criticidade: "Média",
  emergencial: false,
  recebimento: hoje(),
  prazo: emDias(10),
  responsavel: "",
  areaExecutora: AREAS[0],
  anexos: [],
});

export function CadastroDemanda() {
  const cadastradas = useDemandas();
  const [form, setForm] = useState<Form>(formInicial);
  const [erros, setErros] = useState<string[]>([]);
  const [salvo, setSalvo] = useState<DemandaCadastrada | null>(null);
  const [incluirWeb, setIncluirWeb] = useState(true);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const riscos = useMemo(() => {
    const todas = [
      ...DEMANDAS_ABERTAS_EXEMPLO,
      ...cadastradas.map((d) => ({ municipio: d.municipio, origem: d.origem, criticidade: d.criticidade })),
    ];
    return calcularRisco(todas, incluirWeb);
  }, [cadastradas, incluirWeb]);

  const municipioSel = form.municipio ? MUNICIPIO_POR_CHAVE.get(form.municipio) : undefined;
  const riscoSel = riscos.find((r) => r.municipio.chave === form.municipio);
  const contagem = (n: Nivel) => riscos.filter((r) => r.nivel === n).length;
  const semEvidencia = MUNICIPIOS.length - riscos.length;

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const faltando: string[] = [];
    if (!form.origem) faltando.push("Origem");
    if (!form.municipio) faltando.push("Município");
    if (!form.assunto.trim()) faltando.push("Assunto");
    if (!form.responsavel.trim()) faltando.push("Responsável original");
    if (form.prazo < form.recebimento) faltando.push("Prazo final (anterior ao recebimento)");
    setErros(faltando);
    if (faltando.length) return;

    const m = MUNICIPIO_POR_CHAVE.get(form.municipio)!;
    const nova: DemandaCadastrada = {
      ...form,
      origem: form.origem as Origem,
      protocolo: proximoProtocolo(),
      criadoEm: new Date().toISOString(),
      municipioNome: m.nome,
      regional: m.regional,
    };
    adicionarDemanda(nova);
    setSalvo(nova);
    setForm(formInicial());
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-eq-navy-900">Nova Demanda</h2>
          <p className="text-sm text-muted-foreground">
            Cadastro padronizado com geração de protocolo e leitura do mapa de calor do município.
          </p>
        </div>
      </div>

      {salvo && (
        <Alert className="border-green-200 bg-eq-green-100 text-green-900">
          <CheckCircle2 />
          <AlertTitle>Demanda {salvo.protocolo} cadastrada</AlertTitle>
          <AlertDescription className="text-green-900/80">
            {salvo.municipioNome} · {salvo.origem} · prazo {br(salvo.prazo)}. Responsável: {salvo.responsavel} (N1). O mapa de
            calor já considera esta demanda.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* Formulário */}
        <form onSubmit={salvar} className="space-y-4 rounded-xl border bg-card p-5 shadow-sm" noValidate>
          <h3 className="font-semibold text-eq-navy-900">Dados da demanda</h3>

          {erros.length > 0 && (
            <Alert variant="destructive" className="border-red-200 bg-red-50">
              <AlertTriangle />
              <AlertTitle>Preencha os campos obrigatórios</AlertTitle>
              <AlertDescription>{erros.join(", ")}.</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Origem" obrigatorio>
              <select className={inputCls} value={form.origem} onChange={(e) => set("origem", e.target.value as Origem)}>
                <option value="">Selecione…</option>
                {ORIGENS_CADASTRO.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Órgão / solicitante">
              <input
                className={inputCls}
                value={form.solicitante}
                onChange={(e) => set("solicitante", e.target.value)}
                placeholder="Ex.: Prefeitura de Marabá, 2ª Promotoria"
              />
            </Campo>
            <Campo rotulo="Município" obrigatorio>
              <select className={inputCls} value={form.municipio} onChange={(e) => set("municipio", e.target.value)}>
                <option value="">Selecione ou clique no mapa…</option>
                {MUNICIPIOS.map((m) => (
                  <option key={m.chave} value={m.chave}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Regional">
              <input className={cn(inputCls, "bg-muted")} value={municipioSel?.regional ?? ""} readOnly placeholder="Automática" />
            </Campo>
            <Campo rotulo="Assunto" obrigatorio className="sm:col-span-2">
              <input
                className={inputCls}
                value={form.assunto}
                onChange={(e) => set("assunto", e.target.value)}
                placeholder="Ex.: Solicitação de melhoria da rede elétrica"
              />
            </Campo>
            <Campo rotulo="Categoria">
              <select className={inputCls} value={form.categoria} onChange={(e) => set("categoria", e.target.value)}>
                {CATEGORIAS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Área executora">
              <select className={inputCls} value={form.areaExecutora} onChange={(e) => set("areaExecutora", e.target.value)}>
                {AREAS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Descrição" className="sm:col-span-2">
              <textarea
                className={cn(inputCls, "min-h-24")}
                value={form.descricao}
                onChange={(e) => set("descricao", e.target.value)}
                placeholder="Contexto, localidade, histórico e o que o solicitante espera."
              />
            </Campo>
          </div>

          <div>
            <span className="text-xs font-semibold text-eq-navy-900">Criticidade</span>
            <div className="mt-1 grid grid-cols-4 gap-2">
              {CRITICIDADES.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => set("criticidade", c)}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-sm font-medium transition",
                    form.criticidade === c ? "border-eq-navy-900 bg-eq-navy-900 text-white" : "hover:bg-muted",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Recebimento" obrigatorio>
              <input type="date" className={inputCls} value={form.recebimento} onChange={(e) => set("recebimento", e.target.value)} />
            </Campo>
            <Campo rotulo="Prazo final" obrigatorio>
              <input type="date" className={inputCls} value={form.prazo} onChange={(e) => set("prazo", e.target.value)} />
            </Campo>
            <Campo rotulo="Responsável original (N1)" obrigatorio>
              <input
                className={inputCls}
                value={form.responsavel}
                onChange={(e) => set("responsavel", e.target.value)}
                placeholder="Analista"
              />
            </Campo>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--destructive)]"
              checked={form.emergencial}
              onChange={(e) => set("emergencial", e.target.checked)}
            />
            Demanda emergencial (risco à segurança, crise de imagem ou situação institucional grave)
          </label>

          {form.emergencial && (
            <Alert variant="destructive" className="border-red-200 bg-red-50">
              <Siren />
              <AlertTitle>Acionamento simultâneo dos níveis</AlertTitle>
              <AlertDescription>
                Demandas emergenciais não aguardam a régua convencional: os níveis necessários são acionados ao salvar.
              </AlertDescription>
            </Alert>
          )}

          <Campo rotulo="Documentos e evidências">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground hover:bg-muted">
              <Paperclip className="size-4" />
              {form.anexos.length ? form.anexos.join(", ") : "Anexar ofício, fotos, protocolos…"}
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => set("anexos", Array.from(e.target.files ?? []).map((f) => f.name))}
              />
            </label>
          </Campo>

          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <p className="text-xs text-muted-foreground">
              Protocolo gerado ao salvar. O responsável original acompanha a demanda até o encerramento.
            </p>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-eq-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-eq-navy-800"
            >
              <Save className="size-4" /> Cadastrar demanda
            </button>
          </div>
        </form>

        {/* Mapa de calor */}
        <section className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-eq-navy-900">
              <Flame className="size-5 text-[#ef7d22]" /> Mapa de calor por município (Pará)
            </h3>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                className="size-4 accent-[var(--eq-navy-900)]"
                checked={incluirWeb}
                onChange={(e) => setIncluirWeb(e.target.checked)}
              />
              Incluir sinais da web (Radar)
            </label>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {(["Crítico", "Atenção", "Baixo Risco"] as Nivel[]).map((n) => (
              <div key={n} className="rounded-lg py-2 text-white" style={{ backgroundColor: COR_NIVEL[n] }}>
                <div className="text-xl font-bold">{contagem(n)}</div>
                <div className="text-[11px] font-medium">{n}</div>
              </div>
            ))}
            <div className="rounded-lg bg-muted py-2 text-muted-foreground">
              <div className="text-xl font-bold">{semEvidencia}</div>
              <div className="text-[11px] font-medium">Sem Evidências</div>
            </div>
          </div>

          {municipioSel && (
            <Alert
              className={cn(
                riscoSel?.nivel === "Crítico" && "border-red-200 bg-red-50 text-red-800",
                riscoSel?.nivel === "Atenção" && "border-amber-200 bg-amber-50 text-amber-900",
                (!riscoSel || riscoSel.nivel === "Baixo Risco") && "border-eq-blue-100 bg-eq-blue-100/50",
              )}
            >
              <MapPin />
              <AlertTitle>
                {municipioSel.nome} · {riscoSel?.nivel ?? "Sem Evidências"}
                {riscoSel ? ` (índice ${riscoSel.indice})` : ""}
              </AlertTitle>
              <AlertDescription className="text-current/80">
                {riscoSel
                  ? `${riscoSel.demandas} demanda(s) em aberto e ${riscoSel.sinaisWeb} sinal(is) na web no período.${
                      riscoSel.temMP ? " Há demanda do Ministério Público." : ""
                    } ${riscoSel.nivel === "Crítico" || riscoSel.nivel === "Atenção" ? "Verifique reincidência antes de definir o responsável." : ""}`
                  : "Nenhum sinal no período para este município."}
              </AlertDescription>
            </Alert>
          )}

          <div className="relative z-0 h-[420px] overflow-hidden rounded-lg border">
            <MapaCalor
              riscos={riscos}
              selecionado={municipioSel}
              onSelecionar={(m) => set("municipio", m.chave)}
            />
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {(Object.keys(COR_NIVEL) as Nivel[]).map((n) => (
              <span key={n} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: COR_NIVEL[n] }} /> {n}
              </span>
            ))}
            <span className="ml-auto">Clique em um município para selecioná-lo no cadastro.</span>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-semibold text-eq-navy-900">Top 8 municípios por índice</h4>
            <ol className="grid gap-1.5 sm:grid-cols-2">
              {riscos.slice(0, 8).map((r, i) => (
                <li key={r.municipio.chave}>
                  <button
                    type="button"
                    onClick={() => set("municipio", r.municipio.chave)}
                    className="flex w-full items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <span className="w-4 text-xs text-muted-foreground">{i + 1}</span>
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: COR_NIVEL[r.nivel] }} />
                    <span className="flex-1 truncate font-medium">{r.municipio.nome}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{r.indice}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      {/* Cadastradas */}
      <section className="rounded-xl border bg-card p-4 shadow-sm">
        <h3 className="mb-3 font-semibold text-eq-navy-900">Demandas cadastradas neste navegador</h3>
        {cadastradas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma demanda cadastrada ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b bg-muted/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                  {["Protocolo", "Origem", "Município", "Assunto", "Criticidade", "Prazo", "Responsável", ""].map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cadastradas.map((d) => (
                  <tr key={d.protocolo} className="border-b last:border-0">
                    <td className="px-3 py-2 font-semibold text-eq-navy-800">{d.protocolo}</td>
                    <td className="px-3 py-2">{d.origem}</td>
                    <td className="px-3 py-2">{d.municipioNome}</td>
                    <td className="px-3 py-2">{d.assunto}</td>
                    <td className="px-3 py-2">
                      {d.criticidade}
                      {d.emergencial && " · emergencial"}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{br(d.prazo)}</td>
                    <td className="px-3 py-2">{d.responsavel}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removerDemanda(d.protocolo)}
                        className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-destructive"
                        aria-label={`Remover ${d.protocolo}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Protótipo: os cadastros ficam salvos no navegador (localStorage). Mapa: demandas em aberto ilustrativas + sinais
          elegíveis do coletor de notícias do Radar, com o índice de risco do Radar Equatorial.
        </p>
      </section>
    </div>
  );
}
