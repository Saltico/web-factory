# AGENTS.md

## Overview

- Harness (Claude Code) que genera sitios web estáticos Astro para clientes. Idioma del proyecto: español.
- Layout de workspace: este repo (`web-factory/`) y cada proyecto cliente generado son repositorios INDEPENDIENTES y hermanos en el mismo workspace. Todo archivo generado vive en el proyecto cliente; el harness solo contiene herramientas y guías.

## Pipeline

- Entrada: comando `/new-client <descripción del negocio>` → agente `00-orchestrator` (default).
- Flujo Fase 1 (demo estática): intake (grill-me si falta info) → `01-architect` configura proyecto + genera+valida `site-spec.json` → GATE de aprobación explícita → stamp `meta.approvedAt` → `02-astro-builder` construye → `03-seo-auditor` audita → `04-deployer-ejector` publica demo estática en GitHub Pages.
- Flujo Fase 2 (Keystatic CMS): tras aprobación del demo estática → `02-astro-builder` añade colecciones Keystatic → `03-seo-auditor` audita → `04-deployer-ejector` redeploya demo con CMS en GitHub Pages → aprobación del cliente.
- Fase 3 (producción): tras aprobación del CMS → `04-deployer-ejector` ejecta rastros del harness y despliega a Hostinger vía MCP (`https://mcp.hostinger.com`, OAuth en navegador la primera vez) o al hosting acordado.
- Flujo alternativo: comando `/migrate <ruta-o-URL-HTML>` → `05-migrator` analiza HTML → genera `site-spec.json` + documenta APIs en `apis.md` si existen → GATE de aprobación → stamp `meta.approvedAt` → `02-astro-builder` → `03-seo-auditor` → `04-deployer-ejector` (Fase 1 → Fase 2 → Fase 3).

- Flujo de prospección (sin interacción, lo usa Prospector): `/lead-spec <brief.json>` → valida el brief (datos del negocio + copia del perfil, lo arma Prospector) → `01-architect` en modo prospección genera `site-spec.json` con `meta.prospectDemo` y `meta.assumptions` en `LEADS_DIR/<slug>` (por defecto `../leads/<slug>`) → **una persona revisa y aprueba** con `approve-spec.mjs` → `/lead-build <proyecto> [--local]` → builder (reglas de demo: noindex, sin assets de terceros, franja "Propuesta de diseño") → auditor → solo Fase 1 en GitHub Pages (`DEMOS_GITHUB_ORG`) o nada con `--local`.

## Herramientas clave

- `harness/config/template.json`: repo GitHub + rama de la plantilla Astro versionada. El desarrollador mantiene la rama actualizada; el harness siempre consume la rama indicada.
- `node harness/scripts/clone-template.mjs <target-dir>`: clona la plantilla (depth 1), borra `.git` y copia el schema al proyecto. Soporta `--force` para limpiar directorio existente.
- `node harness/scripts/validate-spec.mjs <project>/site-spec.json`: valida contra el schema (ajv), imprime resumen con contacto, analytics, aprobación, y bloque "APPROVAL REQUIRED". Detecta drift entre el schema local del proyecto y el del harness.
- `harness/schemas/site-spec.schema.json`: guía del contrato de datos; se copia a cada proyecto generado (donde vive el spec real).
- `harness/schemas/brief.schema.json`: contrato de entrada de `/lead-spec`. El harness no guarda perfiles de rubro ni datos de negocios: quien invoca (Prospector u operador) arma el brief con los datos del negocio, una copia del perfil y, opcionalmente, las paletas y tipografías a evitar (`avoid`, preferencia suave que solo desempata).
- `node harness/scripts/validate-brief.mjs <brief.json>`: valida un brief e imprime `projectDir`. Con `--profile <archivo>` valida solo un perfil (lo usa Prospector para revisar los suyos).
- `node harness/scripts/approve-spec.mjs <spec> --yes`: estampa `meta.approvedAt`. **Solo uso humano** (operador o botón "Aprobar spec"); ningún agente lo ejecuta.
- `node harness/scripts/add-module.mjs <proyecto> <id>... | --from-spec | --list`: instala módulos de la plantilla (`registry.json` de astro-template, formato shadcn: agenda `booking`, etc.) en el proyecto; `--from <carpeta>` lee una copia local de la plantilla. Los módulos no son ramas: viven en `modules/` del repo de la plantilla y `clone-template.mjs` los quita del proyecto junto con el catálogo `/catalogo`.
- `node harness/scripts/check-demo.mjs <proyecto>`: revisa `dist/` y falla si hay URLs a `localhost` (en la demo publicada dejan secciones vacías). Obligatorio antes de dar por terminado un build o publicarlo.
- `node harness/scripts/fetch-stock.mjs --brief <brief.json> | --rubro <id> --query "<q>"`: asegura la biblioteca de fotos libres del rubro en `MEDIA_LIBRARY_DIR/<rubro>/` (por defecto `../media-library/`, FUERA del harness). Si hay menos de `profile.stockPhotos.min` (default 12), busca con las APIs oficiales de Pexels y Pixabay (`PEXELS_API_KEY`, `PIXABAY_API_KEY`; nunca scraping) usando `profile.stockPhotos.queries`, descarga y registra fuente, autor y licencia (`index.json`, `CREDITS.md`). Sin claves avisa y no frena el flujo. El builder elige de ahí las fotos de las demos.
- `harness/guidelines/seo-gtm-standards.md`: checklist del auditor SEO.
- `harness/template-contract.md`: contrato que debe cumplir la plantilla Astro del repo versionado.
- `.claude/skills/`: skills del proyecto (`astro`, `impeccable`, `keystatic-astro`, `grill-me`).

## Convenciones

- `site-spec.json` y `site-spec.schema.json` viven en la raíz del proyecto cliente, NUNCA en el harness.
- Los datos del cliente (email, teléfono, analytics IDs, etc.) se almacenan como variables de entorno en el proyecto Astro (`.env`), NUNCA en el harness. El harness solo sirve de guía, instructor y revisor.
- Assets: la plantilla no trae fotos; en las demos se usan fotos libres de la biblioteca del rubro (`fetch-stock.mjs`, fuera del harness), optimizadas por `astro:assets` (.avif/.webp), y el cliente las reemplaza por las suyas. Imágenes de diseño dadas como URL se descargan y localizan en build; contenido externo genuino (embeds) se queda como URL https.
- Dependencias del tooling del harness: `cd harness && npm install` (ajv, ajv-formats). Tests: `npm test` valida fixtures contra el schema.
- La plantilla base incluye toggle dark/light y switcher ES/EN; los flags `features.dark_mode` y `features.i18n` del spec deciden si se mantienen o se REMUEVEN en el build (por defecto se remueven si no se piden).
- CMS ligero Fase 2: Keystatic vía skill `keystatic-astro` (patrón dual-file `cms/{name}Keystatic.ts` + `{name}Astro.ts`). Keystatic gestiona contenido (incluido contenido localizado); el routing i18n y el switcher son responsabilidad de Astro.
- El stamp `meta.approvedAt` es obligatorio: el builder no empieza sin él. Lo escribe el architect tras confirmación explícita del usuario en el gate.
- Todos los agentes comunican al usuario en español.
