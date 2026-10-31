/**
 * scripts/verify-photo-ownership.ts — DRY-RUN of the photo cleanup.
 *
 * For every published car with a kleinanzeigen ad id, fetch its ad page,
 * run the ownership extractor, and print:
 *
 *   published  = photos on the website today
 *   owned      = photos the extractor claims (what the next sync publishes)
 *   foreign    = photos of OTHER ads currently mixed into the gallery
 *
 * Nothing is downloaded, written or deleted — this is the "before" picture
 * the dealer confirms with ONE sync click. Run:
 *
 *   node scripts/verify-photo-ownership.ts
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { extractOwnedImages } from '../src/lib/image-ownership.ts';

const UPLOADS = join(process.cwd(), 'public', 'uploads', 'cars');
const JOBS = join(process.cwd(), 'data', 'jobs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ── ad URLs from the job archives ────────────────────────────────────────────
const urlsByAdId = new Map<string, string>();
if (existsSync(JOBS)) {
  for (const f of readdirSync(JOBS).filter(f => f.endsWith('.json'))) {
    const raw = readFileSync(join(JOBS, f), 'utf-8');
    for (const m of raw.matchAll(/https:\/\/www\.kleinanzeigen\.de\/s-anzeige\/[^"\\\s]+/g)) {
      const idm = m[0].match(/\/(\d{6,})-\d+-\d+$/);
      if (idm) urlsByAdId.set(idm[1], m[0]);
    }
  }
}

// ── published cars ───────────────────────────────────────────────────────────
interface Row { id: string; externalId: string; published: number; owned: number; foreign: number; method: string; note: string; }

async function fetchPage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'de-DE,de;q=0.9',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (/Just a moment|cf-chl/i.test(html)) return null;
    return html;
  } catch {
    return null;
  }
}

const rows: Row[] = [];
for (const dir of readdirSync(UPLOADS)) {
  const carFile = join(UPLOADS, dir, 'car.json');
  if (!existsSync(carFile)) continue;
  const car = JSON.parse(readFileSync(carFile, 'utf-8'));
  const published = (car.images ?? []).length;
  const externalId = String(car.externalId ?? '');
  const url = urlsByAdId.get(externalId);
  if (!url) {
    rows.push({ id: car.id, externalId, published, owned: -1, foreign: -1, method: '-', note: 'no ad URL in job archives' });
    continue;
  }
  const html = await fetchPage(url);
  if (!html) {
    rows.push({ id: car.id, externalId, published, owned: -1, foreign: -1, method: '-', note: 'fetch failed' });
    continue;
  }
  const owned = extractOwnedImages(html);
  rows.push({
    id: car.id,
    externalId,
    published,
    owned: owned.images.length,
    foreign: owned.foreignDropped,
    method: owned.method,
    note: owned.warnings.join(' | '),
  });
  await new Promise(r => setTimeout(r, 700));
}

console.log('\ncar                              extId       published  owned  foreign  method');
console.log('─'.repeat(96));
for (const r of rows) {
  const pad = (s: string, n: number) => s.padEnd(n).slice(0, n);
  console.log(
    `${pad(r.id, 32)} ${pad(r.externalId, 11)} ${pad(String(r.published), 10)} ${pad(String(r.owned), 6)} ${pad(String(r.foreign), 8)} ${r.method}${r.note ? `  ⚠ ${r.note}` : ''}`,
  );
}
const totalPub = rows.reduce((a, r) => a + r.published, 0);
const totalOwn = rows.reduce((a, r) => a + Math.max(r.owned, 0), 0);
const totalFor = rows.reduce((a, r) => a + Math.max(r.foreign, 0), 0);
console.log('─'.repeat(96));
console.log(`TOTAL                            ${''.padEnd(11)} ${String(totalPub).padEnd(10)} ${String(totalOwn).padEnd(6)} ${totalFor}`);
console.log('\n(next sync: every gallery is rebuilt from the OWNED list — foreign photos are removed permanently)');
