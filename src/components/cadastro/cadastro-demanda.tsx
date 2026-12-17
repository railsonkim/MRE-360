"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { AlertOctagon, CheckCircle2, Siren, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CabecalhoPagina } from "@/components/shell";
import { CRITICIDADES, MUNICIPIO_POR_CHAVE, MUNICIPIOS, ORIGENS_CADASTRO, REGIONAL_NOME, type Criticidade, type Origem } from "@/lib/radar";
import { NIVEIS } from "@/lib/data";
import { adicionarDemanda, erroNota, limparNota, NOTA_MAX, proximoProtocolo, removerDemanda, useDemandas, type DemandaCadastrada, type Evidencia } from "@/lib/store-demandas";
import { CampoEvidencias, ICONE_EVIDENCIA } from "./evidencias";
import { cn } from "@/lib/utils";
import { linhaClicavel } from "@/components/popup-detalhes";
import { infoDoKanban, PopupDemanda, resumoEvidencias, type InfoDemanda } from "@/components/popup-demanda";
import { daCadastrada, useQuadro } from "@/lib/kanban";

const titulo = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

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
  nota: string;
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
  nota: "",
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
  const [aberta, setAberta] = useState<InfoDemanda | null>(null);
  const quadro = useQuadro();
  // Se a demanda já está no Kanban, mostra o andamento de lá; senão, os dados do cadastro.
  const abrir = (d: DemandaCadastrada) => {
    const k = quadro.find((x) => x.protocolo === d.protocolo) ?? daCadastrada(d);
    setAberta({
      ...infoDoKanban(k),
      noKanban: quadro.some((x) => x.protocolo === d.protocolo),
      solicitante: d.solicitante,
      categoria: d.categoria,
      descricao: d.descricao,
      nota: d.nota ?? k.nota,
      evidencias: resumoEvidencias(d.evidencias),
    });
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (erros[k]) setErros((e) => ({ ...e, [k]: undefined }));
  };
  const municipioSel = form.municipio ? MUNICIPIO_POR_CHAVE.get(form.municipio) : undefined;
  const proximo = proximoProtocolo();
  const diasPrazo =
    form.recebimento && form.prazo ? Math.round((Date.parse(form.prazo) - Date.parse(form.recebimento)) / 86400000) : -1;
  const dataGatilho = (p: number) => {
    const t = Date.parse(form.recebimento) + (diasPrazo * p * 86400000) / 100;
    return br(new Date(t).toISOString().slice(0, 10));
  };

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const er: Erros = {};
    if (!form.origem) er.origem = "Selecione a origem.";
    if (!form.municipio) er.municipio = "Selecione o município.";
    if (!form.assunto.trim()) er.assunto = "Informe o assunto.";
    if (!form.responsavel.trim()) er.responsavel = "Informe o analista responsável.";
    const en = erroNota(form.nota);
    if (en) er.nota = en;
    if (form.prazo < form.recebimento) er.prazo = "O prazo não pode ser anterior ao recebimento.";
    setErros(er);
    if (Object.keys(er).length) return;

    const m = MUNICIPIO_POR_CHAVE.get(form.municipio)!;
    const nova: DemandaCadastrada = {
      ...form,
      nota: form.nota.trim() || undefined,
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
        descricao="Registro padronizado da solicitação, com geração de protocolo e definição do responsável."
      />

      {salvo && (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertTitle>Demanda {salvo.protocolo} cadastrada</AlertTitle>
          <AlertDescription>
            {salvo.municipioNome} · {salvo.origem}{salvo.nota && ` · nota ${salvo.nota}`} · vencimento {br(salvo.prazo)} · responsável {salvo.responsavel} (N1).
          </AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-12">
        {/* Formulário */}
        <Card className="xl:col-span-8">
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
              <Campo rotulo="Nota" erro={erros.nota} ajuda="Opcional. Número da nota, só dígitos (ex.: 3000615917).">
                {(id, inv) => (
                  <Input
                    id={id}
                    aria-invalid={inv}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={NOTA_MAX}
                    className="tabular"
                    value={form.nota}
                    onChange={(e) => set("nota", limparNota(e.target.value))}
                    placeholder="Ex.: 3000615917"
                  />
                )}
              </Campo>
            </Secao>

            <Secao titulo="Localização" descricao={`Município atendido. O MRE 360 trabalha com a Regional ${REGIONAL_NOME}.`}>
              <Campo rotulo="Município" obrigatorio erro={erros.municipio}>
                {(id, inv) => (
                  <Select id={id} aria-invalid={inv} value={form.municipio} onChange={(e) => set("municipio", e.target.value)}>
                    <option value="">Selecione</option>
                    {MUNICIPIOS.map((m) => (
                      <option key={m.chave} value={m.chave}>
                        {m.nome}
                      </option>
                    ))}
                  </Select>
                )}
              </Campo>
              <Campo rotulo="Regional">
                {(id) => <Input id={id} readOnly value={REGIONAL_NOME} />}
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

        {/* Resumo e régua de escalonamento calculada */}
        {/* Coluna lateral fixa ao rolar o formulário, para não deixar vão ao lado dele. Em tela
            baixa (notebook, zoom 150%) ela não cabe inteira: ganha rolagem própria em vez de
            soltar (o que deixava a área à direita vazia) ou esconder o fim. */}
        <div className="space-y-4 xl:sticky xl:top-20 xl:col-span-4 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:-m-1 xl:p-1 xl:[scrollbar-width:thin]">
          <Card>
            <CardHeader className="border-b pb-4">
              <div>
                <CardTitle>Resumo</CardTitle>
                <CardDescription>Atualiza enquanto você preenche</CardDescription>
              </div>
              <Badge variant="outline" className="tabular">{proximo}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              <dl className="divide-y text-body">
                {[
                  ["Origem", form.origem || "—"],
                  ["Nota", form.nota || "—"],
                  ["Município", municipioSel ? `${municipioSel.nome} · ${titulo(municipioSel.regional)}` : "—"],
                  ["Criticidade", form.emergencial ? "Emergencial (acionamento simultâneo)" : form.criticidade],
                  ["Prazo", diasPrazo >= 0 ? `${diasPrazo} dias · vence ${br(form.prazo)}` : "—"],
                  ["Responsável", form.responsavel || "—"],
                  ["Evidências", form.evidencias.length ? `${form.evidencias.length} anexada(s)` : "Nenhuma"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="truncate text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Escalonamento previsto</CardTitle>
                <CardDescription>Datas-limite por nível, pelo consumo do prazo</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {diasPrazo > 0 && !form.emergencial ? (
                <ol className="space-y-2">
                  {NIVEIS.map((n) => (
                    <li key={n.id} className="flex items-center gap-3 text-body">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full border text-[11px] font-semibold text-azul-800">{n.id}</span>
                      <span className="flex-1">{n.titulo}</span>
                      <span className="text-caption text-muted-foreground tabular">{n.gatilho}%</span>
                      <span className="w-20 text-right font-medium tabular">{dataGatilho(n.gatilho)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-caption text-muted-foreground">
                  {form.emergencial ? "Demanda emergencial: os níveis necessários são acionados juntos, sem aguardar a régua." : "Informe recebimento e vencimento para calcular."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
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
                <TableHead>Nota</TableHead>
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
                <TableRow key={d.protocolo} {...linhaClicavel(() => abrir(d), `Ver detalhes de ${d.protocolo}`)}>
                  <TableCell className="font-medium text-azul-800 tabular">{d.protocolo}</TableCell>
                  <TableCell className="text-muted-foreground tabular">{d.nota || <span className="text-subtle-foreground">—</span>}</TableCell>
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
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={(e) => (e.stopPropagation(), removerDemanda(d.protocolo))}
                      aria-label={`Remover ${d.protocolo}`}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <PopupDemanda info={aberta} onFechar={() => setAberta(null)} />
    </>
  );
}
