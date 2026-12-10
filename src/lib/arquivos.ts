"use client";

// Arquivos das evidências (foto em boa resolução, PDF, e-mail) guardados no IndexedDB do navegador.
// O localStorage tem ~5 MB e guarda só a miniatura; o arquivo inteiro fica aqui, enquanto não há backend.
const BANCO = "mre360-arquivos";
const LOJA = "arquivos";

let conexao: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  if (!conexao) {
    conexao = new Promise((ok, erro) => {
      const req = indexedDB.open(BANCO, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(LOJA);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => {
        conexao = null;
        erro(req.error);
      };
    });
  }
  return conexao;
}

async function operar<T>(modo: IDBTransactionMode, fazer: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const req = fazer(db.transaction(LOJA, modo).objectStore(LOJA));
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export async function guardarArquivo(id: string, arquivo: Blob) {
  try {
    await operar("readwrite", (s) => s.put(arquivo, id));
    return true;
  } catch {
    return false;
  }
}

export async function lerArquivo(id: string): Promise<Blob | undefined> {
  try {
    return (await operar<Blob | undefined>("readonly", (s) => s.get(id))) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function apagarArquivo(id: string) {
  try {
    await operar("readwrite", (s) => s.delete(id));
  } catch {
    // nada a fazer
  }
}

/** Redimensiona uma imagem para caber em `lado` px (maior lado) e devolve JPEG. */
export async function reduzirImagem(f: Blob, lado: number, qualidade: number): Promise<Blob | undefined> {
  try {
    const bmp = await createImageBitmap(f);
    const esc = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * esc);
    c.height = Math.round(bmp.height * esc);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; // PNG com transparência vira fundo branco no JPEG
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return await new Promise<Blob | undefined>((ok) => c.toBlob((b) => ok(b ?? undefined), "image/jpeg", qualidade));
  } catch {
    return undefined;
  }
}

export const blobParaDataURL = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => erro(r.error);
    r.readAsDataURL(b);
  });
