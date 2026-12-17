"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, FileText, ImageIcon, Mail, Paperclip, X } from "lucide-react";
import { tamanhoLegivel } from "@/components/cadastro/evidencias";
import {
  ACCEPT_ANEXO,
  MAX_ANEXOS,
  MAX_MB_ANEXO,
  abrirAnexo,
  validarAnexos,
  type AnexoEscalonamento,
} from "@/lib/anexos-escalonamento";
import { cn } from "@/lib/utils";

function iconeDe(nome: string, mime = "") {
  if (mime.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(nome)) return ImageIcon;
  if (/\.(xlsx?|csv)$/i.test(nome)) return FileSpreadsheet;
  if (/\.(eml|msg)$/i.test(nome)) return Mail;
  return FileText;
}

/** Campo de anexos do formulário de escalonar: escolhe até 5 arquivos (o envio acontece ao confirmar). */
export function CampoAnexos({ valor, onChange, desativado }: { valor: File[]; onChange: (v: File[]) => void; desativado?: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [recusados, setRecusados] = useState<string[]>([]);
  const [arrastando, setArrastando] = useState(false);

  const adicionar = (lista: FileList | null) => {
    if (!lista?.length) return;
    const { ok, recusados } = validarAnexos([...lista], valor.length);
    setRecusados(recusados);
    if (ok.length) onChange([...valor, ...ok]);
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          if (!desativado) adicionar(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-wrap items-center gap-3 rounded-md border border-dashed border-input px-3 py-2.5",
          arrastando && "border-ring bg-azul-50",
        )}
      >
        <button
          type="button"
          disabled={desativado || valor.length >= MAX_ANEXOS}
          onClick={() => entrada.current?.click()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-body font-medium hover:bg-muted disabled:opacity-50"
        >
          <Paperclip className="size-4" /> Anexar arquivos
        </button>
        <span className="text-caption text-muted-foreground">
          ou arraste aqui · PDF, imagem, planilha, Word, e-mail · até {MAX_MB_ANEXO} MB cada · máx. {MAX_ANEXOS}
        </span>
        <input
          ref={entrada}
          type="file"
          multiple
          accept={ACCEPT_ANEXO}
          className="sr-only"
          aria-label="Anexar arquivos ao escalonamento"
          onChange={(e) => {
            adicionar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {valor.length > 0 && (
        <ul className="space-y-1">
          {valor.map((f, i) => {
            const Icone = iconeDe(f.name, f.type);
            return (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-body">
                <Icone className="size-4 shrink-0 text-azul-700" />
                <span className="min-w-0 flex-1 truncate" title={f.name}>
                  {f.name}
                </span>
                <span className="shrink-0 text-caption text-muted-foreground tabular">{tamanhoLegivel(f.size)}</span>
                <button
                  type="button"
                  disabled={desativado}
                  onClick={() => onChange(valor.filter((_, j) => j !== i))}
                  className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-card hover:text-foreground"
                  aria-label={`Remover ${f.name}`}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {recusados.length > 0 && <p className="text-caption text-destructive">Não anexado: {recusados.join("; ")}.</p>}
    </div>
  );
}

/** Lista de anexos já enviados. Clicar abre (PDF/imagem) ou baixa o arquivo. */
export function ListaAnexos({ anexos, className, compacto }: { anexos: AnexoEscalonamento[]; className?: string; compacto?: boolean }) {
  if (!anexos.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {anexos.map((a) => {
        const Icone = iconeDe(a.nome, a.mime);
        return (
          <li key={a.id} className="min-w-0 max-w-full">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                abrirAnexo(a);
              }}
              title={`Abrir ${a.nome}${a.caminho ? "" : " (guardado neste navegador)"}`}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-md border bg-card text-left text-caption font-medium text-azul-800 hover:border-azul-300 hover:bg-azul-50",
                compacto ? "h-6 px-1.5" : "h-7 px-2",
              )}
            >
              <Icone className="size-3.5 shrink-0" />
              <span className={cn("truncate", compacto ? "max-w-32" : "max-w-48")}>{a.nome}</span>
              {!compacto && <span className="shrink-0 font-normal text-muted-foreground tabular">{tamanhoLegivel(a.tamanho)}</span>}
              <Download className="size-3 shrink-0 opacity-60" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
