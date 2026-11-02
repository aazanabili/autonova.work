/**
 * scripts/migrate-titles-verbatim.mjs
 *
 * ONE-TIME migration (dealer decree, 2026-11-02): the car title is
 * `verbatim` — identical in every language and NEVER translated.
 *
 * For every car record on disk this script:
 *   • forces title = { de, en: de, ar: de } when the title is a
 *     MultiLingualString (plain-string titles are already identical across
 *     languages and are left alone);
 *   • strips stale `title.*` markers from `Car.untranslated` — a title can
 *     never carry a translation gap.
 *
 * Writes a report to data/migrations/ and prints a summary. Run with:
 *   node scripts/migrate-titles-verbatim.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const UPLOADS_DIR = path.join(ROOT, 'public', 'uploads', 'cars');
const MIGRATIONS_DIR = path.join(ROOT, 'data', 'migrations');

if (!fs.existsSync(UPLOADS_DIR)) {
  console.error(`No cars directory at ${UPLOADS_DIR} — nothing to migrate.`);
  process.exit(1);
}

const report = {
  ranAt: new Date().toISOString(),
  decree: 'titles are verbatim — identical in every language, never translated',
  carsScanned: 0,
  titlesFixed: 0,
  gapMarkersStripped: 0,
  changed: [],
};

for (const dir of fs.readdirSync(UPLOADS_DIR)) {
  const carDir = path.join(UPLOADS_DIR, dir);
  if (!fs.statSync(carDir).isDirectory()) continue;
  const carFile = path.join(carDir, 'car.json');
  if (!fs.existsSync(carFile)) continue;

  let car;
  try {
    car = JSON.parse(fs.readFileSync(carFile, 'utf-8'));
  } catch {
    continue; // skip corrupt records — the sync engine reports those elsewhere
  }
  if (!car || !car.id) continue;
  report.carsScanned += 1;

  let dirty = false;

  if (car.title && typeof car.title === 'object') {
    const de = String(car.title.de ?? '').trim();
    const en = String(car.title.en ?? '').trim();
    const ar = String(car.title.ar ?? '').trim();
    if (en !== de || ar !== de || car.title.de !== de) {
      car.title = { de, en: de, ar: de };
      report.titlesFixed += 1;
      dirty = true;
    }
  }

  if (Array.isArray(car.untranslated)) {
    const kept = car.untranslated.filter(k => !String(k).startsWith('title.'));
    if (kept.length !== car.untranslated.length) {
      report.gapMarkersStripped += car.untranslated.length - kept.length;
      car.untranslated = kept;
      dirty = true;
    }
  }

  if (dirty) {
    fs.writeFileSync(carFile, JSON.stringify(car, null, 2));
    report.changed.push({ id: car.id, externalId: car.externalId ?? null });
  }
}

fs.mkdirSync(MIGRATIONS_DIR, { recursive: true });
const reportFile = path.join(MIGRATIONS_DIR, `titles-verbatim-${report.ranAt.replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));

console.log(`Scanned ${report.carsScanned} car(s).`);
console.log(`Titles forced to verbatim: ${report.titlesFixed}`);
console.log(`Stale title.* gap markers stripped: ${report.gapMarkersStripped}`);
console.log(`Report: ${reportFile}`);
