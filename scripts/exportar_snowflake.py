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
Depois: git add src/data/sinais-snowflake.json && git commit -m "Atualiza sinais Snowflake" && git push
(a Vercel publica sozinha).

Uso (no computador com acesso ao Snowflake):
    pip install snowflake-connector-python
    set SNOWFLAKE_ACCOUNT=<conta>            (ex.: o mesmo servidor do BI_FATOR_X_IASC, sem ".snowflakecomputing.com")
    set SNOWFLAKE_USER=<seu e-mail corporativo>
    set SNOWFLAKE_WAREHOUSE=WH_EQTLINFO
    python scripts/exportar_snowflake.py --dias 180
    python scripts/exportar_snowflake.py --mostrar-colunas     (lista as colunas das duas tabelas)

Autenticação: SSO pelo navegador (externalbrowser), como no Power BI.
Para usuário/senha, defina SNOWFLAKE_AUTHENTICATOR=snowflake e SNOWFLAKE_PASSWORD.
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

CAND_DATA = ["DATA_FECHAMENTO", "DT_FECHAMENTO", "DATA_CONCLUSAO", "DATA_ENCERRAMENTO", "DATA_BAIXA",
             "DATA_EXECUCAO", "DATA_DA_NOTA", "DATA_NOTA", "DATA_ABERTURA", "DATA"]
CAND_MUNICIPIO = ["MUNICIPIO", "NOME_MUNICIPIO", "DESC_MUNICIPIO", "MUNICIPIO_UC", "CIDADE", "LOCALIDADE"]
CAND_SERVICO = ["AGRUP_FATOR_X", "AGRUPAMENTO", "DESC_SERVICO", "DESCRICAO_SERVICO", "SERVICO", "TIPO_SERVICO", "COD_SERVICO"]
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
        "authenticator": os.getenv("SNOWFLAKE_AUTHENTICATOR", "externalbrowser"),
    }
    if os.getenv("SNOWFLAKE_ROLE"):
        params["role"] = os.environ["SNOWFLAKE_ROLE"]
    if params["authenticator"] == "snowflake":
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


def exportar_backlog(cur, col: list[str], validos: set[str], a) -> list[dict]:
    """Backlog do Anexo IV. Detecta as colunas; ajuste com --backlog-* se a detecção errar."""
    c_nota = escolher(col, None, CAND_NOTA, obrigatoria=False)
    c_mun = escolher(col, a.anexo_municipio, CAND_MUNICIPIO)
    c_serv = escolher(col, a.anexo_servico, ["DESC_CODIGO_SERVICO", *CAND_SERVICO], obrigatoria=False)
    c_status = escolher(col, a.backlog_status, CAND_STATUS, obrigatoria=False)
    c_obra = escolher(col, a.backlog_obra, CAND_OBRA, obrigatoria=False)
    c_pend = escolher(col, a.backlog_pendencia, CAND_PENDENCIA, obrigatoria=False)
    c_atraso = escolher(col, a.backlog_atraso, CAND_ATRASO, obrigatoria=False)
    c_prazo = None if c_atraso else escolher(col, a.backlog_prazo, CAND_DATA_PRAZO, obrigatoria=False)
    c_valor = escolher(col, a.backlog_valor, CAND_VALOR, obrigatoria=False)
    print(f"Backlog: nota={c_nota} município={c_mun} serviço={c_serv} status={c_status} obra={c_obra} "
          f"pendência={c_pend} atraso={c_atraso or c_prazo} valor={c_valor}")

    txt = lambda c, padrao: f"COALESCE(NULLIF(TRIM(TO_VARCHAR({c})), ''), '{padrao}')" if c else f"'{padrao}'"  # noqa: E731
    if c_atraso:
        atraso = f"COALESCE(TRY_TO_NUMBER(TO_VARCHAR({c_atraso})), 0)"
    elif c_prazo:
        atraso = f"DATEDIFF(DAY, TRY_TO_DATE(TO_VARCHAR({c_prazo})), CURRENT_DATE())"
    else:
        atraso = "0"
    # Obra: flag (S/1/SIM/TRUE) ou coluna de número da obra preenchida
    obra = (
        f"IFF(UPPER(TRIM(COALESCE(TO_VARCHAR({c_obra}), ''))) IN ('', '0', 'N', 'NAO', 'NÃO', 'FALSE', '-'), 0, 1)"
        if c_obra else "0"
    )
    cur.execute(
        f"""
        SELECT {txt(c_nota, '-') if c_nota else 'NULL'}, {c_mun}, {txt(c_serv, 'Não informado')}, {txt(c_status, 'Não informado')},
               {obra}, {f"NULLIF(TRIM(TO_VARCHAR({c_pend})), '')" if c_pend else 'NULL'}, {atraso},
               {f"COALESCE(TRY_TO_DOUBLE(TO_VARCHAR({c_valor})), 0)" if c_valor else '0'}
        FROM {DB}.{SCHEMA}.{T_PENDENTES}
        """
    )
    linhas = []
    for i, (nota, mun, serv, status, ob, pend, dias, valor) in enumerate(cur.fetchall()):
        k = chave(mun)
        if k not in validos:
            continue
        linhas.append({
            "nota": str(nota) if nota else f"#{i + 1}",
            "municipio": k,
            "servico": str(serv).strip().title(),
            "statusCcs": str(status).strip().capitalize(),
            "obra": bool(ob),
            "pendencia": str(pend).strip().capitalize() if pend else None,
            "diasAtraso": int(dias or 0),
            "valorMulta": round(float(valor or 0), 2),
        })
    return linhas


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dias", type=int, default=180, help="janela de histórico (padrão 180)")
    ap.add_argument("--regional", default="SUL", help="regional exportada (padrão SUL: o MRE 360 trabalha só com a Regional Sul)")
    ap.add_argument("--mostrar-colunas", action="store_true")
    ap.add_argument("--anexo-data")
    ap.add_argument("--anexo-municipio")
    ap.add_argument("--anexo-prazo", help="coluna que indica fora do prazo (opcional)")
    ap.add_argument("--anexo-servico", help="coluna do tipo de serviço/agrupamento (opcional)")
    ap.add_argument("--backlog-status", help="coluna do status CCS em ANEXOIV_PENDENTES_BASE")
    ap.add_argument("--backlog-obra", help="coluna que indica obra (flag ou número da obra)")
    ap.add_argument("--backlog-pendencia", help="coluna da pendência de manutenção")
    ap.add_argument("--backlog-atraso", help="coluna de dias de atraso (ou use --backlog-prazo)")
    ap.add_argument("--backlog-prazo", help="coluna da data limite (calcula os dias de atraso)")
    ap.add_argument("--backlog-valor", help="coluna do valor da multa/compensação")
    ap.add_argument("--csv-detalhe", help="opcional: grava também um CSV local com as contagens")
    a = ap.parse_args()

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
        linhas_backlog = exportar_backlog(cur, col_pen, validos, a)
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
    print(f"OK: {SAIDA_ANEXO.relative_to(RAIZ)} · {len(linhas_anexo)} linhas")
    SAIDA_BACKLOG.write_text(
        json.dumps({"geradoEm": saida["geradoEm"], "exemplo": False, "regional": a.regional.upper(), "linhas": linhas_backlog},
                   ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"OK: {SAIDA_BACKLOG.relative_to(RAIZ)} · {len(linhas_backlog)} notas pendentes")
    tot = {k: sum(v[k] for v in dados.values()) for k in ("reclamacoes", "grandesClientes", "anexoIV", "anexoIVForaPrazo")}
    print(f"OK: {SAIDA.relative_to(RAIZ)} · {len(dados)} municípios · {tot}")

    if a.csv_detalhe:
        with open(a.csv_detalhe, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["MUNICIPIO_CHAVE", *tot.keys()])
            for k, v in dados.items():
                w.writerow([k, *v.values()])


if __name__ == "__main__":
    main()
