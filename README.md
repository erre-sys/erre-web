# erre-web

Aplicación web (backoffice ERP) de **erre**: la interfaz del personal del negocio para inventario, compras, recetas y ventas. Es una SPA en **Angular** con **NG-ZORRO** (Ant Design, MIT), que inicia sesión con **Keycloak** (realm `erre`, client `erre-web`) y consume las APIs de los microservicios.

Diseño: discovery del sistema nuevo y ADR en `erre-infra`.

## Requisitos

- **Node 24** (`.nvmrc`): `nvm use`.
- Acceso al cluster de dev (`~/.kube/kube-dev-01.yaml`) para hablar con el inventario.

## Comandos

| Para qué                                  | Comando                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------- |
| Instalar dependencias (exactas)           | `npm ci`                                                                  |
| Levantar en local (http://localhost:4200) | `npm start`                                                               |
| Pruebas                                   | `npm test`                                                                |
| Lint y formato                            | `npm run lint` · `npm run format:check` (`npm run format` corrige)        |
| Build de producción                       | `npm run build`                                                           |
| Regenerar los tipos del API               | `npm run api:generate` (lo hacen solos `start`, `test`, `lint` y `build`) |

## Probar en local contra el inventario del cluster

El front llama al API en `/api/v1/inventario`, igual que en el cluster. En local, el proxy de Angular (`proxy.conf.json`) quita ese prefijo y lo envía a `localhost:8080`, que es un `port-forward` al servicio:

```bash
export KUBECONFIG=~/.kube/kube-dev-01.yaml
kubectl -n erre-dev get svc                                  # nombre y puerto del inventario
kubectl -n erre-dev port-forward svc/<servicio> 8080:<puerto>  # en otra terminal, y déjala abierta
npm start
```

El login es el de Keycloak. El client `erre-web` debe aceptar `http://localhost:4200/*` como redirección.

## Cómo está armado

- **Marca del negocio** (ADR 0032): al arrancar se pide `GET /brand` a `erre-negocio` y se aplican el color principal (con sus tonos), el secundario (encabezado y menú), el terciario (etiquetas), el nombre del encabezado y el de la pestaña. Si no responde en 2 segundos, queda la marca de erre. El ADMIN la cambia en **Ajustes → Marca**.
- **Configuración en tiempo de ejecución** (`public/config.json`): emisor de Keycloak, client y rutas de las APIs. Se lee antes de arrancar; la misma imagen sirve para cualquier entorno o negocio, solo cambia este archivo.
- **Login**: OIDC con _authorization code_ y PKCE (`angular-oauth2-oidc`). El token solo se envía a las APIs de erre.
- **Contratos de las APIs**: `openapi/inventory-api.yaml` es copia del contrato de `erre-inventario`, y `openapi/business-api.yaml` del de `erre-negocio`. Los **tipos** de TypeScript se generan desde ellos (`@hey-api/openapi-ts`) y nunca se editan a mano; las llamadas son servicios de Angular con `HttpClient`.
- **Componentes y tema**: NG-ZORRO (Ant Design, licencia MIT) con variables CSS, colores propios (`src/app/core/theme`) y textos en español. Los íconos se registran explícitamente: solo los usados van al bundle y ninguno se baja de un CDN.

## Flujo de trabajo

Gitflow: ramas `feature/*` → PR con **squash** a `develop`; `release/*` y `hotfix/*` → PR con **merge commit** a `main`. Títulos de PR con _Conventional Commits_ (`feat:`, `fix:`, `docs:`…).

## Licencia

[AGPL-3.0](LICENSE).
