"use client";

// Anexos do escalonamento (ofício, e-mail, foto, planilha…). Com login, o arquivo vai para o
// Supabase Storage (bucket privado "anexos-escalonamento", só usuários logados) e fica registrado
// na tabela escalonamento_anexos. Em modo demonstração (sem Supabase), fica no IndexedDB deste navegador.
// A lista de anexos é gravada no evento de escalonamento do histórico da demanda.
import { guardarArquivo, lerArquivo } from "@/lib/arquivos";
import { criarClienteNavegador } from "@/lib/supabase/client";

export const BUCKET_ANEXOS = "anexos-escalonamento";
export const MAX_MB_ANEXO = 10;
export const MAX_ANEXOS = 5;

/** Extensões aceitas e o tipo MIME gravado no Storage (mesma lista do bucket na migração). */
export const TIPOS_ANEXO: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  eml: "message/rfc822",
  msg: "application/vnd.ms-outlook",
};

export const ACCEPT_ANEXO = Object.keys(TIPOS_ANEXO)
  .map((e) => `.${e}`)
  .join(",");

export type AnexoEscalonamento = {
  id: string;
  nome: string;
  tamanho: number;
  mime: string;
  /** caminho no bucket do Supabase; ausente = guardado só neste navegador */
  caminho?: string;
};

const extensao = (nome: string) => nome.split(".").pop()?.toLowerCase() ?? "";

/** Separa os arquivos aceitos dos recusados (tipo, tamanho e quantidade). */
export function validarAnexos(novos: File[], jaEscolhidos: number) {
  const ok: File[] = [];
  const recusados: string[] = [];
  for (const f of novos) {
    if (!TIPOS_ANEXO[extensao(f.name)]) recusados.push(`${f.name} (tipo não aceito)`);
    else if (f.size > MAX_MB_ANEXO * 1024 * 1024) recusados.push(`${f.name} (acima de ${MAX_MB_ANEXO} MB)`);
    else if (jaEscolhidos + ok.length >= MAX_ANEXOS) recusados.push(`${f.name} (máximo de ${MAX_ANEXOS} arquivos)`);
    else ok.push(f);
  }
  return { ok, recusados };
}

/** Nome seguro para a chave do Storage (sem acento, espaço ou símbolo). */
function nomeSeguro(nome: string) {
  const ext = extensao(nome);
  const base = nome
    .slice(0, nome.length - ext.length - 1)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  return `${base || "arquivo"}.${ext}`;
}

const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

/**
 * Envia os anexos de um escalonamento. Lança erro (com mensagem para o usuário) se algum envio falhar;
 * nesse caso os que já subiram são removidos, para não deixar arquivo solto.
 */
export async function enviarAnexos(protocolo: string, para: string, arquivos: File[]): Promise<AnexoEscalonamento[]> {
  if (!arquivos.length) return [];
  const supabase = criarClienteNavegador();
  const usuario = supabase ? (await supabase.auth.getUser()).data.user : null;

  // Modo demonstração: guarda no navegador.
  if (!supabase || !usuario) {
    const lista: AnexoEscalonamento[] = [];
    for (const f of arquivos) {
      const id = novoId();
      if (!(await guardarArquivo(`anexo:${id}`, f))) throw new Error(`Sem espaço no navegador para ${f.name}.`);
      lista.push({ id, nome: f.name, tamanho: f.size, mime: TIPOS_ANEXO[extensao(f.name)] });
    }
    return lista;
  }

  const enviados: AnexoEscalonamento[] = [];
  try {
    for (const f of arquivos) {
      const id = novoId();
      const mime = TIPOS_ANEXO[extensao(f.name)];
      const caminho = `${protocolo.replace(/[^A-Za-z0-9_-]/g, "_")}/${id}/${nomeSeguro(f.name)}`;
      const { error } = await supabase.storage.from(BUCKET_ANEXOS).upload(caminho, f, { contentType: mime, upsert: false });
      if (error) throw new Error(`Não foi possível enviar ${f.name}: ${error.message}`);
      enviados.push({ id, nome: f.name, tamanho: f.size, mime, caminho });
    }
    const { error } = await supabase.from("escalonamento_anexos").insert(
      enviados.map((a) => ({
        id: a.id,
        protocolo,
        nivel_destino: para,
        nome: a.nome,
        caminho: a.caminho,
        mime: a.mime,
        tamanho: a.tamanho,
        enviado_por: usuario.id,
      })),
    );
    if (error) throw new Error(`Não foi possível registrar os anexos: ${error.message}`);
    return enviados;
  } catch (e) {
    const caminhos = enviados.map((a) => a.caminho!).filter(Boolean);
    if (caminhos.length) await supabase.storage.from(BUCKET_ANEXOS).remove(caminhos);
    throw e;
  }
}

/** Abre o anexo numa nova aba (PDF/imagem/texto) ou baixa com o nome original (demais). */
export async function abrirAnexo(a: AnexoEscalonamento) {
  const visualizavel = a.mime === "application/pdf" || a.mime.startsWith("image/") || a.mime === "text/plain";
  // abre a aba já no clique (evita bloqueio de pop-up) e troca o endereço quando o link fica pronto
  const aba = visualizavel ? window.open("", "_blank") : null;
  try {
    let url: string;
    if (a.caminho) {
      const supabase = criarClienteNavegador();
      if (!supabase) throw new Error("Login desativado neste ambiente: o anexo está no servidor.");
      const { data, error } = await supabase.storage
        .from(BUCKET_ANEXOS)
        .createSignedUrl(a.caminho, 300, visualizavel ? undefined : { download: a.nome });
      if (error || !data) throw new Error(error?.message ?? "Link indisponível.");
      url = data.signedUrl;
    } else {
      const blob = await lerArquivo(`anexo:${a.id}`);
      if (!blob) throw new Error("Este anexo foi guardado em outro navegador.");
      url = URL.createObjectURL(new Blob([blob], { type: a.mime }));
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
    if (aba) {
      aba.location.href = url;
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = a.nome;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  } catch (e) {
    aba?.close();
    alert(`Não foi possível abrir ${a.nome}. ${(e as Error).message}`);
  }
}
