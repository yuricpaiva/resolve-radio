#!/usr/bin/env bash
# =========================================================
# Resolve Rádio — gera um .env com segredos aleatórios seguros.
# Uso (na VPS, na raiz do projeto):  bash deploy/gerar-env.sh
# Não sobrescreve um .env já existente.
#
# Você pode passar domínio e e-mail como argumentos:
#   bash deploy/gerar-env.sh radio.suaempresa.com.br voce@empresa.com
# =========================================================
set -e
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo "Já existe um .env — não vou sobrescrever. Edite manualmente se precisar."
  exit 0
fi

DOMINIO_ARG="${1:-radio.suaempresa.com.br}"
EMAIL_ARG="${2:-admin@${DOMINIO_ARG#radio.}}"

seg() { openssl rand -hex 32; }
senha() { openssl rand -base64 24 | tr -d '/+=' | cut -c1-24; }

ADMIN_PWD="$(senha)"

cat > .env <<EOF
# Gerado automaticamente em $(date)

# ---- Domínio e HTTPS ----
DOMINIO=${DOMINIO_ARG}
EMAIL_SSL=${EMAIL_ARG}

# ---- Banco de dados ----
DB_USER=resolve
DB_PASSWORD=$(senha)
DB_NAME=resolve_radio

# ---- Segredos JWT ----
JWT_SECRET=$(seg)
JWT_SECRET_ADMIN=$(seg)

# ---- Monitoramento ----
OFFLINE_APOS_MINUTOS=3

# ---- Admin inicial (ALTERE a senha após o primeiro acesso) ----
ADMIN_EMAIL=admin@${DOMINIO_ARG#radio.}
ADMIN_SENHA=${ADMIN_PWD}
ADMIN_NOME=Administrador
EOF

echo "✓ .env criado com segredos aleatórios."
echo "  Domínio:  ${DOMINIO_ARG}"
echo "  Guarde as credenciais de admin:"
grep -E 'ADMIN_EMAIL|ADMIN_SENHA' .env | sed 's/^/    /'
