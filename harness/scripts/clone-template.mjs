import { cpSync, existsSync, readdirSync, rmSync, statSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const force = process.argv.includes('--force');
const target = process.argv.find((a, i) => i >= 2 && !a.startsWith('--'));

if (!target) {
  console.error('Error: missing target directory.');
  console.error('Usage: node clone-template.mjs <target-project-dir> [--force]');
  process.exit(1);
}

const configPath = resolve(__dirname, '..', 'config', 'template.json');
let config;
try {
  config = JSON.parse(readFileSync(configPath, 'utf-8'));
} catch (err) {
  console.error(`Error: could not read config at ${configPath}: ${err.message}`);
  process.exit(1);
}

// TEMPLATE_REPO permite clonar desde un mirror local (sin red, Docker, CI) sin tocar la config versionada.
if (process.env.TEMPLATE_REPO && process.env.TEMPLATE_REPO.trim() !== '') {
  config.repo = process.env.TEMPLATE_REPO.trim();
}

if (!config.repo || config.repo.trim() === '') {
  console.error("Template repo not configured. Set 'repo' in harness/config/template.json (the versioned GitHub repo URL) and the branch to consume.");
  process.exit(1);
}

const resolvedTarget = resolve(target);
const gitCheck = spawnSync('git', ['--version'], { stdio: 'ignore' });
if (gitCheck.status !== 0) {
  console.error('Error: git is not installed or not in PATH. Install git and try again.');
  process.exit(1);
}

if (existsSync(resolvedTarget)) {
  const stat = statSync(resolvedTarget);
  if (stat.isDirectory()) {
    const entries = readdirSync(resolvedTarget);
    if (entries.length > 0) {
      if (force) {
        console.log(`--force: removing existing directory ${resolvedTarget}`);
        rmSync(resolvedTarget, { recursive: true, force: true });
      } else {
        console.error('Target directory already exists and is not empty.');
        console.error('Use --force to remove it and clone again.');
        process.exit(1);
      }
    }
  }
}

const branch = config.branch || 'main';
const args = ['clone'];

args.push('--branch', branch);
if (config.singleBranch) {
  args.push('--single-branch');
}
if (config.depth) {
  args.push('--depth', String(config.depth));
}

args.push(config.repo, resolvedTarget);

console.log(`Cloning template repo: ${config.repo} (branch: ${branch}) -> ${resolvedTarget}`);

// Reintentos ante fallas de red transitorias (p. ej. DNS intermitente: "Could not resolve host").
const MAX_ATTEMPTS = 4;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
let result;
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  result = spawnSync('git', args, { stdio: 'inherit' });
  if (result.status === 0) break;
  if (existsSync(resolvedTarget)) {
    rmSync(resolvedTarget, { recursive: true, force: true });
  }
  if (attempt < MAX_ATTEMPTS) {
    const waitMs = 2000 * attempt;
    console.warn(`git clone failed (attempt ${attempt}/${MAX_ATTEMPTS}); retrying in ${waitMs / 1000}s...`);
    sleep(waitMs);
  }
}

if (result.status !== 0) {
  console.error(`Error: git clone failed with exit code ${result.status} after ${MAX_ATTEMPTS} attempts.`);
  console.error('If you are offline, set TEMPLATE_REPO to a local mirror of the template repo.');
  process.exit(result.status || 1);
}

const gitDir = join(resolvedTarget, '.git');
if (existsSync(gitDir)) {
  rmSync(gitDir, { recursive: true, force: true });
}

// Lo que solo sirve en el repo de la plantilla: el catálogo de componentes y las fuentes de los
// módulos. Los módulos se instalan después con add-module.mjs, solo los que el spec pide.
for (const rel of ['src/pages/catalogo.astro', 'modules', 'registry.json']) {
  const p = join(resolvedTarget, rel);
  if (existsSync(p)) rmSync(p, { recursive: true, force: true });
}

const schemaSrc = resolve(__dirname, '..', 'schemas', 'site-spec.schema.json');
const schemaDst = join(resolvedTarget, 'site-spec.schema.json');
if (existsSync(schemaSrc)) {
  cpSync(schemaSrc, schemaDst);
  console.log('Copied site-spec.schema.json into the project.');
} else {
  console.warn('Warning: harness schema not found at', schemaSrc, '- skipping schema copy.');
}

console.log('');
console.log('=== CLONE SUCCESSFUL ===');
console.log(`  Repo:   ${config.repo}`);
console.log(`  Branch: ${branch}`);
console.log(`  Target: ${resolvedTarget}`);
console.log('  Note:   site-spec.schema.json was copied into the project root.');
