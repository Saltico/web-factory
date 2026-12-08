# Harness en Claude Code

Desde la rama `claude-code` el harness corre **solo en Claude Code**. OpenCode quedó deprecado: se eliminaron sus agentes, comandos y `opencode.json`, y la antigua carpeta `.opencode/` se reorganizó así:

- Skills → `.claude/skills/` (descubrimiento nativo de Claude Code).
- Scripts, schemas, guidelines, config de plantilla y dependencias de Node → `harness/`.
- Perfiles de rubro → Prospector (el harness solo define el contrato `brief.schema.json`).

La versión dual sigue en el historial de git anterior a ese cambio.

| | Dónde |
|---|---|
| Arranque | `claude --agent 00-orchestrator` desde `web-factory/` |
| Agentes | `.claude/agents/` |
| Comandos | `.claude/commands/` (`new-client`, `migrate`, `lead-spec`, `lead-build`) |
| Hook de aprobación | `.claude/hooks/require-approval.mjs` |
| MCP Hostinger | `.mcp.json` (autorizar con `/mcp`) |
| Reglas | `CLAUDE.md` → importa `AGENTS.md` |
| Skills | `.claude/skills/` (`astro`, `impeccable`, `keystatic-astro`, `grill-me`) |
| Herramientas | `harness/scripts/`, `harness/schemas/`, `harness/guidelines/`, `harness/config/template.json`, `harness/template-contract.md` (dependencias: `cd harness && npm install`) |

## Particularidades

- El orquestador es el hilo principal: los subagentes no pueden hablar con el usuario ni lanzar otros subagentes. El intake (antes `grill-me` dentro del architect) lo hace el orquestador con AskUserQuestion.
- En `/migrate` el setup del proyecto lo hace `01-architect` (el orquestador no tiene Bash).
- Gate reforzado por código: hook `PreToolUse` en `02-astro-builder` → `.claude/hooks/require-approval.mjs` bloquea escrituras si falta `meta.approvedAt` (o si intenta editar `site-spec.json`). Requiere `node` en el PATH. No cubre archivos escritos vía Bash.
- Modelos: orchestrator y migrator `opus`; architect, builder y deployer `sonnet`; seo-auditor `haiku`.
- Eject (Fase 3) elimina `.claude/`, `CLAUDE.md`, `AGENTS.md` y cualquier rastro del harness del proyecto cliente.

## Flujo de prospección (headless)

`/lead-spec` y `/lead-build` están pensados para correr sin interacción (`claude -p`), desde Prospector o la terminal.

El harness no conoce rubros: `/lead-spec` recibe un **brief** (`harness/schemas/brief.schema.json`) con los datos del negocio, una copia del perfil de diseño y contenido, y opcionalmente las paletas y tipografías a evitar (preferencia suave: solo desempata; los colores propios del negocio siempre ganan). Lo arma Prospector (`prospector/scripts/build-brief.mjs`) a partir del lead y de sus perfiles de rubro. Para revisar un perfil contra el contrato: `node harness/scripts/validate-brief.mjs --profile <perfil.json>`.


```powershell
claude -p "/lead-spec D:/ruta/<slug>.brief.json" --output-format json --allowedTools Read Write Edit Glob Grep Agent "Bash(node:*)" "Bash(git clone:*)" "Bash(mkdir:*)" "Bash(ls:*)"
```

- Ejecútalo desde **PowerShell**. En Git Bash, MSYS convierte `/lead-spec` en una ruta de Windows; si no hay más remedio, antepone `MSYS_NO_PATHCONV=1`.
- Agrega `"PowerShell(node:*)"` a `--allowedTools` si el agente usa PowerShell en tu máquina.
- Sin acceso a GitHub (o en Docker), clona desde un mirror local: `TEMPLATE_REPO=D:/ruta/astro-template` (usa la rama de `template.json`).
- Nunca aprueban el spec: entre ambos comandos una persona ejecuta `node harness/scripts/approve-spec.mjs <spec> --yes`.
- `--output-format json` devuelve `total_cost_usd`: así se mide el costo por demo.
