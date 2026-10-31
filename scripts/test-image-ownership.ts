/**
 * scripts/test-image-ownership.ts — acceptance tests for the photo ownership
 * rule (src/lib/image-ownership.ts). No framework, no dependencies:
 *
 *   node scripts/test-image-ownership.ts
 *
 * Fixture 1 is a REAL kleinanzeigen ad page (fetched 2026-10-29, kept in
 * scripts/fixtures/): its ad declares 17 photos while the page carries 29
 * ad-photo identities — 12 belong to OTHER ads printed below the listing
 * (the seller's other cars + "Das könnte Ihnen auch gefallen"). That mix is
 * exactly the bug the ownership rule exists to kill.
 */

import { readFileSync } from 'node:fs';
import { extractOwnedImages, dedupeImageUrls, imageIdentity } from '../src/lib/image-ownership.ts';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
    console.log(`  ✔ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const U = (prefix: string) => `https://img.kleinanzeigen.de/api/v1/prod-ads/images/${prefix.slice(0, 2)}/${prefix}-0000-4000-8000-${prefix}00000000?rule=$_59.JPG`;

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[1] REAL PAGE — the VW Golf Plus fixture');
const fixture = readFileSync(new URL('./fixtures/kleinanzeigen-golf-plus.html', import.meta.url), 'utf-8');
const real = extractOwnedImages(fixture);

const OWNED = [
  'acfcd37c', '6f39b7dc', '4c99dd65', '7178ed1b', '761a44f2', 'c65bf193',
  '4a1fba06', 'd7af82fa', '36317a1d', '3e38efee', '0ee231d9', '8bf0de10',
  '35cc36df', '5573d966', '53b78e0f', 'efea5814', '31c8aa7b',
];
const FOREIGN = [
  'e1f0b459', // seller's other ad — VW Golf Sportsvan
  '6ace34b1', // seller's other ad — VW Passat Variant
  '5af41ba9', // "Das könnte" — Golf 7 Limousine (B&S Automobile)
  '606b96c6', // "Das könnte" — VW Golf VI
];

check('method is jsonld-title-zone', real.method === 'jsonld-title-zone', `got ${real.method}`);
check(`exactly 17 owned photos (got ${real.images.length})`, real.images.length === 17);
check('declared == 17', real.declared === 17, `got ${real.declared}`);
check(`foreignDropped == 12 (got ${real.foreignDropped})`, real.foreignDropped === 12);
check(`pageImageCount == 29 (got ${real.pageImageCount})`, real.pageImageCount === 29);
const ownedBlob = real.images.join('\n');
check('every own photo is claimed', OWNED.every(id => ownedBlob.includes(id)));
check('no foreign photo is claimed', FOREIGN.every(id => !ownedBlob.includes(id)),
  FOREIGN.filter(id => ownedBlob.includes(id)).join(','));
check('no warnings on a healthy page', real.warnings.length === 0, real.warnings.join(' | '));

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[2] DUPLICATE TITLE below the boundary — the worst case');
const dup = `
<html><body>
<h1 id="viewad-title">VW <b>Golf</b> Plus aus 1. Hand</h1>
<script type="application/ld+json">{"@type":"ImageObject","title":"VW Golf Plus aus 1. Hand","contentUrl":"${U('aaaaaaaa')}"}</script>
<div class="galleryimage"><img src="${U('bbbbbbbb')}" /></div>
<div id="viewad-extra">extra</div>
<script type="application/ld+json">{"@type":"ImageObject","title":"VW Golf Plus aus 1. Hand","contentUrl":"${U('cccccccc')}"}</script>
<div class="aditem-image"><img src="${U('cccccccc')}" /></div>
</body></html>`;
const dupRes = extractOwnedImages(dup);
check('claims both in-zone photos (JSON-LD + <img>)', dupRes.images.length === 2 &&
  dupRes.images.join('').includes('aaaaaaaa') && dupRes.images.join('').includes('bbbbbbbb'), dupRes.images.join(','));
check('rejects the same-title intruder below the boundary', !dupRes.images.join('').includes('cccccccc'));
check('counts the intruder as foreign', dupRes.foreignDropped === 1, `got ${dupRes.foreignDropped}`);

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[3] NO JSON-LD — dom-zone fallback');
const noLd = `
<html><body>
<h1 id="viewad-title">Opel Astra</h1>
<div class="galleryimage"><img src="${U('dddddddd')}" data-imgsrc="${U('eeeeeeee')}" /></div>
<div id="viewad-description">text</div>
<img src="${U('ffffffff')}" />
</body></html>`;
const noLdRes = extractOwnedImages(noLd);
check('falls back to in-zone <img> URLs', noLdRes.method === 'dom-zone', `got ${noLdRes.method}`);
check('keeps both in-zone photos', noLdRes.images.length === 2, `got ${noLdRes.images.length}`);
check('drops the below-boundary photo', !noLdRes.images.join('').includes('ffffffff'));
check('warns about the fallback', noLdRes.warnings.some(w => w.includes('fell back')));

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[4] NO BOUNDARY MARKER — title match alone, with a warning');
const noBoundary = `
<html><body>
<h1 id="viewad-title">BMW 118i</h1>
<script type="application/ld+json">{"@type":"ImageObject","title":"BMW 118i","contentUrl":"${U('abababab')}"}</script>
<script type="application/ld+json">{"@type":"ImageObject","title":"Audi A3","contentUrl":"${U('cdcdcdcd')}"}</script>
</body></html>`;
const nb = extractOwnedImages(noBoundary);
check('method jsonld-title', nb.method === 'jsonld-title', `got ${nb.method}`);
check('claims only the titled photo', nb.images.length === 1 && nb.images[0].includes('abababab'));
check('warns about the missing boundary', nb.warnings.some(w => w.includes('ownership boundary')));

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[5] ZONE CONTRADICTION — never drop real photos (invariant I2)');
const weird = `
<html><body>
<h1 id="viewad-title">Nissan Pathfinder</h1>
<div id="viewad-description">moved up in a redesign</div>
<script type="application/ld+json">{"@type":"ImageObject","title":"Nissan Pathfinder","contentUrl":"${U('11111111')}"}</script>
<script type="application/ld+json">{"@type":"ImageObject","title":"Nissan Pathfinder","contentUrl":"${U('22222222')}"}</script>
<script type="application/ld+json">{"@type":"ImageObject","title":"Nissan Pathfinder","contentUrl":"${U('33333333')}"}</script>
</body></html>`;
const wz = extractOwnedImages(weird);
check('relaxes the zone filter instead of dropping', wz.method === 'jsonld-title' && wz.images.length === 3,
  `got ${wz.method}/${wz.images.length}`);
check('warns about the relaxation', wz.warnings.some(w => w.includes('relaxed')));

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[6] FOREIGN-ONLY PAGE — the quarantine signal');
const foreignOnly = `
<html><body>
<h1 id="viewad-title">Mercedes C180</h1>
<script type="application/ld+json">{"@type":"ImageObject","title":"Some Other Car","contentUrl":"${U('99999999')}"}</script>
<div class="aditem-image"><img src="${U('88888888')}" /></div>
</body></html>`;
const fo = extractOwnedImages(foreignOnly);
check('claims nothing', fo.images.length === 0 && fo.method === 'none', `got ${fo.method}/${fo.images.length}`);
check('reports the page carries photos', fo.pageImageCount === 2, `got ${fo.pageImageCount}`);
check('warns "structure changed?"', fo.warnings.some(w => w.includes('structure changed')));

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[7] EMPTY PAGE');
const empty = extractOwnedImages('<html><body><p>no ad here</p></body></html>');
check('method none, zero warnings', empty.method === 'none' && empty.images.length === 0 && empty.warnings.length === 0);

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[8] IDENTITY & DE-DUP — ?rule= variants are one photo');
const v1 = 'https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/a1?rule=$_59.JPG';
const v2 = 'https://img.kleinanzeigen.de/api/v1/prod-ads/images/aa/a1?rule=$_2.AUTO';
check('identity strips the transformation query', imageIdentity(v1) === imageIdentity(v2));
check('dedupe keeps the first variant', dedupeImageUrls([v1, v2]).length === 1 && dedupeImageUrls([v1, v2])[0] === v1);
check('distinct photos never merge', dedupeImageUrls([v1, U('zzzzzzzz')]).length === 2);

// ─────────────────────────────────────────────────────────────────────────────
console.log(`\n${failed === 0 ? 'ALL TESTS PASSED' : 'FAILURES'}: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
