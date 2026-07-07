# =========================================================
# Resolve Rádio — Front (Nginx)
# Multi-stage: compila o painel React e empacota junto com o
# player da loja num Nginx que também faz proxy de /api.
# Contexto de build: raiz do projeto.
# =========================================================

# ---------- Estágio 1: build do painel React ----------
FROM node:20-alpine AS build-admin
WORKDIR /admin
COPY painel-admin/package.json painel-admin/package-lock.json* ./
RUN npm install
COPY painel-admin/ ./
RUN npm run build

# ---------- Estágio 2: Nginx servindo tudo ----------
FROM nginx:1.27-alpine

# Player da loja (arquivos estáticos) → raiz "/"
COPY player-loja/ /usr/share/nginx/html/

# Painel administrativo (build do React) → "/admin"
COPY --from=build-admin /admin/dist/ /usr/share/nginx/html/admin/

# Configuração do Nginx (proxy /api, /audios e SPA do admin).
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
