@AGENTS.md

## Claude Code

Este harness corre **solo en Claude Code** (`.claude/`). No hay configuración para otros agentes (ver `docs/claude-code.md`). Las reglas del pipeline viven en `AGENTS.md` (fuente única) y se importan arriba.

- Arranque recomendado: `claude --agent 00-orchestrator` desde esta carpeta, luego `/new-client <descripción>` o `/migrate <ruta-o-URL>`. Prospección sin interacción: `/lead-spec <brief.json>` y `/lead-build <proyecto> [--local]`.
- `.claude/` contiene solo lo que Claude Code interpreta: agentes, comandos, hooks, permisos y skills.
  - Skills del proyecto en `.claude/skills/` (`astro`, `impeccable`, `keystatic-astro`, `grill-me`): Claude Code las descubre de forma nativa; los agentes también pueden leer `.claude/skills/<nombre>/SKILL.md` (rutas de referencias relativas a esa carpeta). `02-astro-builder`, `03-seo-auditor` y `05-migrator` precargan sus skills con el campo `skills:` del frontmatter.
  - impeccable es la versión oficial para Claude Code (con sus subagentes `impeccable-*` en `.claude/agents/`). Su lanzador (`.claude/skills/impeccable/scripts/impeccable.cmd` en Windows) descarga y verifica su motor la primera vez; desde el harness, en `context` pásale la carpeta raíz del proyecto en `--target` (no un archivo); `detect` recibe los archivos a revisar (mejor el HTML construido en `dist/`).
- `harness/` contiene las herramientas del pipeline (scripts, schemas, guidelines, config de plantilla) y sus dependencias de Node (`cd harness && npm install`):
  - Scripts: `node harness/scripts/clone-template.mjs`, `validate-spec.mjs`, `validate-brief.mjs`, `approve-spec.mjs` (este último solo lo ejecuta una persona).
- El harness no guarda imágenes, datos de clientes ni perfiles de rubro: solo herramientas, guías y normas. Los perfiles viven en Prospector y llegan copiados dentro de cada brief.
- Los subagentes NO pueden hablar con el usuario ni lanzar otros subagentes: toda entrevista (grill-me) y todo gate de aprobación los hace el orquestador (hilo principal) con AskUserQuestion. En `/lead-*` no hay entrevista: la aprobación es `approve-spec.mjs`.
- El gate de aprobación está reforzado por un hook (`.claude/hooks/require-approval.mjs`): `02-astro-builder` no puede escribir archivos si `site-spec.json` no tiene `meta.approvedAt`.
- Los proyectos cliente son carpetas hermanas (`../<slug>/`); las demos de prospección van en `LEADS_DIR` (por defecto `../leads/<slug>/`). `.claude/settings.json` concede acceso a `../`.
