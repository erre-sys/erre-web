# syntax=docker/dockerfile:1

# --- Etapa 1: compilar. Las pruebas, el lint y los escaneos ya corrieron en el CI. ---
FROM node:24-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5 AS construccion
WORKDIR /construccion
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# `prebuild` genera los tipos del API desde openapi/inventory-api.yaml
RUN npm run build

# --- Etapa 2: servir. Solo nginx sin privilegios (usuario 101, puerto 8080) y los estáticos. ---
FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=construccion /construccion/dist/erre-web/browser /usr/share/nginx/html
# config.json lo monta el cluster (ConfigMap); el de la imagen es el de desarrollo local
USER 101
EXPOSE 8080
