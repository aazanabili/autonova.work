/**
 * scripts/audit-inventory.mjs
 *
 * Phase 0 — read-only inventory audit (the Maestro plan's measurement step).
 *
 * Scans every car record on disk (`public/uploads/cars/<id>/car.json`) and
 * reports, per car and in total:
 *   • translation completeness for `en` / `ar` across every multilingual field
 *     (title, description, brand, model, specs, technicalData, features);
 *   • "silent mirror" values — `en == de && ar == de` on lexical text, i.e.
 *     German dressed up as a translation;
 *   • gallery parity data (published photos vs expected when known, repair
 *     flags) so image gaps can be sized before/after the repair passes.
 *
 * The classification rules mirror `src/lib/ml-contract.ts` exactly. This
 * script never writes to the car store — it only writes its report to
 * `data/audit/audit-report.json`.
 *
 * Usage: node scripts/audit-inventory.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const CARS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');
const AUDIT_DIR = path.join(process.cwd(), 'data', 'audit');
const REPORT_FILE = path.join(AUDIT_DIR, 'audit-report.json');

// ─── classification (keep in sync with src/lib/ml-contract.ts) ────────────────

const NEUTRAL_UNITS = new Set([
  'km', 'kg', 'g', 'mg', 'ps', 'kw', 'nm', 'ccm', 'cm', 'mm', 'm', 'l', 'ml',
  'min', 'h', 'std', 'st', 'stk', 'co2', 'wltp', 'nefz', 'eur', 'vb', 'x',
  'hp', 'mi', 'mph', 'ah', 'v', 'w', 't', 'wh', 'kj',
]);

/** True when the value is language-neutral (numbers, units, codes, dates). */
function isLanguageNeutral(text) {
  const t = String(text ?? '').trim();
  if (!t) return true;
  const tokens = t.split(/[\s,;/()[\]·•+|]+/).filter(Boolean);
  for (const tok of tokens) {
    if (/^[\d.,+\-–—:%°€$]+$/.test(tok)) continue; // numbers, ranges, currency
    if (/^\d{2}\/\d{4}$/.test(tok)) continue; // 04/2026
    if (/^\d+(?:[.,]\d+)?[a-z°µ%/]+$/i.test(tok)) continue; // 100km, 1.5l
    if (NEUTRAL_UNITS.has(tok.toLowerCase().replace(/\.$/, ''))) continue;
    if (/^[A-Z0-9][A-Z0-9.\-]*$/.test(tok)) continue; // codes: TSI, CDI, SUV
    return false;
  }
  return true;
}

/** The German text of a value slot (string or MultiLingualString). */
function deOf(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  return String(value.de ?? '').trim();
}

/** Classification of one multilingual slot. */
function classify(value) {
  const de = deOf(value);
  if (!de) return 'empty';
  if (typeof value === 'string') return 'plain-string';
  const en = String(value.en ?? '').trim();
  const ar = String(value.ar ?? '').trim();
  if (!en && !ar) return isLanguageNeutral(de) ? 'verbatim' : 'untranslated';
  if (!en || !ar) return isLanguageNeutral(de) ? 'verbatim' : 'partial';
  if (en === de && ar === de && !isLanguageNeutral(de)) return 'mirrored';
  return 'translated';
}

// ─── scan ────────────────────────────────────────────────────────────────────

function auditCar(dirName) {
  const file = path.join(CARS_DIR, dirName, 'car.json');
  if (!fs.existsSync(file)) return null;
  let car;
  try {
    car = JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return { id: dirName, parseError: true };
  }
  if (!car || !car.id) return null;

  const slots = [];
  const push = (field, value) => {
    const status = classify(value);
    if (status !== 'empty') slots.push({ field, status, de: deOf(value).slice(0, 60) });
  };

  push('title', car.title);
  push('description', car.description);
  push('brand', car.brand);
  push('model', car.model);
  (car.specs ?? []).forEach((s, i) => {
    push(`specs.${i}.value`, s.value);
    if (s.label) push(`specs.${i}.label`, s.label);
  });
  (car.technicalData ?? []).forEach((t, i) => {
    push(`technicalData.${i}.value`, t.value);
    if (t.label) push(`technicalData.${i}.label`, t.label);
  });
  (car.features ?? []).forEach((f, i) => push(`features.${i}`, f));

  const counts = { translated: 0, verbatim: 0, untranslated: 0, partial: 0, mirrored: 0, 'plain-string': 0 };
  for (const s of slots) counts[s.status] += 1;

  const images = Array.isArray(car.images) ? car.images : [];
  return {
    id: car.id,
    externalId: car.externalId ?? null,
    title: deOf(car.title).slice(0, 70),
    slots,
    counts,
    needsAttention: slots.filter(s => s.status === 'untranslated' || s.status === 'mirrored' || s.status === 'partial'),
    images: {
      published: images.length,
      expected: car.photosExpected ?? null,
      missing: Array.isArray(car.photosMissing) ? car.photosMissing.length : null,
      imagesComplete: car.imagesComplete ?? null,
      legacyRecord: car.photosExpected == null && car.imagesComplete == null,
    },
    translationFailed: Boolean(car.translationFailed),
    untranslatedFields: Array.isArray(car.untranslated) ? car.untranslated : null,
  };
}

function main() {
  if (!fs.existsSync(CARS_DIR)) {
    console.error(`No car store at ${CARS_DIR}`);
    process.exit(1);
  }
  const dirs = fs.readdirSync(CARS_DIR).filter(d =>
    fs.statSync(path.join(CARS_DIR, d)).isDirectory() && fs.existsSync(path.join(CARS_DIR, d, 'car.json')),
  );

  const cars = dirs.map(auditCar).filter(Boolean);
  const total = { translated: 0, verbatim: 0, untranslated: 0, partial: 0, mirrored: 0, 'plain-string': 0 };
  let imagesPublished = 0;
  let imagesExpectedKnown = 0;
  let imagesExpected = 0;
  let legacyRecords = 0;
  let translationFailedCars = 0;

  for (const car of cars) {
    if (car.parseError) continue;
    for (const k of Object.keys(total)) total[k] += car.counts[k];
    imagesPublished += car.images.published;
    if (car.images.expected != null) {
      imagesExpected += car.images.expected;
      imagesExpectedKnown += 1;
    }
    if (car.images.legacyRecord) legacyRecords += 1;
    if (car.translationFailed) translationFailedCars += 1;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    cars: cars.length,
    translationSlots: total,
    translationAttentionSlots: total.untranslated + total.mirrored + total.partial,
    images: { published: imagesPublished, expectedKnown: imagesExpected, expectedKnownCars: imagesExpectedKnown },
    legacyRecords,
    translationFailedCars,
    worstCars: cars
      .filter(c => !c.parseError)
      .map(c => ({ id: c.id, attention: c.needsAttention.length, published: c.images.published, expected: c.images.expected }))
      .sort((a, b) => b.attention - a.attention || a.published - b.published)
      .slice(0, 15),
    perCar: cars,
  };

  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2), 'utf-8');

  console.log('═══════ AutoNova inventory audit (read-only) ═══════');
  console.log(`cars scanned            : ${report.cars}`);
  console.log(`translation slots       : ${JSON.stringify(total)}`);
  console.log(`slots needing attention : ${report.translationAttentionSlots} (untranslated + mirrored + partial)`);
  console.log(`photos published        : ${imagesPublished}`);
  console.log(`photos expected (known) : ${imagesExpected} across ${imagesExpectedKnown} car(s)`);
  console.log(`legacy records (no flags): ${legacyRecords}`);
  console.log(`cars translationFailed  : ${translationFailedCars}`);
  console.log(`report written to       : ${REPORT_FILE}`);
  console.log('─ worst offenders ─');
  for (const w of report.worstCars.slice(0, 10)) {
    console.log(`  ${w.id}: ${w.attention} slot(s) need attention · ${w.published}/${w.expected ?? '?'} photos`);
  }
}

main();
