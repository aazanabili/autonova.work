/**
 * scripts/test-translation-fill.ts — regression tests for the automatic
 * translation trigger of the manual save path (issue #14). No framework, no
 * dependencies (same convention as scripts/test-image-ownership.ts):
 *
 *   node scripts/test-translation-fill.ts
 *
 * The REAL modules are exercised — `src/lib/translate-car.ts` with its real
 * contract guard (`guardTranslation` / `finalizeFieldContract` /
 * `collectUntranslated` from `src/lib/import-pipeline.ts`) — only the
 * third-party translation API is replaced by a fake (the `translate` test
 * seam). A tiny `module.registerHooks` alias hook maps `@/` to `src/` so the
 * project's import aliases resolve under plain Node.
 *
 * What the issue demands and what each block proves:
 *  - the translation service is triggered when en/ar text is missing
 *    (AC: auto-sync / manual add / link import all share this trigger);
 *  - the car TITLE and universal values (numbers, units, codes, brand
 *    names) are bypassed by the auto-translation logic (AC);
 *  - text the admin already typed is never overwritten;
 *  - failures are logged and leave explicit gaps — never a silent mirror;
 *  - known automotive enum values are filled from the static dictionary
 *    without an API roundtrip and never overwrite admin text (issue #16);
 *  - a PARTIAL round (the model dropping specs / technical data / features)
 *    marks the car as still needing translation, and the sync repair gate
 *    acts on EVERY recorded gap — those bilingual fields used to stay empty
 *    or untranslated forever (issue #20).
 */

import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ─── alias hook: `@/x` → `<repo>/src/x[.ts]` ─────────────────────────────────
// `module.registerHooks` is Node >= 22.15 (the same runtime that executes the
// repo's other dependency-free test scripts); the pinned @types/node@20 does
// not know it, hence the narrow structural cast.
type ResolveHook = (
  specifier: string,
  context: { parentURL?: string },
  nextResolve: (s: string, c: unknown) => unknown,
) => unknown;
const nodeModule = (await import('node:module')) as unknown as {
  registerHooks: (hooks: { resolve: ResolveHook }) => void;
};
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
nodeModule.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const base = path.join(SRC, specifier.slice(2));
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (existsSync(cand) && statSync(cand).isFile()) {
          return { url: pathToFileURL(cand).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { fillMissingMl, needsMlTranslation, verbatimTitle, isLanguageNeutral, needsTranslationRepair } = await import('../src/lib/ml-contract.ts');
const { translateCarFields } = await import('../src/lib/translate-car.ts');
const { lookupAutomotiveTerm, applyAutomotiveDictionary } = await import('../src/lib/automotive-dictionary.ts');
type GermanOnlyFields = import('../src/lib/translation-service.ts').GermanOnlyFields;
type Car = import('../src/types/index.ts').Car;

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

// ─────────────────────────────────────────────────────────────────────────────
console.log('\n[1] fillMissingMl — only empty slots are filled, admin text is kept');
{
  const admin = { de: 'Klimaanlage', en: 'Admin typed this', ar: '' };
  const filled = fillMissingMl(admin, { de: 'Klimaanlage', en: 'Air conditioning', ar: 'تكييف' });
  check('keeps the admin-typed English', filled.en === 'Admin typed this', JSON.stringify(filled));
  check('fills the empty Arabic slot', filled.ar === 'تكييف', JSON.stringify(filled));
  check('keeps the German source', filled.de === 'Klimaanlage');

  const untouched = fillMissingMl({ de: 'Unfallfrei', en: '', ar: '' }, undefined);
  check('no source → slots stay empty', untouched.en === '' && untouched.ar === '');

  const noSource = fillMissingMl({ de: '', en: 'Only English', ar: '' }, { de: '', en: 'Model English', ar: 'موديل' });
  check('empty German → nothing is translated', noSource.en === 'Only English' && noSource.ar === '');
}

console.log('\n[2] universal values are BYPASSED — never translated or converted (AC)');
{
  // The model misbehaves: it converts the unit. The fill must ignore it.
  const hostile = fillMissingMl({ de: '98.210 km', en: '', ar: '' }, { de: '98.210 km', en: '61,000 mi', ar: '٩٨٢١٠ ميل' });
  check('"98.210 km" stays verbatim in en (model output ignored)', hostile.en === '98.210 km', hostile.en);
  check('"98.210 km" stays verbatim in ar (model output ignored)', hostile.ar === '98.210 km', hostile.ar);

  const brand = fillMissingMl({ de: 'BMW', en: '', ar: '' }, { de: 'BMW', en: 'Bavarian Motor Works', ar: 'بي إم دبليو' });
  check('brand names stay verbatim (AC: brand names excluded)', brand.en === 'BMW' && brand.ar === 'BMW');

  const code = fillMissingMl({ de: '04/2026', en: '', ar: '' }, { de: '04/2026', en: 'April 2026', ar: 'أبريل ٢٠٢٦' });
  check('date codes stay verbatim', code.en === '04/2026' && code.ar === '04/2026');

  const legacy = fillMissingMl('Sitzheizung', { de: 'Sitzheizung', en: 'Heated seats', ar: 'مقاعد مدفأة' });
  check('legacy plain strings are verbatim by definition', legacy.en === 'Sitzheizung' && legacy.ar === 'Sitzheizung');
}

console.log('\n[3] needsMlTranslation — the trigger gate for the translation service');
{
  check('lexical gap triggers the service', needsMlTranslation({ de: 'Benzin', en: '', ar: '' }) === true);
  check('partial gap triggers the service', needsMlTranslation({ de: 'Benzin', en: 'Petrol', ar: '' }) === true);
  check('complete slot does not trigger', needsMlTranslation({ de: 'Benzin', en: 'Petrol', ar: 'بنزين' }) === false);
  check('universal value never triggers', needsMlTranslation({ de: '136 PS', en: '', ar: '' }) === false);
  check('plain string never triggers (verbatim)', needsMlTranslation('Sitzheizung') === false);
  check('empty slot never triggers', needsMlTranslation({ de: '', en: '', ar: '' }) === false);
  check('undefined never triggers', needsMlTranslation(undefined) === false);
}

console.log('\n[4] title is verbatim by decree — never translated (AC)');
{
  const t = verbatimTitle('BMW 118i Advantage | NAVI | AHK');
  check('identical in every language', t.de === t.en && t.en === t.ar && t.de === 'BMW 118i Advantage | NAVI | AHK');
  check('a complete title never triggers translation', needsMlTranslation(t) === false);
  check('universals detected: km/PS/date/code/brand', ['98.210 km', '136 PS', '04/2026', '1.5 TSI', 'BMW'].every(isLanguageNeutral));
  check('lexical text is NOT universal', ['Benzin', 'Klimaanlage', 'Unfallfrei'].every((s) => !isLanguageNeutral(s)));
}

// ─── end-to-end through the real pipeline (fake service only) ────────────────

const DE_DESC = 'Zum Verkauf steht dieses gepflegte Fahrzeug mit Sitzheizung und Anhängerkupplung.';

function fakeTranslate(overrides: Partial<GermanOnlyFields> = {}, fail = false) {
  let calls = 0;
  const translate = async (fields: GermanOnlyFields): Promise<GermanOnlyFields> => {
    calls += 1;
    if (fail) throw new Error('OpenCode Go returned 502: upstream down');
    return {
      ...fields,
      // Hostile output on purpose: unit converted, brand "translated", and a
      // wrong title translation — the guard and the fill must neutralise all
      // three.
      brand: { de: 'BMW', en: 'Bavarian Motor Works', ar: 'بي إم دبليو' },
      title: { de: fields.title.de, en: 'MODEL TITLE TRANSLATION', ar: 'ترجمة العنوان' },
      description: { de: fields.description.de, en: 'This well-kept vehicle comes with heated seats and a tow bar.', ar: 'هذه السيارة المعقمة والمستعملة بعناية تأتي مع مقاعد مدفأة ونظام جر مدمج.' },
      specs: (fields.specs ?? []).map((s) => ({
        ...s,
        value: typeof s.value === 'object' && s.value
          ? { de: s.value.de, en: s.value.de === '136 PS' ? '136 hp' : 'Petrol', ar: s.value.de === '136 PS' ? '١٣٦ حصان' : 'بنزين' }
          : s.value,
      })),
      technicalData: (fields.technicalData ?? []).map((t) => ({
        ...t,
        label: t.label ? { de: t.label.de, en: 'Mileage', ar: 'المسافة المقطوعة' } : t.label,
      })),
      features: (fields.features ?? []).map((f) => ({ de: f.de, en: 'Heated seats', ar: 'مقاعد مدفأة' })),
      ...overrides,
    };
  };
  return { translate, calls: () => calls };
}

function scenarioCar(): Car {
  return {
    id: 'bmw-118i-test',
    // Plain-string title: must come back byte-identical (AC).
    title: 'BMW 118i Advantage | NAVI | AHK | SHZ',
    brand: { de: 'BMW', en: '', ar: '' },
    model: { de: '118', en: '', ar: '' },
    description: { de: DE_DESC, en: '', ar: '' },
    price: '11.100 €',
    year: '2019',
    mileage: '64.000 km',
    image: '',
    specs: [
      { icon: 'fa-horse', labelKey: 'cars.tech.power', value: { de: '136 PS', en: '', ar: '' } },
      { icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Benzin', en: '', ar: '' } },
    ],
    features: [{ de: 'Sitzheizung', en: '', ar: '' }],
    technicalData: [{ label: { de: 'Kilometerstand', en: '', ar: '' }, value: { de: '64.000 km', en: '', ar: '' } }],
  };
}

console.log('\n[5] translateCarFields — a German-only car gets en/ar text (issue #14)');
{
  const fake = fakeTranslate();
  const result = await translateCarFields(scenarioCar(), { translate: fake.translate });
  const car = result.car;
  const desc = car.description as { en: string; ar: string };
  check('the translation service WAS triggered', result.translationRan && fake.calls() === 1);
  check('description.en filled', desc.en.startsWith('This well-kept'), JSON.stringify(car.description).slice(0, 80));
  check('description.ar filled', desc.ar.startsWith('هذه'));
  check('spec value translated (Benzin)', (car.specs[1].value as { en: string }).en === 'Petrol');
  check('feature translated (Sitzheizung)', (car.features![0] as { en: string }).en === 'Heated seats');
  check('technicalData label translated', (car.technicalData![0].label as { en: string }).en === 'Mileage' && (car.technicalData![0].label as { ar: string }).ar === 'المسافة المقطوعة');
  check('TITLE untouched despite model output (AC)', car.title === 'BMW 118i Advantage | NAVI | AHK | SHZ');
  check('universal spec stays verbatim (136 PS → not "136 hp") (AC)', (car.specs[0].value as { en: string; ar: string }).en === '136 PS' && (car.specs[0].value as { ar: string }).ar === '136 PS');
  check('universal mileage row stays verbatim (AC)', (car.technicalData![0].value as { en: string }).en === '64.000 km');
  check('brand name NOT "translated" (AC)', (car.brand as { en: string }).en === 'BMW' && (car.brand as { ar: string }).ar === 'BMW');
  check('no translation gaps remain', Array.isArray(car.untranslated) && car.untranslated.length === 0, JSON.stringify(car.untranslated));
  check('not marked failed', car.translationFailed === false);
}

console.log('\n[6] translateCarFields — admin-typed text is never overwritten');
{
  const fake = fakeTranslate();
  const car = scenarioCar();
  car.description = { de: DE_DESC, en: 'The admin wrote this English by hand.', ar: '' };
  const result = await translateCarFields(car, { translate: fake.translate });
  const desc = result.car.description as { en: string; ar: string };
  check('admin English kept', desc.en === 'The admin wrote this English by hand.', desc.en);
  check('missing Arabic still generated', desc.ar.startsWith('هذه'), desc.ar);
}

console.log('\n[7] translateCarFields — service failure: logged, explicit gaps, no silent mirror (AC)');
{
  const fake = fakeTranslate({}, true);
  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); };
  let result;
  try {
    result = await translateCarFields(scenarioCar(), { translate: fake.translate });
  } finally {
    console.error = origError;
  }
  const car = result.car;
  check('failure is logged (AC: error logging)', errors.some((e) => e.includes('translation failed')), errors.join(' | '));
  check('marked translationFailed', car.translationFailed === true);
  const desc = car.description as { en: string; ar: string };
  check('en/ar stay EMPTY — never a German mirror', desc.en === '' && desc.ar === '', JSON.stringify(desc));
  check('gaps recorded on the record', Array.isArray(car.untranslated) && car.untranslated.includes('description.en') && car.untranslated.includes('description.ar'), JSON.stringify(car.untranslated));
  check('universal values still verbatim after failure', (car.specs[0].value as { en: string }).en === '136 PS');
  check('save is never blocked — a car object is returned', car.id === 'bmw-118i-test');
}

console.log('\n[8] translateCarFields — no service call when nothing needs translating');
{
  const fake = fakeTranslate();
  const car = scenarioCar();
  car.description = { de: DE_DESC, en: 'Complete English description text.', ar: 'وصف عربي كامل.' };
  car.brand = { de: 'BMW', en: 'BMW', ar: 'BMW' };
  car.model = { de: '118', en: '118', ar: '118' };
  car.specs = [
    { icon: 'fa-horse', labelKey: 'cars.tech.power', value: { de: '136 PS', en: '136 PS', ar: '136 PS' } },
    { icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Benzin', en: 'Petrol', ar: 'بنزين' } },
  ];
  car.features = [{ de: 'Sitzheizung', en: 'Heated seats', ar: 'مقاعد مدفأة' }];
  car.technicalData = [{ label: { de: 'Kilometerstand', en: 'Mileage', ar: 'المسافة' }, value: { de: '64.000 km', en: '64.000 km', ar: '64.000 km' } }];
  const result = await translateCarFields(car, { translate: fake.translate });
  check('service NOT called for a complete car', result.translationRan === false && fake.calls() === 0);
  check('no gaps, no failure', (result.car.untranslated ?? []).length === 0 && result.car.translationFailed === false);
}

console.log('\n[9] translateCarFields — universal-only gaps are filled locally, no service call');
{
  const fake = fakeTranslate();
  const car = scenarioCar();
  car.description = { de: DE_DESC, en: 'Complete English description text.', ar: 'وصف عربي كامل.' };
  car.brand = { de: 'BMW', en: 'BMW', ar: 'BMW' };
  car.model = { de: '118', en: '118', ar: '118' };
  car.features = [{ de: 'Sitzheizung', en: 'Heated seats', ar: 'مقاعد مدفأة' }];
  car.specs = [{ icon: 'fa-horse', labelKey: 'cars.tech.power', value: { de: '136 PS', en: '', ar: '' } }];
  car.technicalData = [{ label: { de: 'Kilometerstand', en: 'Mileage', ar: 'المسافة' }, value: { de: '64.000 km', en: '', ar: '' } }];
  const result = await translateCarFields(car, { translate: fake.translate });
  check('service NOT called (only universal gaps)', result.translationRan === false && fake.calls() === 0);
  check('"136 PS" filled verbatim', (result.car.specs[0].value as { en: string }).en === '136 PS');
  check('"64.000 km" filled verbatim', (result.car.technicalData![0].value as { ar: string }).ar === '64.000 km');
}

// ─── automotive dictionary (issue #16) ──────────────────────────────────────

console.log('\n[10] automotive dictionary — static mapping for known enum values');
{
  const fuel = lookupAutomotiveTerm('Benzin');
  check('fuel: Benzin → Petrol / بنزين', fuel?.en === 'Petrol' && fuel?.ar === 'بنزين', JSON.stringify(fuel));
  const trans = lookupAutomotiveTerm('Automatik');
  check('transmission: Automatik → Automatic / أوتوماتيك', trans?.en === 'Automatic' && trans?.ar === 'أوتوماتيك');
  check('condition matched despite umlauts', lookupAutomotiveTerm('Unbeschädigtes Fahrzeug')?.en === 'Accident-free vehicle');
  check('category matched despite "/" spacing', lookupAutomotiveTerm('SUV / Geländewagen')?.en === 'SUV/Off-road vehicle');
  check('unknown values are left to the translation service', lookupAutomotiveTerm('Elektrische Fensterheber') === undefined);

  const rows = {
    specs: [{ icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Diesel', en: '', ar: '' } }],
    technicalData: [{ labelKey: 'cars.transmission', value: { de: 'Manuell', en: 'Custom admin text', ar: '' } }],
  };
  const filled = applyAutomotiveDictionary(rows);
  check('fill: empty slot filled with the standard term', (filled.specs[0].value as { en: string; ar: string }).en === 'Diesel' && (filled.specs[0].value as { ar: string }).ar === 'ديزل');
  check('fill: admin text kept, empty slot filled', (filled.technicalData[0].value as { en: string; ar: string }).en === 'Custom admin text' && (filled.technicalData[0].value as { ar: string }).ar === 'يدوي');
  const enforced = applyAutomotiveDictionary(rows, 'enforce');
  check('enforce: canonical term wins on ingestion paths', (enforced.technicalData[0].value as { en: string }).en === 'Manual');
  const plain = applyAutomotiveDictionary({ specs: [{ icon: 'x', value: 'Sitzheizung' }] });
  check('legacy plain strings stay untouched', plain.specs[0].value === 'Sitzheizung');
}

console.log('\n[11] translateCarFields — known enums are filled WITHOUT a service call (issue #16)');
{
  const fake = fakeTranslate();
  const car = scenarioCar();
  // Everything lexical is translated except known enum values.
  car.description = { de: DE_DESC, en: 'Complete English description text.', ar: 'وصف عربي كامل.' };
  car.brand = { de: 'BMW', en: 'BMW', ar: 'BMW' };
  car.model = { de: '118', en: '118', ar: '118' };
  car.features = [{ de: 'Sitzheizung', en: 'Heated seats', ar: 'مقاعد مدفأة' }];
  car.specs = [{ icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Benzin', en: '', ar: '' } }];
  car.technicalData = [{
    label: { de: 'Fahrzeugzustand', en: 'Condition', ar: 'حالة السيارة' },
    value: { de: 'Unbeschädigtes Fahrzeug', en: '', ar: '' },
  }];
  const result = await translateCarFields(car, { translate: fake.translate });
  check('service NOT called — the dictionary covered every gap', result.translationRan === false && fake.calls() === 0);
  check('Benzin filled from the dictionary', (result.car.specs[0].value as { en: string; ar: string }).en === 'Petrol' && (result.car.specs[0].value as { ar: string }).ar === 'بنزين');
  check('condition filled from the dictionary', (result.car.technicalData![0].value as { en: string; ar: string }).en === 'Accident-free vehicle' && (result.car.technicalData![0].value as { ar: string }).ar === 'مركبة غير متضررة');
  check('no gaps remain', (result.car.untranslated ?? []).length === 0, JSON.stringify(result.car.untranslated));
  check('not marked failed', result.car.translationFailed === false);
}

console.log('\n[12] translateCarFields — the dictionary never overwrites admin text');
{
  const fake = fakeTranslate({}, true); // the service fails on purpose
  const errors: string[] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); };
  let result;
  try {
    const car = scenarioCar();
    car.specs = [{ icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Benzin', en: 'Admin term', ar: '' } }];
    result = await translateCarFields(car, { translate: fake.translate });
  } finally {
    console.error = origError;
  }
  const value = result.car.specs[0].value as { en: string; ar: string };
  check('admin-typed English kept even though it differs from the dictionary', value.en === 'Admin term', value.en);
  check('empty Arabic still filled from the dictionary', value.ar === 'بنزين', value.ar);
  check('the slot is no longer a recorded gap', !(result.car.untranslated ?? []).some((k) => k.startsWith('specs.0.value')), JSON.stringify(result.car.untranslated));
}

// ─── issue #20: partial rounds must mark the car; every gap gets repaired ────

console.log('\n[13] translateCarFields — a PARTIAL round marks the car for repair (issue #20)');
{
  // The model translates the description but returns NO specs / technicalData
  // / features arrays. Those slots keep German with EMPTY en/ar — and the car
  // must NOT look "done": `translationFailed` is what makes the sync repair
  // pass retry it (it used to stay false for non-critical gaps, and the
  // bilingual fields of those sections stayed empty forever).
  const fake = fakeTranslate({ specs: [], technicalData: [], features: [] });
  const car = scenarioCar();
  // A spec value the dictionary does NOT cover — otherwise no gap could remain.
  car.specs = [
    { icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { de: 'Benzin', en: '', ar: '' } },
    { icon: 'fa-couch', labelKey: 'cars.tech.interior', value: { de: 'Alcantara', en: '', ar: '' } },
  ];
  const result = await translateCarFields(car, { translate: fake.translate });
  const gaps = result.car.untranslated ?? [];
  check('the translation service WAS called', result.translationRan && fake.calls() === 1);
  check('description still translated', (result.car.description as { en: string }).en.startsWith('This well-kept'), JSON.stringify(result.car.description).slice(0, 80));
  check('feature gaps recorded', gaps.some((k) => k.startsWith('features.')), JSON.stringify(gaps));
  check('technicalData gaps recorded', gaps.some((k) => k.startsWith('technicalData.')), JSON.stringify(gaps));
  check('spec gaps recorded (unmapped value, empty en/ar)', gaps.some((k) => k.startsWith('specs.1.value')), JSON.stringify(gaps));
  check('a PARTIAL round marks the car as needing translation', result.translationFailed === true);
  check('the German source survives untouched', (result.car.features?.[0] as { de: string } | undefined)?.de === 'Sitzheizung');
}

console.log('\n[14] needsTranslationRepair — the sync repairs EVERY recorded gap (issue #20)');
{
  const base = scenarioCar();
  const clean = { ...base, translationFailed: false, untranslated: [] as string[] };
  check('a complete car needs no repair', needsTranslationRepair(clean) === false);
  const failedRound = { ...base, translationFailed: true, untranslated: [] as string[] };
  check('a failed round needs repair', needsTranslationRepair(failedRound) === true);
  // THE regression: specs / technicalData / features gaps used to be IGNORED
  // by the repair gate ("only the CRITICAL fields decide") — the contract had
  // recorded them and every later sync left them empty or untranslated.
  for (const gap of ['specs.0.value.en', 'technicalData.3.value.ar', 'features.2.en', 'description.ar']) {
    const gapped = { ...base, translationFailed: false, untranslated: [gap] };
    check(`recorded gap "${gap}" triggers the repair`, needsTranslationRepair(gapped) === true);
  }
  const mirrored = {
    ...base,
    translationFailed: false,
    untranslated: [] as string[],
    features: [{ de: 'Sitzheizung', en: 'Sitzheizung', ar: 'Sitzheizung' }],
  };
  check('a legacy silent mirror still triggers the repair', needsTranslationRepair(mirrored) === true);
}

console.log(`\n${failed === 0 ? 'ALL TESTS PASSED' : 'TESTS FAILED'}: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
