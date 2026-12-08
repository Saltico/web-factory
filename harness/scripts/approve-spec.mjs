// Estampa meta.approvedAt en un site-spec.json. SOLO para uso humano:
// lo ejecuta el operador (o el botón "Aprobar spec" de Prospector) después de revisar el spec y sus supuestos.
// Los agentes NUNCA deben ejecutarlo: la aprobación no se asume ni se delega.
// Uso: node approve-spec.mjs <site-spec.json> --yes
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const specArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const confirmed = process.argv.includes('--yes');

if (!specArg) {
  console.error('Uso: node approve-spec.mjs <site-spec.json> --yes');
  process.exit(1);
}
if (!confirmed) {
  console.error('Falta --yes: confirma que una persona revisó el spec y sus supuestos.');
  process.exit(1);
}

const specPath = resolve(specArg);
const check = spawnSync('node', [resolve(__dirname, 'validate-spec.mjs'), specPath], { encoding: 'utf-8' });
if (check.status !== 0) {
  process.stderr.write(check.stderr || check.stdout);
  console.error('No se aprueba un spec inválido.');
  process.exit(1);
}

const spec = JSON.parse(readFileSync(specPath, 'utf-8'));
const now = new Date().toISOString();
spec.meta = { ...spec.meta, approvedAt: now, updatedAt: now };
writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n');
console.log(`✅ Aprobado: ${specPath}`);
console.log(`   meta.approvedAt = ${now}`);
