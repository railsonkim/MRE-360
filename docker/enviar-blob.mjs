// Envia os JSON gerados por scripts/exportar_snowflake.py para o Vercel Blob PRIVADO (pasta "snowflake/")
// e avisa o site para recarregar os dados. Uso: node enviar-blob.mjs /tmp/saida/*.json
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { put } from "@vercel/blob";

const PERMITIDOS = new Set(["sinais-snowflake.json", "anexo-iv.json", "anexo-iv-backlog.json"]);
const arquivos = process.argv.slice(2).filter((a) => PERMITIDOS.has(basename(a)));

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("Defina BLOB_READ_WRITE_TOKEN no arquivo .env (token do Blob da Vercel).");
  process.exit(1);
}
if (!arquivos.length) {
  console.error("Nenhum JSON para enviar.");
  process.exit(1);
}

for (const caminho of arquivos) {
  const conteudo = await readFile(caminho, "utf-8");
  JSON.parse(conteudo); // não envia arquivo corrompido
  const r = await put(`snowflake/${basename(caminho)}`, conteudo, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
  });
  console.log(`Blob: ${r.pathname} (${(Buffer.byteLength(conteudo) / 1024).toFixed(0)} KB)`);
}

// Opcional: o site mostra os dados novos na hora, sem esperar a revalidação automática (15 min).
const site = process.env.SITE_URL?.replace(/\/$/, "");
if (site && process.env.REVALIDAR_TOKEN) {
  try {
    const r = await fetch(`${site}/api/revalidar`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.REVALIDAR_TOKEN}` },
    });
    console.log(r.ok ? "Site avisado: dados novos já aparecem." : `Aviso ao site falhou (HTTP ${r.status}); atualiza sozinho em até 15 min.`);
  } catch (e) {
    console.log(`Aviso ao site falhou (${e.message}); atualiza sozinho em até 15 min.`);
  }
}
