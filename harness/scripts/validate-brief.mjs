// Valida un brief de demo (contrato de entrada de /lead-spec) contra schemas/brief.schema.json.
// El harness no guarda perfiles: el brief trae los datos del negocio y una copia del perfil.
//
// Uso: node validate-brief.mjs <brief.json>
//      node validate-brief.mjs --profile <perfil.json>
//        Valida solo un perfil. Acepta el perfil directo o un archivo con el perfil en la
//        clave "profile" (formato de los perfiles de Prospector). Lo usa quien mantiene perfiles.
//
// Imprime JSON y sale con 0 (ok) / 1 (errores).
//   brief:   { ok, brief, slug, profile: { id, version }, projectDir, errors, warnings }
//   perfil:  { ok, file, profile: { id, version }, errors, warnings }
import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const __dirname = dirname(fileURLToPath(import.meta.url));
const harnessRoot = resolve(__dirname, '..', '..');
const schema = JSON.parse(readFileSync(resolve(__dirname, '..', 'schemas', 'brief.schema.json'), 'utf-8'));

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateBrief = ajv.compile(schema);
const validateProfile = ajv.compile({ ...schema.definitions.profile, definitions: schema.definitions });

const BUSINESS_FIELDS = new Set(Object.keys(schema.definitions.business.properties));
const fmt = (errs, prefix) => (errs || []).map((e) => `${prefix}${e.instancePath || '/'} ${e.message}`);

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf-8'));
}

// Reglas que el schema no puede expresar.
function checkProfile(profile, prefix) {
  const errors = [];
  const warnings = [];
  const paletas = new Set((profile.paletas || []).map((p) => p.id));
  for (const t of profile.tipografias || []) {
    for (const id of t.combinaCon || []) {
      if (!paletas.has(id)) errors.push(`${prefix}tipografía ${t.id} referencia paleta inexistente "${id}"`);
    }
  }
  const checkRequires = (list, where) => {
    for (const field of list || []) {
      if (!BUSINESS_FIELDS.has(field)) errors.push(`${prefix}${where} requiere "${field}", que no es un campo de business`);
    }
  };
  for (const page of profile.pages || []) {
    for (const s of page.sections || []) checkRequires(s.requires, `sección ${page.route}#${s.id}`);
  }
  for (const f of profile.faqBase || []) checkRequires(f.requires, `faq "${f.pregunta}"`);
  return { errors, warnings };
}

function done(result) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Uso: node validate-brief.mjs <brief.json> | --profile <perfil.json>');
  process.exit(1);
}

if (args[0] === '--profile') {
  const file = args[1] ? resolve(args[1]) : null;
  if (!file) {
    console.error('Uso: node validate-brief.mjs --profile <perfil.json>');
    process.exit(1);
  }
  let data;
  try {
    data = readJson(file);
  } catch (err) {
    done({ ok: false, file, errors: [`no se pudo leer el perfil: ${err.message}`], warnings: [] });
  }
  const profile = data && typeof data.profile === 'object' ? data.profile : data;
  const errors = [];
  if (!validateProfile(profile)) errors.push(...fmt(validateProfile.errors, 'perfil '));
  const extra = checkProfile(profile, 'perfil: ');
  errors.push(...extra.errors);
  done({ ok: errors.length === 0, file, profile: { id: profile.id, version: profile.version }, errors, warnings: extra.warnings });
}

const briefPath = resolve(args[0]);
let brief;
try {
  brief = readJson(briefPath);
} catch (err) {
  done({ ok: false, brief: briefPath, errors: [`no se pudo leer el brief: ${err.message}`], warnings: [] });
}

const errors = [];
const warnings = [];
if (!validateBrief(brief)) errors.push(...fmt(validateBrief.errors, 'brief '));

const profile = brief.profile || {};
const business = brief.business || {};
const extra = checkProfile(profile, 'perfil: ');
errors.push(...extra.errors);
warnings.push(...extra.warnings);

if (business.phoneIsMobile && business.phone && business.phone.startsWith('+56') && !business.phone.startsWith('+569')) {
  errors.push('business: phoneIsMobile=true pero el teléfono chileno no empieza con +569');
}

const paletas = (profile.paletas || []).map((p) => p.id);
const tipografias = (profile.tipografias || []).map((t) => t.id);
const avoid = brief.avoid || {};
if (paletas.length && (avoid.paletas || []).length && paletas.every((id) => avoid.paletas.includes(id))) {
  warnings.push('avoid: todas las paletas del perfil están en avoid.paletas; el architect tendrá que repetir una');
}
if (tipografias.length && (avoid.tipografias || []).length && tipografias.every((id) => avoid.tipografias.includes(id))) {
  warnings.push('avoid: todas las tipografías del perfil están en avoid.tipografias; el architect tendrá que repetir una');
}

const leadsDir = process.env.LEADS_DIR ? resolve(process.env.LEADS_DIR) : resolve(harnessRoot, '..', 'leads');
const projectDir = brief.slug ? join(leadsDir, brief.slug) : null;

done({
  ok: errors.length === 0,
  brief: briefPath,
  slug: brief.slug,
  profile: { id: profile.id, version: profile.version },
  projectDir,
  errors,
  warnings,
});
