#!/bin/sh
# Loop do container: exporta do Snowflake (Regional Sul), envia à Planilha Google e dorme INTERVALO_HORAS.
set -u
INTERVALO_HORAS="${INTERVALO_HORAS:-3}"
SAIDA=/tmp/saida

rodar() {
  echo "== $(date '+%d/%m/%Y %H:%M') · exportando do Snowflake (Regional ${REGIONAL:-SUL}, ${DIAS:-180} dias)"
  rm -rf "$SAIDA"
  python /app/scripts/exportar_snowflake.py --regional "${REGIONAL:-SUL}" --dias "${DIAS:-180}" --saida-dir "$SAIDA" \
    && python /app/scripts/enviar_planilha.py --pasta "$SAIDA"
}

while true; do
  if rodar; then
    echo "== concluído"
    status=0
  else
    echo "== FALHOU (os dados anteriores continuam no site). Nova tentativa no próximo ciclo."
    status=1
  fi
  rm -rf "$SAIDA"
  [ "${UMA_VEZ:-0}" = "1" ] && exit "$status"
  echo "== próxima exportação em ${INTERVALO_HORAS} h"
  sleep "$(awk "BEGIN { print int(${INTERVALO_HORAS} * 3600) }")"
done
