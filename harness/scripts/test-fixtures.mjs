import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const validateScript = resolve(__dirname, 'validate-spec.mjs');
const fixturesDir = resolve(__dirname, 'fixtures');

let passed = 0;
let failed = 0;

function runTest(name, fixture, expectValid) {
  const fixturePath = resolve(fixturesDir, fixture);
  const result = spawnSync('node', [validateScript, fixturePath], { encoding: 'utf-8' });
  const isValid = result.status === 0;

  if (isValid === expectValid) {
    console.log(`✅ ${name}: ${fixture} — ${expectValid ? 'valid (expected)' : 'invalid (expected)'}`);
    passed++;
  } else {
    console.error(`❌ ${name}: ${fixture} — got ${isValid ? 'valid' : 'invalid'}, expected ${expectValid ? 'valid' : 'invalid'}`);
    if (result.stderr) console.error(result.stderr);
    failed++;
  }
}

console.log('Running fixture tests...\n');

runTest('Valid fixture', 'sample-valid.json', true);
runTest('Invalid fixture', 'sample-invalid.json', false);
runTest('Prospect demo spec', 'sample-prospect-valid.json', true);

const validateBriefScript = resolve(__dirname, 'validate-brief.mjs');

function runScript(name, args, expectOk) {
  const result = spawnSync('node', [validateBriefScript, ...args], { encoding: 'utf-8' });
  const ok = result.status === 0;
  if (ok === expectOk) {
    console.log(`✅ ${name} — ${expectOk ? 'ok (expected)' : 'rejected (expected)'}`);
    passed++;
  } else {
    console.error(`❌ ${name} — got ${ok ? 'ok' : 'rejected'}, expected ${expectOk ? 'ok' : 'rejected'}`);
    console.error(result.stdout || result.stderr);
    failed++;
  }
}

runScript('Brief barbería', [resolve(fixturesDir, 'brief-barberia.json')], true);
runScript('Brief inválido', [resolve(fixturesDir, 'brief-invalid.json')], false);
runScript('Perfil solo (--profile)', ['--profile', resolve(fixturesDir, 'brief-barberia.json')], true);
runScript('Perfil inválido (--profile)', ['--profile', resolve(fixturesDir, 'brief-invalid.json')], false);

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}

console.log('\n✅ All fixture tests passed.');
