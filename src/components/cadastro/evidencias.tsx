"use client";

import { useState } from "react";
import { Camera, FileText, ImagePlus, Mail, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Evidencia, TipoEvidencia } from "@/lib/store-demandas";
import { apagarArquivo, blobParaDataURL, guardarArquivo, reduzirImagem } from "@/lib/arquivos";
import { cn } from "@/lib/utils";

const EXT_EMAIL = /\.(eml|msg)$/i;
const MAX_MB = 25;

export function tipoDoArquivo(f: File): TipoEvidencia {
  if (f.type.startsWith("image/")) return "Foto";
  if (EXT_EMAIL.test(f.name) || f.type === "message/rfc822" || f.type === "application/vnd.ms-outlook") return "E-mail";
  return "Documento";
}

export const ICONE_EVIDENCIA = { Foto: ImagePlus, "E-mail": Mail, Documento: FileText } as const;

export const tamanhoLegivel = (b: number) =>
  b === 0 ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;

/** Miniatura do cartão: 400 px, JPEG ~25–40 KB (cabe no localStorage). */
async function miniatura(f: File): Promise<string | undefined> {
  const b = await reduzirImagem(f, 400, 0.72);
  return b ? blobParaDataURL(b) : undefined;
}

async function cabecalhosEml(f: File): Promise<Evidencia["email"]> {
  if (!/\.eml$/i.test(f.name)) return undefined;
  const texto = (await f.slice(0, 64 * 1024).text()).split(/\r?\n\r?\n/)[0].replace(/\r?\n[ \t]+/g, " ");
  const h = (nome: string) => texto.match(new RegExp(`^${nome}:\\s*(.+)$`, "im"))?.[1]?.trim();
  const decod = (v?: string) =>
    v?.replace(/=\?[^?]+\?([BQ])\?([^?]*)\?=/gi, (_, enc: string, txt: string) => {
      try {
        if (enc.toUpperCase() === "B") return decodeURIComponent(escape(atob(txt)));
        return decodeURIComponent(txt.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, "%$1"));
      } catch {
        return txt;
      }
    });
  return { de: decod(h("From")), assunto: decod(h("Subject")), data: h("Date") };
}

export async function lerArquivos(arquivos: File[], forcarTipo?: TipoEvidencia): Promise<{ ok: Evidencia[]; recusados: string[] }> {
  const ok: Evidencia[] = [];
  const recusados: string[] = [];
  for (const f of arquivos) {
    if (f.size > MAX_MB * 1024 * 1024) {
      recusados.push(`${f.name} (acima de ${MAX_MB} MB)`);
      continue;
    }
    const tipo = forcarTipo ?? tipoDoArquivo(f);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // Foto: guarda versão comprimida (até 1600 px) para ampliar; demais: o arquivo original.
    const inteiro = tipo === "Foto" ? ((await reduzirImagem(f, 1600, 0.82)) ?? f) : f;
    ok.push({
      id,
      tipo,
      nome: f.name,
      tamanho: f.size,
      data: new Date().toISOString(),
      miniatura: tipo === "Foto" ? await miniatura(f) : undefined,
      guardado: await guardarArquivo(id, inteiro),
      email: tipo === "E-mail" ? await cabecalhosEml(f) : undefined,
    });
  }
  return { ok, recusados };
}

const BOTOES: { tipo: TipoEvidencia; rotulo: string; accept: string; capture?: boolean; Icone: typeof Camera; ajuda: string }[] = [
  { tipo: "Foto", rotulo: "Tirar foto", accept: "image/*", capture: true, Icone: Camera, ajuda: "câmera do celular" },
  { tipo: "Foto", rotulo: "Fotos", accept: "image/*", Icone: ImagePlus, ajuda: "JPG, PNG, HEIC" },
  { tipo: "E-mail", rotulo: "E-mail", accept: ".eml,.msg,message/rfc822", Icone: Mail, ajuda: ".eml ou .msg do Outlook" },
  { tipo: "Documento", rotulo: "Documento", accept: ".pdf,.doc,.docx,.xls,.xlsx,.txt", Icone: FileText, ajuda: "ofício, PDF, planilha" },
];

const plural = (t: TipoEvidencia, n: number) =>
  t === "Foto" ? (n > 1 ? "fotos" : "foto") : t === "E-mail" ? (n > 1 ? "e-mails" : "e-mail") : n > 1 ? "documentos" : "documento";

export function CampoEvidencias({
  valor,
  onChange,
  onAbrir,
  galeria = false,
  className,
}: {
  valor: Evidencia[];
  onChange: (v: Evidencia[]) => void | boolean;
  /** abre a evidência (ampliar foto, baixar arquivo) */
  onAbrir?: (e: Evidencia) => void;
  /** fotos em grade de miniaturas (painel lateral do Kanban) */
  galeria?: boolean;
  className?: string;
}) {
  const [arrastando, setArrastando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);

  async function adicionar(files: FileList | File[] | null, tipo?: TipoEvidencia) {
    if (!files?.length) return;
    setLendo(true);
    const { ok, recusados } = await lerArquivos(Array.from(files), tipo);
    setLendo(false);
    const salvou = onChange([...valor, ...ok]);
    if (salvou === false) {
      ok.forEach((e) => apagarArquivo(e.id));
      setAviso("Espaço do navegador cheio: remova evidências antigas antes de anexar outras.");
      return;
    }
    setAviso(recusados.length ? `Não anexados: ${recusados.join(", ")}` : null);
  }

  function remover(e: Evidencia) {
    if (onChange(valor.filter((x) => x.id !== e.id)) !== false) apagarArquivo(e.id);
  }

  const contagem = (t: TipoEvidencia) => valor.filter((e) => e.tipo === t).length;
  const fotos = galeria ? valor.filter((e) => e.tipo === "Foto" && e.miniatura) : [];
  const lista = galeria ? valor.filter((e) => !fotos.includes(e)) : valor;

  return (
    <div className={cn("space-y-3", className ?? "sm:col-span-2")}>
      <div className={cn("grid grid-cols-2 gap-2", !galeria && "md:grid-cols-3")}>
        {BOTOES.filter((b) => !galeria || b.tipo === "Foto" || b.tipo === "Documento").map((b) => (
          <label
            key={b.rotulo}
            className={cn(
              "relative flex cursor-pointer flex-col items-start gap-1 rounded-md border border-input bg-card px-3 py-2.5 shadow-xs transition-colors hover:bg-muted/60 focus-within:ring-[3px] focus-within:ring-ring/25",
              b.capture && "md:hidden",
              galeria && "py-2",
            )}
          >
            <span className="flex items-center gap-2 text-body font-medium">
              <b.Icone className="size-4 text-navy-700" /> {galeria && b.tipo === "Documento" ? "Arquivo" : b.rotulo}
            </span>
            <span className="text-caption text-muted-foreground">{galeria && b.tipo === "Documento" ? "PDF, e-mail, planilha" : b.ajuda}</span>
            <input
              type="file"
              multiple={!b.capture}
              accept={galeria && b.tipo === "Documento" ? `${b.accept},.eml,.msg,message/rfc822` : b.accept}
              {...(b.capture ? { capture: "environment" as const } : {})}
              className="sr-only"
              onChange={(e) => {
                adicionar(e.target.files, galeria && b.tipo === "Documento" ? undefined : b.tipo);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          adicionar(e.dataTransfer.files);
        }}
        className={cn(
          "hidden items-center justify-center gap-2 rounded-md border border-dashed px-4 py-4 text-caption text-muted-foreground transition-colors sm:flex",
          arrastando ? "border-navy-600 bg-navy-50 text-navy-800" : "border-input",
        )}
      >
        <Upload className="size-4 shrink-0" /> Ou arraste fotos, e-mails do Outlook e documentos para cá. Máximo de {MAX_MB} MB por arquivo.
      </div>

      {lendo && <p className="text-caption text-muted-foreground">Preparando arquivos…</p>}
      {aviso && <p className="text-caption text-destructive">{aviso}</p>}

      {valor.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(["Foto", "E-mail", "Documento"] as TipoEvidencia[]).map((t) => {
              const I = ICONE_EVIDENCIA[t];
              return (
                contagem(t) > 0 && (
                  <Badge key={t} variant="neutral">
                    <I /> {contagem(t)} {plural(t, contagem(t))}
                  </Badge>
                )
              );
            })}
          </div>

          {fotos.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {fotos.map((e) => (
                <li key={e.id} className="group relative aspect-square overflow-hidden rounded-md border bg-muted">
                  <button type="button" onClick={() => onAbrir?.(e)} className="block size-full" aria-label={`Ampliar ${e.nome}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={e.miniatura} alt={e.nome} className="size-full object-cover transition-transform group-hover:scale-105" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remover(e)}
                    aria-label={`Remover ${e.nome}`}
                    className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-foreground/70 text-white opacity-100 hover:bg-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {lista.length > 0 && (
            <ul className="grid gap-2">
              {lista.map((e) => {
                const I = ICONE_EVIDENCIA[e.tipo];
                const abrivel = onAbrir && (e.miniatura || e.guardado);
                const Conteudo = (
                  <>
                    {e.miniatura ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.miniatura} alt={e.nome} className="size-12 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="grid size-12 shrink-0 place-items-center rounded bg-muted text-navy-700">
                        <I className="size-5" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-body font-medium">{e.email?.assunto || e.nome}</span>
                      <span className="block truncate text-caption text-muted-foreground">
                        {e.tipo === "E-mail" && e.email?.de ? `De ${e.email.de}` : [e.tipo, tamanhoLegivel(e.tamanho)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={e.id} className="flex items-center gap-3 rounded-md border bg-card p-2 pr-1">
                    {abrivel ? (
                      <button type="button" onClick={() => onAbrir(e)} className="flex min-w-0 flex-1 items-center gap-3 rounded hover:bg-muted/50">
                        {Conteudo}
                      </button>
                    ) : (
                      Conteudo
                    )}
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remover ${e.nome}`} onClick={() => remover(e)}>
                      <X />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
