"""
Exporta do Snowflake os sinais do mapa de calor do MRE 360, agregados por município:

  - Reclamações fechadas  -> SB_ATENDIMENTO.EQTL_PA.RECLAMACAO_FECHADA
      mesmos filtros do BI "RECLAMAÇÕES - VISÃO SALDO" / Radar:
      exclui STATUS_NOTA_02 = 'CANC' e GRUPO_DE_CODIGOS = 'NIVTAMOS'.
      Grandes Clientes = TIPO_DE_NOTA = 'MG' ou GRUPO_TENSAO = 'A' ou CARTEIRA preenchida.
  - Anexo IV (serviços fechados) -> SB_ATENDIMENTO.EQTL_PA.ANEXOIV_FECHADAS_BASE
  - Anexo IV (backlog pendente)  -> SB_ATENDIMENTO.EQTL_PA.ANEXOIV_PENDENTES_BASE
      colunas de data, município e prazo são detectadas no INFORMATION_SCHEMA
      (ou informadas por --anexo-data / --anexo-municipio / --anexo-prazo).

Somente a Regional Sul (padrão; ver --regional). Os municípios vêm de src/data/municipios-pa.json.

Saídas (só contagens agregadas, nenhum dado de cliente):
  - src/data/sinais-snowflake.json  -> mapa de calor (por município)
  - src/data/anexo-iv.json          -> dashboard de Anexo IV (mês × município × serviço)
Agendado no Docker (docker/README.md): gera os JSON em --saida-dir e scripts/enviar_planilha.py grava na Planilha Google privada.

Uso (no computador com acesso ao Snowflake):
    pip install snowflake-connector-python
    set SNOWFLAKE_ACCOUNT=<conta>            (ex.: o mesmo servidor do BI_FATOR_X_IASC, sem ".snowflakecomputing.com")
    set SNOWFLAKE_USER=<seu e-mail corporativo>
    set SNOWFLAKE_WAREHOUSE=WH_EQTLINFO
    python scripts/exportar_snowflake.py --dias 180
    python scripts/exportar_snowflake.py --mostrar-colunas     (lista as colunas das duas tabelas)

Autenticação (a primeira variável definida vence):
  - SNOWFLAKE_TOKEN              -> token de acesso programático (PAT), recomendado no Docker
  - SNOWFLAKE_PRIVATE_KEY_FILE   -> par de chaves (key-pair; senha da chave em SNOWFLAKE_PRIVATE_KEY_PASSPHRASE)
  - SNOWFLAKE_PASSWORD           -> usuário/senha
  - nenhuma                      -> SSO pelo navegador (externalbrowser), como no Power BI. Não funciona no Docker.
SNOWFLAKE_AUTHENTICATOR força um autenticador específico.

Exportação agendada no Docker: ver docker/README.md (gera os JSON e grava na Planilha Google privada).
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
SAIDA = RAIZ / "src" / "data" / "sinais-snowflake.json"
SAIDA_ANEXO = RAIZ / "src" / "data" / "anexo-iv.json"
SAIDA_BACKLOG = RAIZ / "src" / "data" / "anexo-iv-backlog.json"
MUNICIPIOS = RAIZ / "src" / "data" / "municipios-pa.json"

DB, SCHEMA = "SB_ATENDIMENTO", "EQTL_PA"
T_RECLAMACAO = "RECLAMACAO_FECHADA"
T_ANEXO = "ANEXOIV_FECHADAS_BASE"
T_PENDENTES = "ANEXOIV_PENDENTES_BASE"

CAND_DATA = ["DATA_FIM_SERVICO", "DATA_FECHAMENTO", "DT_FECHAMENTO", "DATA_CONCLUSAO", "DATA_ENCERRAMENTO", "DATA_BAIXA",
             "DATA_EXECUCAO", "DATA_DA_NOTA", "DATA_NOTA", "DATA_ABERTURA", "DATA"]
CAND_MUNICIPIO = ["MUNICIPIO", "NOME_MUNICIPIO", "DESC_MUNICIPIO", "MUNICIPIO_UC", "CIDADE", "LOCALIDADE"]
CAND_SERVICO = ["DESCRICAO", "AGRUPAMENTO", "DESC_SERVICO", "DESCRICAO_SERVICO", "SERVICO", "TIPO_SERVICO", "COD_SERVICO"]
CAND_NOTA = ["NOTA", "NUM_NOTA", "NUMERO_NOTA", "ORDEM", "NUM_ORDEM"]
CAND_STATUS = ["STATUS_CCS", "STATUS_SISTEMA", "STATUS_USUARIO", "DESC_STATUS", "STATUS_NOTA", "STATUS"]
CAND_OBRA = ["POSSUI_OBRA", "FLAG_OBRA", "IND_OBRA", "COM_OBRA", "OBRA", "NUM_OBRA", "NUMERO_OBRA", "PEP", "ELEMENTO_PEP"]
CAND_PENDENCIA = ["PENDENCIA_MANUTENCAO", "TIPO_PENDENCIA", "DESC_PENDENCIA", "PENDENCIA", "MOTIVO_PENDENCIA"]
CAND_ATRASO = ["DIAS_ATRASO", "DIAS_FORA_PRAZO", "QTD_DIAS_ATRASO", "ATRASO"]
CAND_DATA_PRAZO = ["DATA_PRAZO", "DT_PRAZO", "PRAZO_REGULATORIO", "DATA_LIMITE", "DATA_VENCIMENTO", "DT_VENCIMENTO"]
CAND_VALOR = ["VALOR_COMPENSACAO", "VALOR_COMPENSADO", "VALOR_MULTA", "VLR_COMPENSACAO", "VALOR_CALCULADO", "VALOR"]
CAND_PRAZO = ["FP", "FORA_PRAZO", "FORA_DO_PRAZO", "IND_FORA_PRAZO", "DENTRO_PRAZO", "STATUS_PRAZO", "PRAZO"]


def chave(nome: str | None) -> str:
    """Mesma normalização do Radar (fxChave): maiúsculas, sem acento, espaços simples."""
    if not nome:
        return "NAO IDENTIFICADO"
    s = unicodedata.normalize("NFKD", str(nome)).encode("ascii", "ignore").decode()
    return " ".join(s.upper().replace("-", " ").split())


def conectar():
    import snowflake.connector  # noqa: PLC0415

    faltando = [v for v in ("SNOWFLAKE_ACCOUNT", "SNOWFLAKE_USER") if not os.getenv(v)]
    if faltando:
        sys.exit(f"Defina as variáveis de ambiente: {', '.join(faltando)}")
    params = {
        "account": os.environ["SNOWFLAKE_ACCOUNT"].replace(".snowflakecomputing.com", ""),
        "user": os.environ["SNOWFLAKE_USER"],
        "warehouse": os.getenv("SNOWFLAKE_WAREHOUSE", "WH_EQTLINFO"),
        "database": DB,
        "schema": SCHEMA,
    }
    if os.getenv("SNOWFLAKE_TOKEN"):
        auth = "PROGRAMMATIC_ACCESS_TOKEN"
    elif os.getenv("SNOWFLAKE_PRIVATE_KEY_FILE"):
        auth = "SNOWFLAKE_JWT"
    elif os.getenv("SNOWFLAKE_PASSWORD"):
        auth = "snowflake"
    else:
        auth = "externalbrowser"
    params["authenticator"] = os.getenv("SNOWFLAKE_AUTHENTICATOR") or auth
    if os.getenv("SNOWFLAKE_ROLE"):
        params["role"] = os.environ["SNOWFLAKE_ROLE"]
    autent = params["authenticator"].upper()
    if autent == "PROGRAMMATIC_ACCESS_TOKEN":
        params["token"] = os.environ["SNOWFLAKE_TOKEN"]
    elif autent == "SNOWFLAKE_JWT":
        params["private_key_file"] = os.environ["SNOWFLAKE_PRIVATE_KEY_FILE"]
        if os.getenv("SNOWFLAKE_PRIVATE_KEY_PASSPHRASE"):
            params["private_key_file_pwd"] = os.environ["SNOWFLAKE_PRIVATE_KEY_PASSPHRASE"]
    elif autent == "SNOWFLAKE":
        params["password"] = os.environ["SNOWFLAKE_PASSWORD"]
    return snowflake.connector.connect(**params)


def colunas(cur, tabela: str) -> list[str]:
    cur.execute(
        f"SELECT COLUMN_NAME FROM {DB}.INFORMATION_SCHEMA.COLUMNS "
        "WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s ORDER BY ORDINAL_POSITION",
        (SCHEMA, tabela),
    )
    return [r[0] for r in cur.fetchall()]


def escolher(disponiveis: list[str], preferida: str | None, candidatas: list[str], obrigatoria=True) -> str | None:
    if preferida:
        if preferida.upper() not in disponiveis:
            sys.exit(f"Coluna {preferida} não existe. Disponíveis: {', '.join(disponiveis)}")
        return preferida.upper()
    for c in candidatas:
        if c in disponiveis:
            return c
    if obrigatoria:
        sys.exit(f"Não encontrei nenhuma de {candidatas}. Disponíveis: {', '.join(disponiveis)}. Use os parâmetros --anexo-*.")
    return None


COLUNAS_BACKLOG = ["NOTA", "MUNICIPIO", "DESCRICAO", "DESCRICAO_2", "STATUS_CCS", "STATUS_PRAZO", "GERENCIA",
                   "TXT_MEDIDA_PENDENTE", "CONCLUSAO_DESEJADA", "INICIO_DESEJADO", "CARTEIRA", "AGE", "VALOR_MULTA", "VALOR_MULTA_MAIS_UM_DIA", "VALOR_MULTA_A_VENCER"]
# Obra = nota do grupo "Conexão com obras" (DESCRICAO_2). Não existe flag de obra na tabela.
GRUPO_OBRA = "CONEXAO COM OBRAS"
GERENCIA_MANUTENCAO = "MANUTENCAO"


def _num(v) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return 0.0 if x != x else x  # NaN -> 0


def _texto(v) -> str:
    return "" if v is None or (isinstance(v, float) and v != v) else str(v).strip()


def _data(v):
    t = _texto(v)[:10]
    try:
        return datetime.strptime(t, "%Y-%m-%d").date()
    except ValueError:
        return None


def linha_backlog(d: dict, hoje) -> dict:
    """Uma nota pendente de ANEXOIV_PENDENTES_BASE -> linha do JSON (sem dados do cliente).

    Fora do prazo: STATUS_PRAZO = 'FP'. Multa: VALOR_MULTA já vencida; se vier nulo, a projeção de +1 dia;
    se ainda a vencer (NP), VALOR_MULTA_A_VENCER. Dias de atraso: hoje − CONCLUSAO_DESEJADA (corridos)."""
    fora = _texto(d.get("STATUS_PRAZO")).upper() == "FP"
    prazo = _data(d.get("CONCLUSAO_DESEJADA"))
    abertura = _data(d.get("INICIO_DESEJADO"))
    valor = (_num(d.get("VALOR_MULTA")) or _num(d.get("VALOR_MULTA_MAIS_UM_DIA"))) if fora else _num(d.get("VALOR_MULTA_A_VENCER"))
    return {
        "nota": _texto(d.get("NOTA")),
        "municipio": chave(d.get("MUNICIPIO")),
        "servico": _texto(d.get("DESCRICAO")).capitalize() or "Não informado",
        "grupo": _texto(d.get("DESCRICAO_2")).capitalize() or "Não informado",
        "statusCcs": _texto(d.get("STATUS_CCS")).upper() or "—",
        "obra": chave(d.get("DESCRICAO_2")) == GRUPO_OBRA,
        "gerencia": _texto(d.get("GERENCIA")).capitalize() or "Não informada",
        "manutencao": chave(d.get("GERENCIA")) == GERENCIA_MANUTENCAO,
        "medida": _texto(d.get("TXT_MEDIDA_PENDENTE")) or None,
        "carteira": _texto(d.get("CARTEIRA")) or None,
        "giro": _texto(d.get("AGE")) or None,
        "abertura": abertura.isoformat() if abertura else None,
        "prazo": prazo.isoformat() if prazo else None,
        "diasAtraso": (hoje - prazo).days if prazo else 0,
        "foraPrazo": fora,
        "valorMulta": round(valor, 2),
    }


def exportar_backlog(cur, a) -> list[dict]:
    cur.execute(
        f"SELECT {', '.join(COLUNAS_BACKLOG)} FROM {DB}.{SCHEMA}.{T_PENDENTES} WHERE UPPER(REGIONAL) = %s",
        (a.regional.upper(),),
    )
    nomes = [c[0] for c in cur.description]
    hoje = datetime.now().date()
    return [linha_backlog(dict(zip(nomes, r)), hoje) for r in cur.fetchall()]


def _ler_xlsx(caminho: str) -> list[dict]:
    import openpyxl  # noqa: PLC0415

    ws = openpyxl.load_workbook(caminho, read_only=True).worksheets[0]
    linhas = ws.iter_rows(values_only=True)
    cab = [str(c).upper() for c in next(linhas)]
    return [dict(zip(cab, r)) for r in linhas]


def exportar_de_xlsx(a) -> None:
    """Modo offline: gera os JSON do Anexo IV a partir de exportações xlsx do Snowflake (mesma lógica do modo online)."""
    saida = Path(a.saida_dir) if a.saida_dir else SAIDA_BACKLOG.parent
    saida.mkdir(parents=True, exist_ok=True)
    reg = a.regional.upper()
    agora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if a.xlsx_pendentes:
        hoje = datetime.now().date()
        linhas = [linha_backlog(d, hoje) for d in _ler_xlsx(a.xlsx_pendentes) if _texto(d.get("REGIONAL")).upper() == reg]
        (saida / SAIDA_BACKLOG.name).write_text(
            json.dumps({"geradoEm": agora, "dataBase": hoje.isoformat(), "exemplo": False, "regional": reg, "linhas": linhas}, ensure_ascii=False), encoding="utf-8")
        print(f"OK: {saida / SAIDA_BACKLOG.name} · {len(linhas)} notas pendentes")
    if a.xlsx_fechadas:
        agreg: dict[tuple, list[set | int]] = {}
        for d in _ler_xlsx(a.xlsx_fechadas):
            if _texto(d.get("REGIONAL")).upper() != reg:
                continue
            mes = _texto(d.get("DATA_FIM_SERVICO"))[:7]
            k = (mes, chave(d.get("MUNICIPIO")), _texto(d.get("DESCRICAO")).capitalize() or "Não informado")
            item = agreg.setdefault(k, [set(), 0])
            item[0].add(_texto(d.get("NOTA")))
            item[1] += _texto(d.get("STATUS_PRAZO")).upper() == "FP"
        linhas = [{"mes": m, "municipio": mu, "servico": sv, "total": len(n), "foraPrazo": int(fp)} for (m, mu, sv), (n, fp) in sorted(agreg.items())]
        (saida / SAIDA_ANEXO.name).write_text(
            json.dumps({"geradoEm": agora, "exemplo": False, "linhas": linhas}, ensure_ascii=False), encoding="utf-8")
        print(f"OK: {saida / SAIDA_ANEXO.name} · {len(linhas)} linhas")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dias", type=int, default=180, help="janela de histórico (padrão 180)")
    ap.add_argument("--regional", default="SUL", help="regional exportada (padrão SUL: o MRE 360 trabalha só com a Regional Sul)")
    ap.add_argument("--mostrar-colunas", action="store_true")
    ap.add_argument("--anexo-data")
    ap.add_argument("--anexo-municipio")
    ap.add_argument("--anexo-prazo", help="coluna que indica fora do prazo (opcional)")
    ap.add_argument("--anexo-servico", help="coluna do tipo de serviço/agrupamento (opcional)")
    ap.add_argument("--xlsx-pendentes", help="modo offline: xlsx exportado de ANEXOIV_PENDENTES_BASE (não conecta ao Snowflake)")
    ap.add_argument("--xlsx-fechadas", help="modo offline: xlsx exportado de ANEXOIV_FECHADAS_BASE")
    ap.add_argument("--saida-dir", help="pasta de saída dos JSON (padrão src/data)")
    ap.add_argument("--csv-detalhe", help="opcional: grava também um CSV local com as contagens")
    a = ap.parse_args()

    if a.xlsx_pendentes or a.xlsx_fechadas:
        exportar_de_xlsx(a)
        return

    global SAIDA, SAIDA_ANEXO, SAIDA_BACKLOG  # noqa: PLW0603
    if a.saida_dir:
        pasta = Path(a.saida_dir).resolve()
        pasta.mkdir(parents=True, exist_ok=True)
        SAIDA, SAIDA_ANEXO, SAIDA_BACKLOG = pasta / SAIDA.name, pasta / SAIDA_ANEXO.name, pasta / SAIDA_BACKLOG.name

    con = conectar()
    cur = con.cursor()
    try:
        col_rec, col_anx, col_pen = colunas(cur, T_RECLAMACAO), colunas(cur, T_ANEXO), colunas(cur, T_PENDENTES)
        if a.mostrar_colunas:
            print(f"{T_RECLAMACAO}:\n  " + ", ".join(col_rec))
            print(f"{T_ANEXO}:\n  " + ", ".join(col_anx))
            print(f"{T_PENDENTES}:\n  " + ", ".join(col_pen))
            return

        # Só os municípios da regional (lista do Radar, municipios_pa.csv). Os demais ficam de fora do arquivo.
        validos = {m["chave"] for m in json.loads(MUNICIPIOS.read_text(encoding="utf-8")) if m["regional"] == a.regional.upper()}
        dados: dict[str, dict[str, int]] = {}

        def soma(mun, campo, n):
            k = chave(mun)
            if k not in validos:
                return
            dados.setdefault(k, {"reclamacoes": 0, "grandesClientes": 0, "anexoIV": 0, "anexoIVForaPrazo": 0})[campo] += int(n)

        # 1) Reclamações fechadas
        cur.execute(
            f"""
            SELECT MUNICIPIO,
                   IFF(UPPER(TRIM(COALESCE(TIPO_DE_NOTA,''))) = 'MG'
                       OR UPPER(TRIM(COALESCE(GRUPO_TENSAO,''))) = 'A'
                       OR TRIM(COALESCE(CARTEIRA,'')) <> '', 'GC', 'REC') AS TIPO,
                   COUNT(DISTINCT NOTA)
            FROM {DB}.{SCHEMA}.{T_RECLAMACAO}
            WHERE DATA_DA_NOTA >= DATEADD(DAY, -%s, CURRENT_DATE())
              AND COALESCE(STATUS_NOTA_02, '') <> 'CANC'
              AND COALESCE(GRUPO_DE_CODIGOS, '') <> 'NIVTAMOS'
            GROUP BY 1, 2
            """,
            (a.dias,),
        )
        for mun, tipo, n in cur.fetchall():
            soma(mun, "grandesClientes" if tipo == "GC" else "reclamacoes", n)

        # 2) Anexo IV — serviços fechados
        c_data = escolher(col_anx, a.anexo_data, CAND_DATA)
        c_mun = escolher(col_anx, a.anexo_municipio, CAND_MUNICIPIO)
        c_fp = escolher(col_anx, a.anexo_prazo, CAND_PRAZO, obrigatoria=False)
        c_id = "NOTA" if "NOTA" in col_anx else None
        contar = f"COUNT(DISTINCT {c_id})" if c_id else "COUNT(*)"
        fora = (
            f"COUNT_IF(UPPER(TRIM(TO_VARCHAR({c_fp}))) IN ('1','S','SIM','TRUE','FP','FORA','FORA DO PRAZO'))"
            if c_fp and c_fp != "DENTRO_PRAZO"
            else (f"COUNT_IF(UPPER(TRIM(TO_VARCHAR({c_fp}))) IN ('0','N','NAO','NÃO','FALSE'))" if c_fp else "0")
        )
        print(f"Anexo IV: data={c_data} município={c_mun} prazo={c_fp or '-'}")
        cur.execute(
            f"""
            SELECT {c_mun}, {contar}, {fora}
            FROM {DB}.{SCHEMA}.{T_ANEXO}
            WHERE {c_data} >= DATEADD(DAY, -%s, CURRENT_DATE())
            GROUP BY 1
            """,
            (a.dias,),
        )
        for mun, n, nfp in cur.fetchall():
            soma(mun, "anexoIV", n)
            soma(mun, "anexoIVForaPrazo", nfp or 0)

        # 3) Detalhe para o dashboard de Anexo IV: mês × município × serviço
        c_serv = escolher(col_anx, a.anexo_servico, CAND_SERVICO, obrigatoria=False)
        serv_expr = f"COALESCE(TO_VARCHAR({c_serv}), 'Não informado')" if c_serv else "'Todos os serviços'"
        cur.execute(
            f"""
            SELECT TO_CHAR({c_data}, 'YYYY-MM') AS MES, {c_mun}, {serv_expr}, {contar}, {fora}
            FROM {DB}.{SCHEMA}.{T_ANEXO}
            WHERE {c_data} >= DATEADD(DAY, -%s, CURRENT_DATE())
            GROUP BY 1, 2, 3
            """,
            (a.dias,),
        )
        linhas_anexo = []
        for mes, mun, serv, n, nfp in cur.fetchall():
            k = chave(mun)
            if k not in validos:
                continue
            linhas_anexo.append({"mes": mes, "municipio": k,
                                 "servico": str(serv).strip().title() if serv else "Não informado",
                                 "total": int(n), "foraPrazo": int(nfp or 0)})

        # 4) Backlog: serviços pendentes (ANEXOIV_PENDENTES_BASE), uma linha por nota
        linhas_backlog = exportar_backlog(cur, a)
    finally:
        cur.close()
        con.close()

    saida = {
        "geradoEm": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "regional": a.regional.upper(),
        "dias": a.dias,
        "municipios": dict(sorted(dados.items())),
    }
    SAIDA.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
    SAIDA_ANEXO.write_text(
        json.dumps({"geradoEm": saida["geradoEm"], "exemplo": False, "dias": a.dias, "linhas": linhas_anexo}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"OK: {SAIDA_ANEXO} · {len(linhas_anexo)} linhas")
    SAIDA_BACKLOG.write_text(
        json.dumps({"geradoEm": saida["geradoEm"], "dataBase": datetime.now().date().isoformat(), "exemplo": False, "regional": a.regional.upper(), "linhas": linhas_backlog},
                   ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"OK: {SAIDA_BACKLOG} · {len(linhas_backlog)} notas pendentes")
    tot = {k: sum(v[k] for v in dados.values()) for k in ("reclamacoes", "grandesClientes", "anexoIV", "anexoIVForaPrazo")}
    print(f"OK: {SAIDA} · {len(dados)} municípios · {tot}")

    if a.csv_detalhe:
        with open(a.csv_detalhe, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["MUNICIPIO_CHAVE", *tot.keys()])
            for k, v in dados.items():
                w.writerow([k, *v.values()])


if __name__ == "__main__":
    main()
