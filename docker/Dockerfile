# Exportador agendado do MRE 360: Snowflake -> JSON (Regional Sul) -> Planilha Google privada.
# Build a partir da raiz do repositório (ver compose.yml).
FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 TZ=America/Belem
RUN pip install --no-cache-dir "snowflake-connector-python==4.8.1" "gspread==6.2.1"

WORKDIR /app
COPY scripts/exportar_snowflake.py scripts/enviar_planilha.py scripts/
COPY src/data/municipios-pa.json src/data/
COPY docker/executar.sh docker/
RUN useradd --create-home exportador && chmod +x docker/executar.sh
USER exportador

CMD ["/app/docker/executar.sh"]
