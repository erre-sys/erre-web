# erre-web

Aplicación web (backoffice ERP) de **erre**: la interfaz del personal del negocio para inventario, compras, recetas y ventas. Es una SPA en **Angular** con **PrimeNG**, que inicia sesión con **Keycloak** (realm `erre`, client `erre-web`) y consume las APIs de los microservicios.

Diseño: discovery del sistema nuevo y ADR en `erre-infra`.

## Flujo de trabajo
Gitflow: ramas `feature/*` → PR con **squash** a `develop`; `release/*` y `hotfix/*` → PR con **merge commit** a `main`. Títulos de PR con *Conventional Commits* (`feat:`, `fix:`, `docs:`…).

## Licencia
[AGPL-3.0](LICENSE).
