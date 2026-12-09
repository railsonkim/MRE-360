# Exportador agendado do MRE 360: Snowflake -> JSON (Regional Sul) -> Vercel Blob privado.
# Build a partir da raiz do repositório (ver compose.yml).

FROM node:22-bookworm-slim AS node
WORKDIR /node
COPY docker/package.json docker/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 TZ=America/Belem
RUN pip install --no-cache-dir "snowflake-connector-python==4.8.1"
COPY --from=node /usr/local/bin/node /usr/local/bin/node

WORKDIR /app
COPY --from=node /node/node_modules docker/node_modules
COPY scripts/exportar_snowflake.py scripts/
COPY src/data/municipios-pa.json src/data/
COPY docker/enviar-blob.mjs docker/executar.sh docker/
RUN useradd --create-home exportador && chmod +x docker/executar.sh
USER exportador

CMD ["/app/docker/executar.sh"]
