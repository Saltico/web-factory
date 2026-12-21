#!/usr/bin/env node
// Instala módulos de la plantilla (registry.json de astro-template, formato shadcn) en un proyecto.
// Sin IA: copia los archivos del módulo a sus rutas destino, agrega sus variables a .env.example
// e instala sus dependencias npm. Registra lo instalado en <proyecto>/modules.lock.json.
//
// Uso:
//   node add-module.mjs <proyecto> <id> [<id>...]   instala esos módulos
//   node add-module.mjs <proyecto> --from-spec      instala features.modules de site-spec.json
//   node add-module.mjs --list                      lista los módulos disponibles
// Opciones:
//   --force         sobrescribe archivos ya existentes
//   --from <dir>    lee los módulos de una carpeta local de la plantilla (working tree, para probar
//                   cambios sin publicar). Sin esto se clona el repo/rama de harness/config/template.json
//                   (o TEMPLATE_REPO, igual que clone-template.mjs).

import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const fromDir = option('--from');
const positional = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--from');

function fail(msg, code = 1) {
  console.error(`Error: ${msg}`);
  process.exit(code);
}

// ── Fuente de la plantilla ──
let source;
let cleanup = () => {};
let sourceRef;
if (fromDir) {
  source = resolve(fromDir);
  sourceRef = `local:${source}`;
} else {
  const config = JSON.parse(readFileSync(resolve(__dirname, '..', 'config', 'template.json'), 'utf-8'));
  const repo = process.env.TEMPLATE_REPO?.trim() || config.repo;
  const branch = config.branch || 'main';
  source = mkdtempSync(join(tmpdir(), 'add-module-'));
  cleanup = () => rmSync(source, { recursive: true, force: true });
  const r = spawnSync('git', ['clone', '--quiet', '--depth', '1', '--single-branch', '--branch', branch, repo, source], { stdio: 'inherit' });
  if (r.status !== 0) {
    cleanup();
    fail(`no se pudo clonar ${repo} (${branch}). Sin red, usa --from <carpeta-de-la-plantilla> o TEMPLATE_REPO.`);
  }
  const head = spawnSync('git', ['-C', source, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf-8' }).stdout.trim();
  sourceRef = `${repo}#${branch}@${head}`;
}
process.on('exit', () => cleanup());

const registryPath = join(source, 'registry.json');
if (!existsSync(registryPath)) fail(`la plantilla no tiene registry.json (${source}).`);
const registry = JSON.parse(readFileSync(registryPath, 'utf-8'));
const byName = new Map(registry.items.map((it) => [it.name, it]));

if (flag('--list')) {
  console.log(`Módulos disponibles (${sourceRef}):`);
  for (const it of registry.items) {
    console.log(`  ${it.name.padEnd(14)} ${it.title} — ${it.description}`);
  }
  process.exit(0);
}

const project = positional[0] && resolve(positional[0]);
if (!project) fail('Uso: node add-module.mjs <proyecto> <id>... | --from-spec | --list', 2);
if (!existsSync(join(project, 'package.json'))) fail(`${project} no parece un proyecto Astro (falta package.json).`);

let ids = positional.slice(1);
if (flag('--from-spec')) {
  const specPath = join(project, 'site-spec.json');
  if (!existsSync(specPath)) fail('falta site-spec.json en el proyecto.');
  const spec = JSON.parse(readFileSync(specPath, 'utf-8'));
  ids = [...ids, ...(spec.features?.modules ?? []).map((m) => m.id)];
}
ids = [...new Set(ids)];
if (ids.length === 0) {
  console.log('No hay módulos que instalar.');
  process.exit(0);
}

// Resuelve dependencias entre módulos (registryDependencies) en orden.
const order = [];
const visit = (id, chain = []) => {
  if (order.includes(id)) return;
  if (chain.includes(id)) fail(`dependencia circular: ${[...chain, id].join(' → ')}`);
  const item = byName.get(id);
  if (!item) fail(`el módulo "${id}" no existe. Disponibles: ${[...byName.keys()].join(', ')}`);
  for (const dep of item.registryDependencies ?? []) visit(dep, [...chain, id]);
  order.push(id);
};
ids.forEach((id) => visit(id));

const force = flag('--force');
const lockPath = join(project, 'modules.lock.json');
const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf-8')) : { modules: {} };
const npmDeps = new Set();
const envAdded = [];

for (const id of order) {
  const item = byName.get(id);
  console.log(`\n▸ ${item.name} — ${item.title}`);
  for (const f of item.files) {
    const from = join(source, f.path);
    const to = join(project, f.target ?? f.path);
    if (!existsSync(from)) fail(`falta ${f.path} en la plantilla.`);
    if (existsSync(to) && !force) {
      console.log(`  = ${f.target} (ya existe; usa --force para reemplazar)`);
      continue;
    }
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to);
    console.log(`  + ${f.target}`);
  }
  for (const d of item.dependencies ?? []) npmDeps.add(d);

  const envExample = join(project, '.env.example');
  const current = existsSync(envExample) ? readFileSync(envExample, 'utf-8') : '';
  const missing = Object.keys(item.envVars ?? {}).filter((k) => !new RegExp(`^#?\\s*${k}=`, 'm').test(current));
  if (missing.length) {
    const block = `\n# Módulo ${item.name}: ${item.meta?.liveRequiresEnv ? 'necesarias solo en modo live' : item.title}\n${missing.map((k) => `${k}=${item.envVars[k] ?? ''}`).join('\n')}\n`;
    appendFileSync(envExample, block);
    envAdded.push(...missing);
  }
  lock.modules[id] = { installedAt: new Date().toISOString(), source: sourceRef, files: item.files.map((f) => f.target ?? f.path) };
}

if (npmDeps.size) {
  console.log(`\nInstalando dependencias: ${[...npmDeps].join(' ')}`);
  const r = spawnSync('npm', ['install', ...npmDeps], { cwd: project, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) fail('npm install falló.');
}

writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
console.log(`\nListo: ${order.join(', ')} (fuente ${sourceRef}).`);
if (envAdded.length) console.log(`Variables agregadas a .env.example: ${envAdded.join(', ')}`);
for (const id of order) {
  const usage = byName.get(id).meta?.usage;
  if (usage) console.log(`\nUso de ${id}:\n${usage}`);
  const notes = byName.get(id).meta?.notes;
  if (notes) console.log(`Notas: ${notes}`);
}
