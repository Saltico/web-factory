// Valida un lead.json (contrato Prospector → /lead-spec) y el perfil de rubro que usa.
// Uso: node validate-lead.mjs <lead.json>
//      node validate-lead.mjs --rubros        (valida todos los perfiles de harness/rubros/)
// Imprime JSON con { ok, lead, rubroProfile, projectDir, errors } y sale con 0 / 1.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const __dirname = dirname(fileURLToPath(import.meta.url));
const harnessRoot = resolve(__dirname, '..', '..');
const schemasDir = resolve(__dirname, '..', 'schemas');
const rubrosDir = resolve(__dirname, '..', 'rubros');

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf-8'));
const validateLead = ajv.compile(readJson(join(schemasDir, 'lead.schema.json')));
const validateRubro = ajv.compile(readJson(join(schemasDir, 'rubro-profile.schema.json')));
const fmt = (errs) => (errs || []).map((e) => `${e.instancePath || '/'} ${e.message}`);

function checkRubro(path) {
  const errors = [];
  let profile;
  try {
    profile = readJson(path);
  } catch (err) {
    return { profile: null, errors: [`no se pudo leer ${path}: ${err.message}`] };
  }
  if (!validateRubro(profile)) errors.push(...fmt(validateRubro.errors).map((e) => `perfil ${e}`));
  if (profile.rubro && profile.rubro !== basename(path, '.json')) {
    errors.push(`perfil: rubro "${profile.rubro}" no coincide con el archivo ${basename(path)}`);
  }
  const paletas = new Set((profile.paletas || []).map((p) => p.id));
  for (const t of profile.tipografias || []) {
    for (const id of t.combinaCon || []) {
      if (!paletas.has(id)) errors.push(`perfil: tipografía ${t.id} referencia paleta inexistente "${id}"`);
    }
  }
  return { profile, errors };
}

const arg = process.argv[2];
if (!arg) {
  console.error('Uso: node validate-lead.mjs <lead.json> | --rubros');
  process.exit(1);
}

if (arg === '--rubros') {
  const files = existsSync(rubrosDir) ? readdirSync(rubrosDir).filter((f) => f.endsWith('.json')) : [];
  const results = files.map((f) => ({ file: f, errors: checkRubro(join(rubrosDir, f)).errors }));
  const ok = files.length > 0 && results.every((r) => r.errors.length === 0);
  console.log(JSON.stringify({ ok, profiles: results }, null, 2));
  process.exit(ok ? 0 : 1);
}

const errors = [];
let lead;
try {
  lead = readJson(resolve(arg));
} catch (err) {
  console.log(JSON.stringify({ ok: false, errors: [`no se pudo leer el lead: ${err.message}`] }, null, 2));
  process.exit(1);
}
if (!validateLead(lead)) errors.push(...fmt(validateLead.errors).map((e) => `lead ${e}`));

const rubroPath = lead.rubro ? join(rubrosDir, `${lead.rubro}.json`) : null;
if (rubroPath && !existsSync(rubroPath)) {
  errors.push(`no existe el perfil de rubro "${lead.rubro}" (${rubroPath}). Sin perfil no se genera demo.`);
} else if (rubroPath) {
  errors.push(...checkRubro(rubroPath).errors);
}

if (lead.phoneIsMobile && lead.phone && lead.phone.startsWith('+56') && !lead.phone.startsWith('+569')) {
  errors.push('lead: phoneIsMobile=true pero el teléfono chileno no empieza con +569');
}

const leadsDir = process.env.LEADS_DIR ? resolve(process.env.LEADS_DIR) : resolve(harnessRoot, '..', 'leads');
const projectDir = lead.slug ? join(leadsDir, lead.slug) : null;

const ok = errors.length === 0;
console.log(JSON.stringify({ ok, lead: resolve(arg), rubroProfile: rubroPath, projectDir, errors }, null, 2));
process.exit(ok ? 0 : 1);
