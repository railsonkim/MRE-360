"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lerArquivo } from "@/lib/arquivos";
import type { Evidencia } from "@/lib/store-demandas";
import { ICONE_EVIDENCIA, tamanhoLegivel } from "./evidencias";

/** Lê o arquivo inteiro do IndexedDB e devolve uma URL temporária (ou nada, se não houver). */
function useUrlArquivo(e: Evidencia) {
  const [estado, setEstado] = useState<{ id: string; url?: string } | null>(null);
  useEffect(() => {
    let url: string | undefined;
    let vivo = true;
    lerArquivo(e.id).then((b) => {
      if (!vivo) return;
      url = b ? URL.createObjectURL(b) : undefined;
      setEstado({ id: e.id, url });
    });
    return () => {
      vivo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [e.id]);
  return estado?.id === e.id ? { pronto: true, url: estado.url } : { pronto: false, url: undefined };
}

const dataHora = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export function VisualizadorEvidencia({ itens, inicial, titulo, onFechar }: { itens: Evidencia[]; inicial: string; titulo?: string; onFechar: () => void }) {
  const [i, setI] = useState(() => Math.max(0, itens.findIndex((e) => e.id === inicial)));
  const e = itens[Math.min(i, itens.length - 1)];
  const { pronto, url } = useUrlArquivo(e);
  const n = itens.length;

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      ev.stopPropagation(); // não fecha o painel da demanda que está por baixo
      if (ev.key === "Escape") onFechar();
      if (ev.key === "ArrowRight") setI((x) => (x + 1) % n);
      if (ev.key === "ArrowLeft") setI((x) => (x - 1 + n) % n);
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [n, onFechar]);

  if (!e) return null;
  const I = ICONE_EVIDENCIA[e.tipo];
  const imagem = e.tipo === "Foto" ? (url ?? e.miniatura) : undefined;

  return (
    <div role="dialog" aria-label={`Evidência ${e.nome}`} className="fixed inset-0 z-[60] flex flex-col bg-black/90 text-white" onClick={onFechar}>
      <div className="flex items-center gap-3 px-4 py-3" onClick={(ev) => ev.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium">{e.email?.assunto || e.nome}</p>
          <p className="truncate text-caption text-white/60">
            {[titulo, e.tipo, tamanhoLegivel(e.tamanho), dataHora(e.data), n > 1 ? `${i + 1} de ${n}` : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
        {url && (
          <a href={url} download={e.nome} className="grid size-9 place-items-center rounded-md text-white/80 hover:bg-white/10 hover:text-white" aria-label="Baixar arquivo">
            <Download className="size-4.5" />
          </a>
        )}
        <button onClick={onFechar} className="grid size-9 place-items-center rounded-md text-white/80 hover:bg-white/10 hover:text-white" aria-label="Fechar">
          <X className="size-5" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-14">
        {imagem ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imagem} alt={e.nome} onClick={(ev) => ev.stopPropagation()} className="max-h-full max-w-full rounded object-contain shadow-2xl" />
        ) : (
          <div onClick={(ev) => ev.stopPropagation()} className="flex max-w-sm flex-col items-center gap-3 rounded-lg bg-white/10 px-6 py-8 text-center">
            <I className="size-10 text-white/80" />
            <p className="text-body font-medium break-all">{e.nome}</p>
            {e.email?.de && <p className="text-caption text-white/70">De {e.email.de}</p>}
            {url ? (
              <Button variant="secondary" size="sm" onClick={() => window.open(url, "_blank")}>
                <Download /> Abrir arquivo
              </Button>
            ) : (
              pronto && <p className="text-caption text-white/60">Arquivo não está guardado neste navegador (só o registro do anexo).</p>
            )}
          </div>
        )}
        {e.tipo === "Foto" && pronto && !url && (
          <p className="absolute bottom-2 rounded bg-black/60 px-2 py-1 text-caption text-white/70">Mostrando a miniatura: a foto original não está neste navegador.</p>
        )}
        {n > 1 && (
          <>
            <button
              onClick={(ev) => {
                ev.stopPropagation();
                setI((x) => (x - 1 + n) % n);
              }}
              className="absolute left-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Anterior"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              onClick={(ev) => {
                ev.stopPropagation();
                setI((x) => (x + 1) % n);
              }}
              className="absolute right-2 grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Próxima"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
