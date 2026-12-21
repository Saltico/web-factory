#!/usr/bin/env node
// Biblioteca de fotos libres por rubro, FUERA del harness (el harness no guarda imágenes).
// Si la biblioteca del rubro tiene menos de `min` fotos, busca más con las APIs OFICIALES de
// Pexels y Pixabay (nunca scraping), las descarga y las registra con su licencia y autor.
//
// Uso:
//   node fetch-stock.mjs --brief <brief.json>                 rubro y búsquedas del perfil (profile.stockPhotos)
//   node fetch-stock.mjs --rubro <id> --query "<q>" [--query "<q2>"...]
// Opciones: --min <n> (default: profile.stockPhotos.min o 12), --per <n> fotos por búsqueda y fuente (default 6),
//           --force (busca aunque ya haya suficientes), --dry-run (no descarga).
// Variables: PEXELS_API_KEY, PIXABAY_API_KEY (al menos una), MEDIA_LIBRARY_DIR
//            (default: carpeta media-library junto a web-factory).
// Resultado: <MEDIA_LIBRARY_DIR>/<rubro>/{index.json, CREDITS.md, <fuente>-<id>.jpg}
// Sin claves o sin red no falla: avisa y sale con 0 para no frenar el flujo (la demo queda sin fotos nuevas).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const opts = (name) => argv.flatMap((a, i) => (a === name ? [argv[i + 1]] : [])).filter(Boolean);
const has = (name) => argv.includes(name);

const LIB = resolve(process.env.MEDIA_LIBRARY_DIR?.trim() || join(__dirname, '..', '..', '..', 'media-library'));
const MIN_WIDTH = 1200;

let rubro = opt('--rubro');
let queries = opts('--query');
let min = Number(opt('--min')) || 0;
const per = Math.min(Number(opt('--per')) || 6, 20);

const briefPath = opt('--brief');
if (briefPath) {
  const brief = JSON.parse(readFileSync(resolve(briefPath), 'utf-8'));
  const p = brief.profile ?? {};
  rubro ??= p.id;
  if (!queries.length) {
    queries = p.stockPhotos?.queries?.length
      ? p.stockPhotos.queries
      : [p.label, ...(p.serviciosComunes ?? []).slice(0, 3).map((s) => `${p.label} ${s.nombre ?? s.name ?? ''}`.trim())].filter(Boolean);
  }
  min ||= p.stockPhotos?.min ?? 0;
}
min ||= 12;
if (!rubro || !/^[a-z0-9-]+$/.test(rubro)) {
  console.error('Uso: node fetch-stock.mjs --brief <brief.json> | --rubro <id> --query "<búsqueda>"');
  process.exit(2);
}

const dir = join(LIB, rubro);
const indexPath = join(dir, 'index.json');
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf-8')) : { rubro, photos: [] };
const have = new Set(index.photos.map((p) => p.id));

console.log(`Biblioteca: ${dir} (${index.photos.length} foto(s); mínimo ${min})`);
if (index.photos.length >= min && !has('--force')) {
  console.log('OK: hay fotos suficientes para el rubro; no se busca más.');
  process.exit(0);
}
if (!queries.length) {
  console.warn('AVISO: sin búsquedas (agrega profile.stockPhotos.queries al perfil del rubro). No se descargan fotos.');
  process.exit(0);
}

const PEXELS = process.env.PEXELS_API_KEY?.trim();
const PIXABAY = process.env.PIXABAY_API_KEY?.trim();
if (!PEXELS && !PIXABAY) {
  console.warn('AVISO: faltan PEXELS_API_KEY y PIXABAY_API_KEY en el entorno. No se descargan fotos.');
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchPexels(q) {
  const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query: q, per_page: String(per * 2), orientation: 'landscape' })}`;
  const res = await fetch(url, { headers: { Authorization: PEXELS }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Pexels ${res.status}`);
  const data = await res.json();
  return data.photos.map((p) => ({
    id: `pexels-${p.id}`,
    source: 'pexels',
    download: p.src.large2x || p.src.original,
    pageUrl: p.url,
    author: p.photographer,
    authorUrl: p.photographer_url,
    license: 'Pexels License (https://www.pexels.com/license/)',
    description: p.alt || '',
    tags: [],
    width: p.width,
    height: p.height,
  }));
}

async function searchPixabay(q) {
  const url = `https://pixabay.com/api/?${new URLSearchParams({ key: PIXABAY, q, image_type: 'photo', orientation: 'horizontal', safesearch: 'true', per_page: String(Math.max(3, per * 2)) })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Pixabay ${res.status}`);
  const data = await res.json();
  return data.hits.map((h) => ({
    id: `pixabay-${h.id}`,
    source: 'pixabay',
    download: h.largeImageURL,
    pageUrl: h.pageURL,
    author: h.user,
    authorUrl: `https://pixabay.com/users/${encodeURIComponent(h.user)}-${h.user_id}/`,
    license: 'Pixabay Content License (https://pixabay.com/service/license-summary/)',
    description: '',
    tags: String(h.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    width: h.imageWidth,
    height: h.imageHeight,
  }));
}

const sources = [PEXELS && ['Pexels', searchPexels], PIXABAY && ['Pixabay', searchPixabay]].filter(Boolean);
mkdirSync(dir, { recursive: true });
let added = 0;

for (const q of queries) {
  for (const [name, search] of sources) {
    let results;
    try {
      results = await search(q);
    } catch (err) {
      console.warn(`AVISO: ${name} "${q}": ${err.message}`);
      continue;
    }
    let taken = 0;
    for (const r of results) {
      if (taken >= per) break;
      if (have.has(r.id) || r.width < MIN_WIDTH) continue;
      const file = `${r.id}.jpg`;
      if (!has('--dry-run')) {
        try {
          const img = await fetch(r.download, { signal: AbortSignal.timeout(30_000) });
          if (!img.ok) throw new Error(String(img.status));
          writeFileSync(join(dir, file), Buffer.from(await img.arrayBuffer()));
        } catch (err) {
          console.warn(`AVISO: no se pudo descargar ${r.pageUrl}: ${err.message}`);
          continue;
        }
      }
      const { download, ...meta } = r;
      index.photos.push({ ...meta, file, query: q, orientation: r.width >= r.height ? 'horizontal' : 'vertical', fetchedAt: new Date().toISOString() });
      have.add(r.id);
      taken++;
      added++;
      await sleep(150);
    }
    console.log(`  ${name} "${q}": +${taken}`);
    await sleep(300);
  }
}

index.updatedAt = new Date().toISOString();
if (!has('--dry-run')) {
  writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
  const rows = index.photos.map((p) => `| \`${p.file}\` | ${p.query} | [${p.source}](${p.pageUrl}) | [${p.author}](${p.authorUrl}) | ${p.license.split(' (')[0]} |`);
  writeFileSync(
    join(dir, 'CREDITS.md'),
    `# Fotos libres — ${rubro}\n\nFotos de uso comercial gratuito (sin atribución obligatoria) obtenidas con las APIs oficiales de Pexels y Pixabay. Son **referenciales**: no muestran al negocio. No sugerir que las personas de las fotos respaldan al negocio; evitar marcas visibles.\n\n| Archivo | Búsqueda | Fuente | Autor | Licencia |\n|---|---|---|---|---|\n${rows.join('\n')}\n`,
  );
}
console.log(`Listo: +${added} foto(s); total ${index.photos.length} en ${dir}`);
