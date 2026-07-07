# =========================================================
# Resolve Rádio — Backend (Node 20 + Prisma)
# =========================================================
FROM node:20-alpine

WORKDIR /app

# Prisma precisa do OpenSSL para o engine funcionar no Alpine (musl).
RUN apk add --no-cache openssl libc6-compat

# Instala dependências primeiro (melhor cache de build).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

# Gera o Prisma Client a partir do schema.
COPY prisma ./prisma
RUN npx prisma generate

# Copia o restante do código.
COPY . .

# Pasta onde os áudios enviados serão gravados (montada como volume).
RUN mkdir -p /app/audios

EXPOSE 3000

# O comando real (migrate deploy + start) é definido no docker-compose.
CMD ["node", "src/servidor.js"]
