"""
Envia os JSON gerados por exportar_snowflake.py para uma Planilha Google PRIVADA (uma aba por base)
e avisa o site para recarregar os dados.

A planilha é compartilhada só com a conta de serviço do Google Cloud (e com quem precisar consultar).
O site lê as mesmas abas pelo servidor (src/lib/dados-snowflake.ts); a planilha nunca é pública.

Abas (criadas se não existirem; o conteúdo é substituído a cada envio):
  - meta               chave | valor        (geradoEm, dataBase, dias, regional)
  - sinais             mapa de calor, por município
  - anexo_iv_fechados  mês × município × serviço
  - anexo_iv_backlog   uma linha por nota pendente (sem dados do cliente)

Uso:
    pip install gspread
    set GOOGLE_APPLICATION_CREDENTIALS=caminho\\conta-servico.json
    set GOOGLE_SHEETS_ID=<id da planilha, o trecho entre /d/ e /edit na URL>
    python scripts/enviar_planilha.py --pasta <pasta com os JSON>
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

COLUNAS_SINAIS = ["municipio", "reclamacoes", "grandesClientes", "anexoIV", "anexoIVForaPrazo"]
COLUNAS_FECHADOS = ["mes", "municipio", "servico", "total", "foraPrazo"]
COLUNAS_BACKLOG = ["nota", "municipio", "servico", "grupo", "statusCcs", "obra", "gerencia", "manutencao", "medida",
                   "carteira", "giro", "abertura", "prazo", "diasAtraso", "foraPrazo", "valorMulta"]


def _celula(v):
    return "" if v is None else v


def tabela(colunas: list[str], linhas: list[dict]) -> list[list]:
    return [colunas, *([_celula(l.get(c)) for c in colunas] for l in linhas)]


def gravar_aba(planilha, nome: str, valores: list[list]) -> None:
    import gspread  # noqa: PLC0415

    linhas, colunas = max(len(valores), 1), max(len(valores[0]), 1)
    try:
        ws = planilha.worksheet(nome)
    except gspread.WorksheetNotFound:
        ws = planilha.add_worksheet(title=nome, rows=linhas, cols=colunas)
    # Aumenta a grade, grava por cima e só depois corta o que sobrou: o site nunca lê a aba vazia.
    ws.resize(rows=max(ws.row_count, linhas), cols=max(ws.col_count, colunas))
    ws.update(valores, "A1", value_input_option="RAW")
    ws.resize(rows=linhas, cols=colunas)
    print(f"Planilha: aba {nome} · {len(valores) - 1} linhas")


def avisar_site() -> None:
    site = (os.getenv("SITE_URL") or "").rstrip("/")
    token = os.getenv("REVALIDAR_TOKEN")
    if not site or not token:
        return
    req = urllib.request.Request(f"{site}/api/revalidar", method="POST", headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print("Site avisado: dados novos já aparecem." if r.status == 200 else f"Aviso ao site: HTTP {r.status}")
    except Exception as e:  # noqa: BLE001
        print(f"Aviso ao site falhou ({e}); atualiza sozinho em até 15 min.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pasta", required=True, help="pasta com sinais-snowflake.json, anexo-iv.json e anexo-iv-backlog.json")
    a = ap.parse_args()

    import gspread  # noqa: PLC0415

    id_planilha = os.getenv("GOOGLE_SHEETS_ID")
    credenciais = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if not id_planilha or not credenciais:
        sys.exit("Defina GOOGLE_SHEETS_ID e GOOGLE_APPLICATION_CREDENTIALS (arquivo JSON da conta de serviço).")
    if not Path(credenciais).is_file():
        sys.exit(f"Chave da conta de serviço não encontrada em {credenciais} (no Docker: docker/segredos/conta-servico.json).")

    pasta = Path(a.pasta)
    sinais = json.loads((pasta / "sinais-snowflake.json").read_text(encoding="utf-8"))
    fechados = json.loads((pasta / "anexo-iv.json").read_text(encoding="utf-8"))
    backlog = json.loads((pasta / "anexo-iv-backlog.json").read_text(encoding="utf-8"))

    planilha = gspread.service_account(filename=credenciais).open_by_key(id_planilha)
    gravar_aba(planilha, "sinais", tabela(COLUNAS_SINAIS, [{"municipio": k, **v} for k, v in sinais["municipios"].items()]))
    gravar_aba(planilha, "anexo_iv_fechados", tabela(COLUNAS_FECHADOS, fechados["linhas"]))
    gravar_aba(planilha, "anexo_iv_backlog", tabela(COLUNAS_BACKLOG, backlog["linhas"]))
    # meta por último: marca a exportação como completa
    gravar_aba(planilha, "meta", [["chave", "valor"],
                                  ["geradoEm", sinais.get("geradoEm") or ""],
                                  ["dataBase", backlog.get("dataBase") or ""],
                                  ["dias", sinais.get("dias") or ""],
                                  ["regional", sinais.get("regional") or backlog.get("regional") or ""]])
    avisar_site()


if __name__ == "__main__":
    main()
