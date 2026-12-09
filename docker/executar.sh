#!/bin/sh
# Loop do container: exporta do Snowflake (Regional Sul), grava na Planilha Google e repete todo dia.
# Roda uma vez ao iniciar e depois diariamente no HORARIO (padrão 06:00, horário de Belém).
# Se INTERVALO_HORAS estiver definido, usa esse intervalo fixo no lugar do horário diário.
set -u
HORARIO="${HORARIO:-06:00}"
SAIDA=/tmp/saida

rodar() {
  echo "== $(date '+%d/%m/%Y %H:%M') · exportando do Snowflake (Regional ${REGIONAL:-SUL}, ${DIAS:-180} dias)"
  rm -rf "$SAIDA"
  python /app/scripts/exportar_snowflake.py --regional "${REGIONAL:-SUL}" --dias "${DIAS:-180}" --saida-dir "$SAIDA" \
    && python /app/scripts/enviar_planilha.py --pasta "$SAIDA"
}

segundos_ate_proxima() {
  if [ -n "${INTERVALO_HORAS:-}" ]; then
    awk "BEGIN { print int(${INTERVALO_HORAS} * 3600) }"
    return
  fi
  agora=$(date +%s)
  alvo=$(date -d "today ${HORARIO}" +%s)
  [ "$alvo" -le "$agora" ] && alvo=$(date -d "tomorrow ${HORARIO}" +%s)
  echo $((alvo - agora))
}

while true; do
  if rodar; then
    echo "== concluído"
    status=0
  else
    echo "== FALHOU (os dados anteriores continuam na planilha e no site). Nova tentativa na próxima rodada."
    status=1
  fi
  rm -rf "$SAIDA"
  [ "${UMA_VEZ:-0}" = "1" ] && exit "$status"
  espera=$(segundos_ate_proxima)
  echo "== próxima exportação: $(date -d "@$(( $(date +%s) + espera ))" '+%d/%m/%Y %H:%M')"
  sleep "$espera"
done
