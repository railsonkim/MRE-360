"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Database,
  MapPin,
  MinusCircle,
  Siren,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import {
  calcularRisco,
  COR_NIVEL,
  CRITICIDADES,
  DEMANDAS_ABERTAS_EXEMPLO,
  FONTES,
  MUNICIPIO_POR_CHAVE,
  MUNICIPIOS,
  ORIGENS_CADASTRO,
  SNOWFLAKE,
  type Criticidade,
  type Fonte,
  type Nivel,
  type Origem,
} from "@/lib/radar";
import { adicionarDemanda, proximoProtocolo, removerDemanda, useDemandas, type DemandaCadastrada, type Evidencia } from "@/lib/store-demandas";
import { CampoEvidencias, ICONE_EVIDENCIA } from "./evidencias";
import { cn } from "@/lib/utils";

const MapaCalor = dynamic(() => import("./mapa-calor"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-caption text-muted-foreground">Carregando mapa…</div>,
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

const NIVEL_UI: Record<Nivel, { Icone: typeof AlertOctagon; variant: "destructive" | "warning" | "success" | "neutral" }> = {
  Crítico: { Icone: AlertOctagon, variant: "destructive" },
  Atenção: { Icone: AlertTriangle, variant: "warning" },
  "Baixo Risco": { Icone: CheckCircle2, variant: "success" },
  "Sem Evidências": { Icone: MinusCircle, variant: "neutral" },
};

const hoje = () => new Date().toISOString().slice(0, 10);
const emDias = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const br = (iso: string) => iso.split("-").reverse().join("/");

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
  evidencias: Evidencia[];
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
  evidencias: [],
});

type Erros = Partial<Record<keyof Form, string>>;

function Campo({
  rotulo,
  obrigatorio,
  erro,
  ajuda,
  className,
  children,
}: {
  rotulo: string;
  obrigatorio?: boolean;
  erro?: string;
  ajuda?: string;
  className?: string;
  children: (id: string, invalido: boolean) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {rotulo}
        {obrigatorio && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children(id, !!erro)}
      {erro ? (
        <p className="text-caption text-destructive">{erro}</p>
      ) : (
        ajuda && <p className="text-caption text-muted-foreground">{ajuda}</p>
      )}
    </div>
  );
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-8 gap-y-4 border-b px-5 py-5 last:border-b-0 lg:grid-cols-[13rem_1fr]">
      <legend className="contents">
        <span className="block">
          <span className="block text-body font-semibold text-foreground">{titulo}</span>
          <span className="mt-0.5 block text-caption text-muted-foreground">{descricao}</span>
        </span>
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function CadastroDemanda() {
  const cadastradas = useDemandas();
  const [form, setForm] = useState<Form>(formInicial);
  const [erros, setErros] = useState<Erros>({});
  const [salvo, setSalvo] = useState<DemandaCadastrada | null>(null);
  const [fontes, setFontes] = useState<Set<Fonte>>(() => new Set(Object.keys(FONTES) as Fonte[]));

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };
  const alternarFonte = (f: Fonte) =>
    setFontes((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });

  const riscos = useMemo(() => {
    const todas = [
      ...DEMANDAS_ABERTAS_EXEMPLO,
      ...cadastradas.map((d) => ({ municipio: d.municipio, origem: d.origem, criticidade: d.criticidade })),
    ];
    return calcularRisco(todas, fontes);
  }, [cadastradas, fontes]);

  const municipioSel = form.municipio ? MUNICIPIO_POR_CHAVE.get(form.municipio) : undefined;
  const riscoSel = riscos.find((r) => r.municipio.chave === form.municipio);
  const contagem = (n: Nivel) => (n === "Sem Evidências" ? MUNICIPIOS.length - riscos.length : riscos.filter((r) => r.nivel === n).length);
  const temSnowflake = Object.keys(SNOWFLAKE.municipios).length > 0;

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const er: Erros = {};
    if (!form.origem) er.origem = "Selecione a origem.";
    if (!form.municipio) er.municipio = "Selecione o município ou clique no mapa.";
    if (!form.assunto.trim()) er.assunto = "Informe o assunto.";
    if (!form.responsavel.trim()) er.responsavel = "Informe o analista responsável.";
    if (form.prazo < form.recebimento) er.prazo = "O prazo não pode ser anterior ao recebimento.";
    setErros(er);
    if (Object.keys(er).length) return;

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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const nErros = Object.values(erros).filter(Boolean).length;

  return (
    <>
      <CabecalhoPagina
        titulo="Nova demanda"
        descricao="Registro padronizado com geração de protocolo. O mapa de calor mostra o histórico de sinais do município."
      />

      {salvo && (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertTitle>Demanda {salvo.protocolo} cadastrada</AlertTitle>
          <AlertDescription>
            {salvo.municipioNome} · {salvo.origem} · vencimento {br(salvo.prazo)} · responsável {salvo.responsavel} (N1).
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-12">
        {/* Formulário */}
        <Card className="xl:col-span-7">
          <form onSubmit={salvar} noValidate>
            <CardHeader className="border-b pb-4">
              <div>
                <CardTitle>Dados da demanda</CardTitle>
                <CardDescription>Campos com * são obrigatórios.</CardDescription>
              </div>
              <Badge variant="outline" className="tabular">Protocolo gerado ao salvar</Badge>
            </CardHeader>

            {nErros > 0 && (
              <div className="px-5 pt-5">
                <Alert variant="destructive">
                  <AlertOctagon />
                  <AlertTitle>Revise {nErros === 1 ? "1 campo" : `${nErros} campos`}</AlertTitle>
                  <AlertDescription>Os campos com problema estão destacados abaixo.</AlertDescription>
                </Alert>
              </div>
            )}

            <Secao titulo="Origem" descricao="Quem acionou a Equatorial e por qual canal.">
              <Campo rotulo="Origem" obrigatorio erro={erros.origem}>
                {(id, inv) => (
                  <Select id={id} aria-invalid={inv} value={form.origem} onChange={(e) => set("origem", e.target.value as Origem)}>
                    <option value="">Selecione</option>
                    {ORIGENS_CADASTRO.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </Select>
                )}
              </Campo>
              <Campo rotulo="Órgão ou solicitante" ajuda="Ex.: Prefeitura de Marabá, 2ª Promotoria de Justiça">
                {(id) => <Input id={id} value={form.solicitante} onChange={(e) => set("solicitante", e.target.value)} />}
              </Campo>
            </Secao>

            <Secao titulo="Localização" descricao="Município atendido. A regional é preenchida automaticamente.">
              <Campo rotulo="Município" obrigatorio erro={erros.municipio}>
                {(id, inv) => (
                  <Select id={id} aria-invalid={inv} value={form.municipio} onChange={(e) => set("municipio", e.target.value)}>
                    <option value="">Selecione ou clique no mapa</option>
                    {MUNICIPIOS.map((m) => (
                      <option key={m.chave} value={m.chave}>
                        {m.nome}
                      </option>
                    ))}
                  </Select>
                )}
              </Campo>
              <Campo rotulo="Regional">
                {(id) => <Input id={id} readOnly value={municipioSel ? municipioSel.regional.charAt(0) + municipioSel.regional.slice(1).toLowerCase() : ""} placeholder="—" />}
              </Campo>
            </Secao>

            <Secao titulo="Classificação" descricao="O que foi solicitado e quem executa.">
              <Campo rotulo="Assunto" obrigatorio erro={erros.assunto} className="sm:col-span-2">
                {(id, inv) => (
                  <Input
                    id={id}
                    aria-invalid={inv}
                    value={form.assunto}
                    onChange={(e) => set("assunto", e.target.value)}
                    placeholder="Ex.: Solicitação de melhoria da rede elétrica"
                  />
                )}
              </Campo>
              <Campo rotulo="Categoria">
                {(id) => (
                  <Select id={id} value={form.categoria} onChange={(e) => set("categoria", e.target.value)}>
                    {CATEGORIAS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                )}
              </Campo>
              <Campo rotulo="Área executora">
                {(id) => (
                  <Select id={id} value={form.areaExecutora} onChange={(e) => set("areaExecutora", e.target.value)}>
                    {AREAS.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </Select>
                )}
              </Campo>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>Criticidade</Label>
                <div role="radiogroup" className="inline-flex w-full rounded-md border border-input bg-muted p-0.5">
                  {CRITICIDADES.map((c) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.criticidade === c}
                      key={c}
                      onClick={() => set("criticidade", c)}
                      className={cn(
                        "h-8 flex-1 rounded-[5px] text-body transition-colors",
                        form.criticidade === c ? "bg-card font-medium text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <Campo rotulo="Descrição" className="sm:col-span-2">
                {(id) => (
                  <Textarea
                    id={id}
                    value={form.descricao}
                    onChange={(e) => set("descricao", e.target.value)}
                    placeholder="Contexto, localidade, histórico e o que o solicitante espera."
                  />
                )}
              </Campo>
              <label className="flex items-start gap-2.5 rounded-md border px-3 py-2.5 sm:col-span-2">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-[var(--destructive)]"
                  checked={form.emergencial}
                  onChange={(e) => set("emergencial", e.target.checked)}
                />
                <span>
                  <span className="block text-body font-medium">Demanda emergencial</span>
                  <span className="block text-caption text-muted-foreground">
                    Risco à segurança, crise de imagem ou situação institucional grave. Aciona os níveis necessários ao mesmo tempo.
                  </span>
                </span>
              </label>
              {form.emergencial && (
                <Alert variant="destructive" className="sm:col-span-2">
                  <Siren />
                  <AlertTitle>Acionamento simultâneo dos níveis</AlertTitle>
                  <AlertDescription>A demanda não aguardará a régua convencional de escalonamento.</AlertDescription>
                </Alert>
              )}
            </Secao>

            <Secao titulo="Prazo e responsável" descricao="O responsável original acompanha a demanda até o encerramento.">
              <Campo rotulo="Recebimento" obrigatorio>
                {(id) => <Input id={id} type="date" value={form.recebimento} onChange={(e) => set("recebimento", e.target.value)} />}
              </Campo>
              <Campo rotulo="Vencimento" obrigatorio erro={erros.prazo}>
                {(id, inv) => <Input id={id} type="date" aria-invalid={inv} value={form.prazo} onChange={(e) => set("prazo", e.target.value)} />}
              </Campo>
              <Campo rotulo="Responsável original (N1)" obrigatorio erro={erros.responsavel} className="sm:col-span-2">
                {(id, inv) => (
                  <Input id={id} aria-invalid={inv} value={form.responsavel} onChange={(e) => set("responsavel", e.target.value)} placeholder="Nome do analista" />
                )}
              </Campo>
            </Secao>

            <Secao titulo="Evidências" descricao="Fotos do local, e-mails recebidos ou enviados, ofícios e protocolos.">
              <CampoEvidencias valor={form.evidencias} onChange={(v) => set("evidencias", v)} />
            </Secao>

            <div className="flex items-center justify-end gap-2 rounded-b-lg border-t bg-muted/50 px-5 py-3">
              <Link href="/" className={buttonVariants({ variant: "outline" })}>
                Cancelar
              </Link>
              <Button type="submit">Cadastrar demanda</Button>
            </div>
          </form>
        </Card>

        {/* Mapa de calor */}
        <Card className="xl:sticky xl:top-20 xl:col-span-5">
          <CardHeader className="border-b pb-4">
            <div>
              <CardTitle>Mapa de calor · Pará</CardTitle>
              <CardDescription>Índice de risco por município (modelo do Radar Equatorial)</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fontes do mapa">
              {(Object.keys(FONTES) as Fonte[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={fontes.has(f)}
                  title={FONTES[f].detalhe}
                  onClick={() => alternarFonte(f)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-caption transition-colors",
                    fontes.has(f) ? "border-navy-700 bg-navy-50 font-medium text-navy-900" : "border-input text-muted-foreground hover:bg-muted",
                  )}
                >
                  {f !== "mre" && f !== "web" && <Database className="size-3" />}
                  {FONTES[f].rotulo}
                </button>
              ))}
            </div>

            {!temSnowflake && (
              <Alert variant="info">
                <Database />
                <AlertTitle>Snowflake ainda sem exportação</AlertTitle>
                <AlertDescription>
                  Reclamações fechadas e Anexo IV entram no mapa quando o script scripts/exportar_snowflake.py é executado. Hoje o mapa usa
                  as demandas MRE e as notícias.
                </AlertDescription>
              </Alert>
            )}

            <dl className="grid grid-cols-4 divide-x rounded-md border">
              {(Object.keys(NIVEL_UI) as Nivel[]).map((n) => {
                const { Icone } = NIVEL_UI[n];
                return (
                  <div key={n} className="px-3 py-2">
                    <dt className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Icone className="size-3" style={{ color: COR_NIVEL[n] }} /> {n}
                    </dt>
                    <dd className="text-title font-semibold tabular">{contagem(n)}</dd>
                  </div>
                );
              })}
            </dl>

            {municipioSel && (
              <div className="rounded-md border bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-body font-medium">
                    <MapPin className="size-4 text-navy-700" /> {municipioSel.nome}
                  </p>
                  {(() => {
                    const n: Nivel = riscoSel?.nivel ?? "Sem Evidências";
                    const { Icone, variant } = NIVEL_UI[n];
                    return (
                      <Badge variant={variant}>
                        <Icone /> {n}
                        {riscoSel ? ` · ${riscoSel.indice}` : ""}
                      </Badge>
                    );
                  })()}
                </div>
                <dl className="mt-2 grid grid-cols-5 gap-2 text-center">
                  {(Object.keys(FONTES) as Fonte[]).map((f) => (
                    <div key={f}>
                      <dd className="text-body font-semibold tabular">{riscoSel?.porFonte[f] ?? 0}</dd>
                      <dt className="text-[10px] leading-tight text-muted-foreground">{FONTES[f].rotulo}</dt>
                    </div>
                  ))}
                </dl>
                {(riscoSel?.nivel === "Crítico" || riscoSel?.nivel === "Atenção") && (
                  <p className="mt-2 text-caption text-warning">Município com concentração de sinais: verifique reincidência antes de definir o responsável.</p>
                )}
              </div>
            )}

            <div className="relative z-0 h-[380px] overflow-hidden rounded-md border">
              <MapaCalor riscos={riscos} selecionado={municipioSel} onSelecionar={(m) => set("municipio", m.chave)} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
              {(Object.keys(NIVEL_UI) as Nivel[]).map((n) => (
                <span key={n} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: COR_NIVEL[n] }} /> {n}
                </span>
              ))}
              <span className="ml-auto">Clique no mapa para selecionar</span>
            </div>

            <div>
              <p className="mb-1 text-caption font-medium text-muted-foreground">Maiores índices</p>
              <ol className="divide-y rounded-md border">
                {riscos.slice(0, 6).map((r, i) => {
                  const { Icone } = NIVEL_UI[r.nivel];
                  return (
                    <li key={r.municipio.chave}>
                      <button
                        type="button"
                        onClick={() => set("municipio", r.municipio.chave)}
                        className={cn(
                          "flex h-9 w-full items-center gap-2.5 px-3 text-left text-body hover:bg-muted/60",
                          form.municipio === r.municipio.chave && "bg-navy-50",
                        )}
                      >
                        <span className="w-4 text-caption text-subtle-foreground tabular">{i + 1}</span>
                        <Icone className="size-3.5" style={{ color: COR_NIVEL[r.nivel] }} aria-label={r.nivel} />
                        <span className="flex-1 truncate">{r.municipio.nome}</span>
                        <span className="text-caption text-muted-foreground tabular">{r.sinais} sinais</span>
                        <span className="w-8 text-right font-medium tabular">{r.indice}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b pb-4">
          <div>
            <CardTitle>Cadastradas neste navegador</CardTitle>
            <CardDescription>Protótipo: os registros ficam no navegador até a integração com o backend.</CardDescription>
          </div>
          <Badge variant="neutral" className="tabular">{cadastradas.length}</Badge>
        </CardHeader>
        {cadastradas.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-body font-medium">Nenhuma demanda cadastrada</p>
            <p className="text-caption text-muted-foreground">As demandas salvas no formulário aparecem aqui.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Protocolo</TableHead>
                <TableHead>Assunto</TableHead>
                <TableHead>Município</TableHead>
                <TableHead>Criticidade</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Responsável</TableHead>
                <TableHead>Evidências</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cadastradas.map((d) => (
                <TableRow key={d.protocolo}>
                  <TableCell className="font-medium text-navy-800 tabular">{d.protocolo}</TableCell>
                  <TableCell>
                    <span className="block max-w-72 truncate">{d.assunto}</span>
                    <span className="block text-caption text-muted-foreground">{d.origem}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{d.municipioNome}</TableCell>
                  <TableCell>
                    {d.emergencial ? (
                      <Badge variant="destructive">
                        <Siren /> Emergencial
                      </Badge>
                    ) : (
                      <Badge variant={d.criticidade === "Alta" ? "warning" : "neutral"}>{d.criticidade}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular">{br(d.prazo)}</TableCell>
                  <TableCell>{d.responsavel}</TableCell>
                  <TableCell>
                    {d.evidencias.length === 0 ? (
                      <span className="text-caption text-subtle-foreground">Nenhuma</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        {d.evidencias
                          .filter((e) => e.miniatura)
                          .slice(0, 3)
                          .map((e) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={e.id} src={e.miniatura} alt={e.nome} className="size-7 rounded object-cover ring-1 ring-border" />
                          ))}
                        {(["Foto", "E-mail", "Documento"] as const).map((t) => {
                          const n = d.evidencias.filter((e) => e.tipo === t).length;
                          const I = ICONE_EVIDENCIA[t];
                          return n > 0 ? (
                            <span key={t} className="inline-flex items-center gap-0.5 text-caption text-muted-foreground tabular" title={`${n} ${t}`}>
                              <I className="size-3.5" /> {n}
                            </span>
                          ) : null;
                        })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" onClick={() => removerDemanda(d.protocolo)} aria-label={`Remover ${d.protocolo}`}>
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
