#!/usr/bin/env bash
# =========================================================
# Sobe (ou atualiza) o Resolve Rádio na VPS.
# Uso (na raiz do projeto):  bash deploy/subir.sh
# Requer: Docker + Docker Compose v2.
# =========================================================
set -e
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Arquivo .env não encontrado. Rode antes: bash deploy/gerar-env.sh"
  exit 1
fi

# Lê o domínio do .env só para exibir os links ao final.
DOMINIO="$(grep -E '^DOMINIO=' .env | cut -d= -f2-)"

echo ">> Construindo e subindo os containers..."
docker compose up -d --build

echo
echo ">> Status:"
docker compose ps

echo
echo "✓ Pronto. Acesse:"
if [[ "$DOMINIO" == :* ]]; then
  echo "   Player:  http://SEU-IP${DOMINIO}/"
  echo "   Painel:  http://SEU-IP${DOMINIO}/admin"
else
  echo "   Player:  https://${DOMINIO}/"
  echo "   Painel:  https://${DOMINIO}/admin"
fi
echo
echo "Logs em tempo real:  docker compose logs -f radio_api"
echo "Logs do proxy/SSL:   docker compose logs -f radio_proxy"
