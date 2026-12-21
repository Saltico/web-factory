---
description: Demo de prospección (sin interacción). Construye y audita la demo de un spec ya aprobado; con --local no publica, sin él publica en GitHub Pages (Fase 1).
argument-hint: <ruta-absoluta-del-proyecto> [--local]
---

# Build de demo de prospección: $ARGUMENTS

Flujo **sin interacción** (headless): **no uses AskUserQuestion**. Sigue las reglas de `00-orchestrator` (delegas, no escribes código) salvo en lo que este comando dice distinto. Un agente a la vez.

## 1. Verificar
- Lee `<proyecto>/site-spec.json`.
- Si falta `meta.approvedAt`: DETENTE con "Spec sin aprobar". Nunca lo estampes tú.
- Si `meta.prospectDemo` no es `true`: DETENTE; este comando es solo para demos de prospección (usa `/new-client`).

## 2. Build
Delega a `02-astro-builder` (rutas absolutas de harness y proyecto). Indícale explícitamente que es una **demo de prospección** y que aplique su sección "Demos de prospección". Si el spec tiene `features.modules`, debe instalarlos con `add-module.mjs --from-spec` (modo preview). Debe terminar con `npm run build` sin errores.
Si falla: reintenta con el error (máx. 3) y luego reporta el log.

Después del build, ejecuta tú `node <harness>/harness/scripts/check-demo.mjs <proyecto>`. Si falla (URLs a `localhost`), devuelve la salida al builder para que corrija la causa y repite (máx. 2). Nunca publiques una demo que no pase este chequeo.

## 3. QA
Delega a `03-seo-auditor` indicando que es una demo de prospección (el `noindex` y el `Disallow` son intencionales). Errores estructurales → builder corrige → re-auditoría (máx. 2 ciclos).

## 4. Publicación
- Con `--local`: NO publiques. Deja el build en `<proyecto>/dist/` y la vista previa con `npm run preview`.
- Sin `--local`: delega a `04-deployer-ejector` **solo Fase 1**: repo público `<DEMOS_GITHUB_ORG>/<slug>` (variable de entorno; si no está definida, DETENTE y repórtalo) y GitHub Pages. Nunca Fase 2 ni Fase 3.

## 5. Cierre
Escribe `<proyecto>/lead-build.out.json`:
```json
{ "ok": true, "demoUrl": "<url o null si --local>", "repo": "<org/slug o null>",
  "local": true, "seo": { "pass": 0, "fail": 0, "fixed": ["..."], "pending": ["..."] } }
```
Responde en español con el resultado de la auditoría y la URL (o el comando de vista previa).
