#!/usr/bin/env node
// Revisa el build de un proyecto (<proyecto>/dist) antes de darlo por terminado o publicarlo.
// Falla si encuentra URLs que solo funcionan en este PC (localhost, 127.0.0.1…): en la demo
// publicada dejan secciones vacías (p. ej. un widget que no carga).
// Uso: node check-demo.mjs <proyecto|dist> [--json]
// Prospector aplica la misma revisión al publicar (src/worker/publish.ts).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const LOCAL_REF = /\b(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?[^\s"'<>)]*/gi;
const SCANNED = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.webmanifest']);

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const target = args.find((a) => !a.startsWith('--'));
if (!target) {
  console.error('Uso: node check-demo.mjs <proyecto|dist> [--json]');
  process.exit(2);
}
let dist = resolve(target);
if (existsSync(join(dist, 'dist', 'index.html'))) dist = join(dist, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error(`No hay build en ${dist} (falta index.html). Ejecuta npm run build primero.`);
  process.exit(2);
}

const problems = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      walk(p);
      continue;
    }
    if (!SCANNED.has(extname(name).toLowerCase())) continue;
    const text = readFileSync(p, 'utf-8');
    const file = p.slice(dist.length + 1).replace(/\\/g, '/');
    const locals = [...new Set(text.match(LOCAL_REF) ?? [])];
    if (locals.length) problems.push({ file, detail: locals.slice(0, 3).join(', ') });
  }
}
walk(dist);

if (asJson) {
  console.log(JSON.stringify({ ok: problems.length === 0, dist, problems }, null, 2));
} else if (problems.length === 0) {
  console.log(`OK: sin URLs locales en ${dist}`);
} else {
  console.error(`FALLA: ${problems.length} archivo(s) apuntan a este PC en ${dist}`);
  for (const p of problems) console.error(`  - ${p.file}: ${p.detail}`);
  console.error('Corrige la causa (variables de entorno o componente) y vuelve a construir.');
}
process.exit(problems.length === 0 ? 0 : 1);
