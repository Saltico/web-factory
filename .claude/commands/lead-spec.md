---
description: Demo de prospección (sin interacción). Genera y valida site-spec.json a partir de un lead.json y su perfil de rubro. NO aprueba el spec.
argument-hint: <ruta-absoluta-a-lead.json>
---

# Spec de prospección: $ARGUMENTS

Flujo **sin interacción**: corre en modo headless desde Prospector o la terminal. No hay persona para responder: **no uses AskUserQuestion** y no preguntes nada. Sigue las reglas de `00-orchestrator` (no escribes código tú; delegas) salvo en lo que este comando dice distinto.

## 0. Cómo ejecutar comandos
Ejecuta cada script como un comando simple que empieza con `node` y usa rutas absolutas: sin `cd`, sin `&&`, sin `cp` ni `mkdir`. Así coincide con los permisos del modo headless.

## 1. Validar entrada
Ejecuta: `node <harness-root>/harness/scripts/validate-lead.mjs $ARGUMENTS`
- Si sale con error: DETENTE y reporta los errores. No se genera demo sin lead válido ni sin perfil de rubro.
- Del JSON impreso toma `rubroProfile` (perfil) y `projectDir` (carpeta del proyecto, `LEADS_DIR/<slug>`).
- Si `projectDir` ya existe y no está vacío: DETENTE y repórtalo (no sobrescribas demos existentes).

## 2. Delegar a `01-architect` en **modo prospección**
Pásale rutas absolutas de: harness, `lead.json`, perfil de rubro y `projectDir`. Debe:
1. Clonar la plantilla (el script crea `projectDir`): `node <harness-root>/harness/scripts/clone-template.mjs <projectDir>`. **Si el clon falla, DETENTE**: no generes el spec y escribe `lead-spec.out.json` con `{ "ok": false, "error": "<mensaje>" }` en el directorio padre de `projectDir` como `<slug>.lead-spec.out.json`. Sin plantilla no hay demo.
2. Generar `site-spec.json` siguiendo la sección **"Modo prospección"** de su prompt.
3. Validar con `validate-spec.mjs` hasta que pase.
4. Escribir `<projectDir>/lead-spec.out.json` con:
   ```json
   { "ok": true, "projectDir": "...", "spec": "<projectDir>/site-spec.json",
     "palette": "<id>", "typography": "<id>", "sections": ["..."],
     "assumptions": ["..."], "omitted": [{ "section": "...", "reason": "..." }] }
   ```

## 3. Cierre
- **NO estampes `meta.approvedAt`** ni ejecutes `approve-spec.mjs`. La aprobación la hace una persona después de revisar los supuestos.
- Responde en español con: el resumen de `validate-spec.mjs` (incluye "SUPUESTOS A CONFIRMAR"), secciones omitidas y por qué, y la línea final:
  `Spec listo para revisión: <projectDir>/site-spec.json — aprobar con: node <harness-root>/harness/scripts/approve-spec.mjs <spec> --yes`
