# syntax=docker/dockerfile:1

# --- Etapa 1: compilar. Las pruebas, el lint y los escaneos ya corrieron en el CI. ---
FROM node:24-alpine AS construccion
WORKDIR /construccion
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# `prebuild` genera los tipos del API desde openapi/inventory-api.yaml
RUN npm run build

# --- Etapa 2: servir. Solo nginx sin privilegios (usuario 101, puerto 8080) y los estáticos. ---
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=construccion /construccion/dist/erre-web/browser /usr/share/nginx/html
# config.json lo monta el cluster (ConfigMap); el de la imagen es el de desarrollo local
USER 101
EXPOSE 8080
