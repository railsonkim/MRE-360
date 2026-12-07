"use client";

import { useRef, useState } from "react";
import { Camera, FileText, ImagePlus, Mail, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Evidencia, TipoEvidencia } from "@/lib/store-demandas";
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

async function miniatura(f: File): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(f);
    const lado = 240;
    const esc = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * esc);
    c.height = Math.round(bmp.height * esc);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } catch {
    return undefined;
  }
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
    ok.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      tipo,
      nome: f.name,
      tamanho: f.size,
      miniatura: tipo === "Foto" ? await miniatura(f) : undefined,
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

export function CampoEvidencias({ valor, onChange }: { valor: Evidencia[]; onChange: (v: Evidencia[]) => void }) {
  const [arrastando, setArrastando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const refs = useRef<Record<string, HTMLInputElement | null>>({});

  async function adicionar(files: FileList | File[] | null, tipo?: TipoEvidencia) {
    if (!files?.length) return;
    const { ok, recusados } = await lerArquivos(Array.from(files), tipo);
    onChange([...valor, ...ok]);
    setAviso(recusados.length ? `Não anexados: ${recusados.join(", ")}` : null);
  }

  const contagem = (t: TipoEvidencia) => valor.filter((e) => e.tipo === t).length;

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {BOTOES.map((b) => (
          <label
            key={b.rotulo}
            className={cn(
              "flex cursor-pointer flex-col items-start gap-1 rounded-md border border-input bg-card px-3 py-2.5 shadow-xs transition-colors hover:bg-muted/60 focus-within:ring-[3px] focus-within:ring-ring/25",
              b.capture && "md:hidden",
            )}
          >
            <span className="flex items-center gap-2 text-body font-medium">
              <b.Icone className="size-4 text-navy-700" /> {b.rotulo}
            </span>
            <span className="text-caption text-muted-foreground">{b.ajuda}</span>
            <input
              ref={(el) => {
                refs.current[b.rotulo] = el;
              }}
              type="file"
              multiple={!b.capture}
              accept={b.accept}
              {...(b.capture ? { capture: "environment" as const } : {})}
              className="sr-only"
              onChange={(e) => {
                adicionar(e.target.files, b.tipo);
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
          "flex items-center justify-center gap-2 rounded-md border border-dashed px-4 py-4 text-caption text-muted-foreground transition-colors",
          arrastando ? "border-navy-600 bg-navy-50 text-navy-800" : "border-input",
        )}
      >
        <Upload className="size-4" /> Ou arraste fotos, e-mails do Outlook e documentos para cá. Máximo de {MAX_MB} MB por arquivo.
      </div>

      {aviso && <p className="text-caption text-destructive">{aviso}</p>}

      {valor.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(["Foto", "E-mail", "Documento"] as TipoEvidencia[]).map((t) => {
              const I = ICONE_EVIDENCIA[t];
              return (
                contagem(t) > 0 && (
                  <Badge key={t} variant="neutral">
                    <I /> {contagem(t)} {t === "Foto" ? (contagem(t) > 1 ? "fotos" : "foto") : t === "E-mail" ? (contagem(t) > 1 ? "e-mails" : "e-mail") : contagem(t) > 1 ? "documentos" : "documento"}
                  </Badge>
                )
              );
            })}
          </div>
          <ul className="grid gap-2">
            {valor.map((e) => {
              const I = ICONE_EVIDENCIA[e.tipo];
              return (
                <li key={e.id} className="flex items-center gap-3 rounded-md border bg-card p-2 pr-1">
                  {e.miniatura ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.miniatura} alt={e.nome} className="size-12 shrink-0 rounded object-cover" />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded bg-muted text-navy-700">
                      <I className="size-5" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium">{e.email?.assunto || e.nome}</span>
                    <span className="block truncate text-caption text-muted-foreground">
                      {e.tipo === "E-mail" && e.email?.de ? `De ${e.email.de}` : [e.tipo, tamanhoLegivel(e.tamanho)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remover ${e.nome}`} onClick={() => onChange(valor.filter((x) => x.id !== e.id))}>
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
