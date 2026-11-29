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
# mainline: la rama estable de la imagen se quedó en nginx 1.30.6 con CVE críticos sin reconstruir;
# mainline (1.31.x) ya trae las correcciones. nginx recomienda mainline también para producción.
FROM nginxinc/nginx-unprivileged:mainline-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
# Parches de Alpine publicados después de la imagen base (curl, zlib, musl…). nginx no se toca:
# viene del repositorio de nginx.org, que la imagen no deja configurado.
USER root
RUN apk upgrade --no-cache
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=construccion /construccion/dist/erre-web/browser /usr/share/nginx/html
# config.json lo monta el cluster (ConfigMap); el de la imagen es el de desarrollo local
USER 101
EXPOSE 8080
