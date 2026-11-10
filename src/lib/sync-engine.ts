/**
 * src/lib/sync-engine.ts
 *
 * Mirrors a kleinanzeigen seller's inventory into the website.
 *
 * Design rules (they exist because of measured failures, not theory):
 *
 *  1. THE LINK IS THE AUTHORITY. A car that is not in the seller's list does
 *     not exist on this website — it is DELETED, permanently. Not archived,
 *     not hidden: gone, together with its images.
 *  2. COMPLETENESS MUST BE PROVEN BEFORE ANYTHING IS DELETED. A truncated
 *     upstream list is byte-for-byte indistinguishable from a complete one,
 *     so the engine walks every `pageNum` page until one comes back empty and
 *     refuses to delete when that walk failed, when a single ad could not be
 *     fetched, or when the remote count collapsed against the last verified
 *     run.
 *  3. The plan is written to disk BEFORE anything is applied, so a crashed
 *     run leaves a journal that can be inspected — and re-applied.
 *  4. The German source is authoritative. The translation layer may only
 *     ADD English and Arabic — `guardTranslation()` enforces that.
 *  5. The natural key is the kleinanzeigen ad id (`externalId`), never the
 *     site's slug.
 *  6. Everything that is scraped lives in a TEMP directory
 *     (`data/sync-tmp/<jobId>`) and is deleted when the job ends — in every
 *     terminal state. Nothing is ever staged inside `public/`.
 *  7. Deleting is a one-way door, so it is guarded three times: the
 *     completeness witness (every page walked, zero fetch errors), a numeric
 *     guard against a collapsed upstream list, and an explicit confirmation
 *     from the dealer. There is NO archive and NO undo — a removed car is
 *     gone, record and photos, which is exactly why the deletion is the only
 *     step that needs a human's yes.
 *  8. A sync must FAIL LOUDLY rather than publish half a car. When the staged
 *     photos no longer exist (an expired plan), applying is REFUSED instead
 *     of writing records whose image files were never published.
 *  9. "Changed" means the GERMAN content changed. A different English or
 *     Arabic sentence is not a change: it is model drift, and letting it in
 *     turns the plan into noise the dealer learns to ignore.
 */

import crypto from 'crypto';
import path from 'path';
import { existsSync } from 'fs';
import { promises as fs } from 'fs';
import {
  deleteCar,
  getAllCars,
  saveCar,
} from '@/lib/cars-db';
import { parseKleinanzeigenListing, parsedListingToFields } from '@/lib/kleinanzeigen-parser';
import { fetchSellerListings, type SellerListing } from '@/lib/kleinanzeigen-seller';
import { applyAutomotiveDictionary } from '@/lib/automotive-dictionary';
import { translateFields, type GermanOnlyFields } from '@/lib/translation-service';
import {
  collectUntranslated,
  downloadImage,
  fetchListing,
  formatMileage,
  formatPrice,
  finalizeFieldContract,
  guardTranslation,
  isNegotiable,
  slugify,
  uniqueSlug,
} from '@/lib/import-pipeline';
import { canonicalizeVerbatim, needsTranslationRepair, verbatimMl } from '@/lib/ml-contract';
import { dedupeImageUrls, imageIdentity } from '@/lib/image-ownership';
import type { Car, CarSpec, CarTechnicalData, MultiLingualString } from '@/types';

// The identity / de-duplication primitives live in image-ownership.ts (the
// ownership extractor needs them and must stay dependency-free). Re-exported
// here to keep this module's public API stable.
export { dedupeImageUrls, imageIdentity } from '@/lib/image-ownership';

const JOBS_DIR = path.join(process.cwd(), 'data', 'jobs');
const SYNC_TMP_ROOT = path.join(process.cwd(), 'data', 'sync-tmp');
/** Old photo folders are parked HERE — never inside the public web root. */
const TRASH_DIR = path.join(process.cwd(), 'data', 'sync-trash');
const STATE_FILE = path.join(process.cwd(), 'data', 'sync-state.json');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');
const LOCK_FILE = path.join(JOBS_DIR, '.lock');

/**
 * kleinanzeigen ads carry 10–40 photos (after de-duplicating the `?rule=`
 * variants of the same photo). The dealer asked for EVERY photo of every car,
 * so the cap is only a hard stop against a broken page, not a policy.
 */
const MAX_IMAGES_PER_CAR = 40;
/** A single car can take 300s (fetch + images + translation) — be patient. */
const JOB_STALE_MS = 20 * 60 * 1000;
/** A plan nobody confirmed within this window expires (its staging is gone). */
const APPROVAL_TTL_MS = 3 * 24 * 60 * 60 * 1000;
/** How many finished runs the on-disk journal keeps. */
const JOB_HISTORY = 5;
/** Bumped whenever a stored plan could no longer be applied safely. */
const PLAN_VERSION = 2;
/** Politeness delay between upstream requests (plus jitter). */
const UPSTREAM_DELAY_MS = 600;
/** The remote count may not collapse below this share of the last verified run. */
const REMOVAL_GUARD_RATIO = 0.6;

export type SyncPhase =
  | 'fetching'
  | 'planning'
  | 'awaiting_approval'
  | 'applying'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface SyncFieldChange {
  key: string;
  label: string;
  from: string;
  to: string;
}

export interface SyncNewCar {
  externalId: string;
  title: string;
  price: string;
  url: string;
  /** The car to be created. Images are staged in the temp dir, not published. */
  car: Car;
  stagedDir: string;
  /**
   * True when the staged folder MUST exist at apply time. A plan whose
   * staging was swept away is refused — never published half-empty.
   */
  expectImages: boolean;
}

export interface SyncChangedCar {
  externalId: string;
  carId: string;
  title: string;
  changes: SyncFieldChange[];
  car: Car;
  stagedDir: string;
  /** See `SyncNewCar.expectImages`. */
  expectImages: boolean;
}

export interface SyncRemovalCandidate {
  carId: string;
  externalId: string;
  title: string;
  price: string;
  reason: 'absent-from-source';
  /** When the car was FIRST seen missing (verified runs only). */
  firstMissingAt: string | null;
  /** Consecutive VERIFIED runs this car has been missing from the link. */
  missingRuns: number;
  /**
   * True when the scheduled mode may delete this car WITHOUT a human:
   * the absence was observed in at least two consecutive verified runs
   * (one missing run is a network incident, two are a fact).
   */
  autoDeletable: boolean;
}

export interface SyncRemovalGuard {
  /** True only when every safety gate is open. */
  allowed: boolean;
  /** Machine readable reason — the UI shows it to the dealer. */
  reason:
    | 'ok'
    | 'incomplete-list'
    | 'ad-fetch-errors'
    | 'empty-list'
    | 'remote-count-dropped'
    | 'no-baseline';
  message: string;
}

export interface SyncPlan {
  /**
   * The engine version that built this plan. A plan is a recipe for writing
   * to disk — one built by an older engine may reference staging folders or
   * hash semantics that no longer exist, so applying it is refused instead of
   * silently corrupting car records.
   */
  version?: number;
  createdAt: string;
  userId: string;
  sellerName: string | null;
  /** The completeness witness — false means "do not delete a single car". */
  complete: boolean;
  totalRemote: number;
  pagesFetched: number;
  newCars: SyncNewCar[];
  changedCars: SyncChangedCar[];
  removedCars: SyncRemovalCandidate[];
  unchanged: number;
  warnings: string[];
  errors: string[];
  removalGuard: SyncRemovalGuard;
}

export interface SyncJob {
  id: string;
  phase: SyncPhase;
  userId: string;
  /**
   * Who started the run. `manual` is the dealer's button (removals need one
   * explicit confirmation); `scheduled` is the 10:00 / 17:00 automatic run
   * (removals happen on their own, but ONLY for two-run-confirmed absences
   * and ONLY when every safety gate is open).
   */
  mode?: 'manual' | 'scheduled';
  startedAt: string;
  finishedAt?: string;
  heartbeatAt: string;
  total: number;
  done: number;
  current: string | null;
  error?: string;
  plan?: SyncPlan;
  applied?: { created: number; updated: number; removed: number };
}

// ─── persistent sync state ────────────────────────────────────────────────────

/**
 * One car's absence record — the evidence behind an unattended deletion.
 *
 * "Gone forever" is measured, not assumed: ONE missing run is a network
 * incident, TWO consecutive VERIFIED runs are a fact. Only verified runs
 * bump `runs` — a truncated or errored list proves nothing.
 */
export interface SyncAbsence {
  carId: string;
  title: string;
  /** First VERIFIED run that saw the car missing. */
  firstMissingAt: string;
  lastMissingAt: string;
  /** Consecutive VERIFIED runs the car has been missing from the link. */
  runs: number;
}

export interface SyncState {
  /** Remote count of the last fully verified sync — the guard's baseline. */
  baselineRemoteCount: number | null;
  lastVerifiedAt: string | null;
  /** Absence ledger, keyed by kleinanzeigen ad id. */
  absences?: Record<string, SyncAbsence>;
}

const EMPTY_STATE: SyncState = { baselineRemoteCount: null, lastVerifiedAt: null };

async function readState(): Promise<SyncState> {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SyncState>;
    const absences: Record<string, SyncAbsence> = {};
    for (const [key, value] of Object.entries(parsed.absences ?? {})) {
      const a = value as Partial<SyncAbsence>;
      if (a && typeof a.carId === 'string' && typeof a.firstMissingAt === 'string') {
        absences[key] = {
          carId: a.carId,
          title: String(a.title ?? ''),
          firstMissingAt: a.firstMissingAt,
          lastMissingAt: String(a.lastMissingAt ?? a.firstMissingAt),
          runs: typeof a.runs === 'number' && a.runs > 0 ? Math.floor(a.runs) : 1,
        };
      }
    }
    return {
      baselineRemoteCount:
        typeof parsed.baselineRemoteCount === 'number' ? parsed.baselineRemoteCount : null,
      lastVerifiedAt: typeof parsed.lastVerifiedAt === 'string' ? parsed.lastVerifiedAt : null,
      absences,
    };
  } catch {
    return { ...EMPTY_STATE, absences: {} };
  }
}

async function writeState(state: SyncState): Promise<void> {
  await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
  await fs.writeFile(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

// ─── job persistence ──────────────────────────────────────────────────────────

async function writeJob(job: SyncJob): Promise<void> {
  await fs.mkdir(JOBS_DIR, { recursive: true });
  await fs.writeFile(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job, null, 2), 'utf-8');
}

export async function getSyncJob(jobId: string): Promise<SyncJob | null> {
  const safe = jobId.replace(/[^a-z0-9-]/gi, '');
  if (!safe) return null;
  const file = path.join(JOBS_DIR, `${safe}.json`);
  if (!existsSync(file)) return null;
  try {
    const job = JSON.parse(await fs.readFile(file, 'utf-8')) as SyncJob;
    // A job whose heartbeat stopped is dead (the server restarted or the
    // process was killed). Say what actually happened instead of claiming
    // that nothing was applied — the job may have died half-way through.
    if (
      (job.phase === 'fetching' || job.phase === 'planning' || job.phase === 'applying') &&
      Date.now() - new Date(job.heartbeatAt).getTime() > JOB_STALE_MS
    ) {
      job.phase = 'failed';
      const done = job.applied;
      job.error = done && (done.created + done.updated + done.removed > 0)
        ? `The sync was interrupted (server restart or network loss). ${done.created} created, ${done.updated} updated, ${done.removed} removed before it stopped.`
        : 'The sync was interrupted (server restart or network loss). Nothing was applied.';
      job.finishedAt = new Date().toISOString();
      await writeJob(job);
      await cleanupJobTemp(job.id);
    } else if (
      // An unconfirmed plan cannot live forever: its staged photos are temp
      // files and they are swept. Expiring the plan is honest — better than
      // offering an "apply" button that would publish dead image links.
      job.phase === 'awaiting_approval' &&
      Date.now() - new Date(job.heartbeatAt).getTime() > APPROVAL_TTL_MS
    ) {
      job.phase = 'cancelled';
      job.error = 'This sync plan expired before it was confirmed. Run the sync again.';
      job.finishedAt = new Date().toISOString();
      job.heartbeatAt = job.finishedAt;
      await writeJob(job);
      await cleanupJobTemp(job.id);
    }
    return job;
  } catch {
    return null;
  }
}

export async function listSyncJobs(limit = 10): Promise<SyncJob[]> {
  if (!existsSync(JOBS_DIR)) return [];
  const files = (await fs.readdir(JOBS_DIR)).filter(f => f.endsWith('.json'));
  const jobs: SyncJob[] = [];
  for (const f of files) {
    try {
      jobs.push(JSON.parse(await fs.readFile(path.join(JOBS_DIR, f), 'utf-8')) as SyncJob);
    } catch { /* skip */ }
  }
  jobs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return jobs.slice(0, limit);
}

/**
 * Keeps the job journal from becoming a shadow archive.
 *
 * Every plan carries full copies of the cars it created or updated (title,
 * description, image list). Left alone, `data/jobs` grows forever and quietly
 * re-creates the archive the dealer explicitly refused. Only the last
 * `JOB_HISTORY` finished runs survive, and a live or unconfirmed job is never
 * removed.
 */
async function pruneJobs(keep = JOB_HISTORY): Promise<void> {
  if (!existsSync(JOBS_DIR)) return;
  const files = (await fs.readdir(JOBS_DIR)).filter(f => f.endsWith('.json'));
  const entries: Array<{ file: string; startedAt: string; phase: SyncPhase }> = [];
  for (const file of files) {
    try {
      const job = JSON.parse(await fs.readFile(path.join(JOBS_DIR, file), 'utf-8')) as SyncJob;
      entries.push({ file, startedAt: job.startedAt, phase: job.phase });
    } catch { /* skip an unreadable journal */ }
  }
  entries.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const entry of entries.slice(keep)) {
    if (
      entry.phase === 'fetching' ||
      entry.phase === 'planning' ||
      entry.phase === 'applying' ||
      entry.phase === 'awaiting_approval'
    ) {
      continue;
    }
    await fs.rm(path.join(JOBS_DIR, entry.file), { force: true }).catch(() => {});
  }
}

// ─── single-flight lock ──────────────────────────────────────────────────────

async function acquireLock(jobId: string): Promise<boolean> {
  await fs.mkdir(JOBS_DIR, { recursive: true });
  const payload = JSON.stringify({ jobId, at: new Date().toISOString() });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fs.writeFile(LOCK_FILE, payload, { encoding: 'utf-8', flag: 'wx' });
      return true;
    } catch {
      // A lock exists. Is it stale (the owner died)?
      try {
        const raw = JSON.parse(await fs.readFile(LOCK_FILE, 'utf-8')) as { at?: string };
        const age = Date.now() - new Date(raw.at || 0).getTime();
        if (age > JOB_STALE_MS) {
          await fs.rm(LOCK_FILE, { force: true }).catch(() => {});
          continue;
        }
      } catch { /* ignore */ }
      return false;
    }
  }
  return false;
}

async function releaseLock(jobId: string): Promise<void> {
  try {
    const raw = JSON.parse(await fs.readFile(LOCK_FILE, 'utf-8')) as { jobId?: string };
    if (raw.jobId === jobId) await fs.rm(LOCK_FILE, { force: true }).catch(() => {});
  } catch { /* ignore */ }
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function mlText(value: string | MultiLingualString | undefined, lang: 'de' | 'en' | 'ar'): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[lang] || '';
}

function carTitle(car: Car): string {
  return mlText(car.title, 'de') || (car.title as string) || car.id;
}

/**
 * The fields the dealer is shown in the plan.
 *
 * German only, plus the structural counts. English and Arabic are NOT
 * compared: they are generated text, and a differently-worded translation is
 * not a change in the car. (Comparing them produced "9 changed" runs on an
 * inventory nothing had touched — and a plan the dealer learns to ignore is a
 * deletion gate nobody reads.)
 */
const MANAGED_FIELDS: Array<{ key: string; label: string; get: (c: Car) => string }> = [
  { key: 'price', label: 'Price', get: c => c.price || '' },
  { key: 'year', label: 'Year', get: c => c.year || '' },
  { key: 'mileage', label: 'Mileage', get: c => c.mileage || '' },
  { key: 'negotiable', label: 'Negotiable', get: c => (c.negotiable ? 'yes' : 'no') },
  { key: 'brand.de', label: 'Brand (DE)', get: c => mlText(c.brand, 'de') },
  { key: 'model.de', label: 'Model (DE)', get: c => mlText(c.model, 'de') },
  { key: 'title.de', label: 'Title (DE)', get: c => mlText(c.title, 'de') },
  { key: 'description.de', label: 'Description (DE)', get: c => mlText(c.description, 'de') },
  { key: 'features', label: 'Features', get: c => String((c.features || []).length) },
  { key: 'technicalData', label: 'Technical data', get: c => String((c.technicalData || []).length) },
  { key: 'photos', label: 'Photos', get: c => String((c.images || []).length) },
];

function truncate(value: string, max = 140): string {
  const v = (value || '').replace(/\s+/g, ' ').trim();
  return v.length > max ? `${v.slice(0, max)}…` : v;
}

/** Collapses whitespace runs — a reformatted page is not a content change. */
function normalizeText(value: string | undefined): string {
  return (value || '').replace(/\s+/g, ' ').trim();
}

/** The German text of a (possibly plain) value. */
function mlDe(value: string | MultiLingualString | undefined): string {
  if (!value) return '';
  return typeof value === 'string' ? normalizeText(value) : normalizeText(value.de);
}

/** The stable sort key of a spec / technical-data row. */
function rowKey(row: { labelKey?: string; label?: MultiLingualString }): string {
  return row.labelKey || (row.label ? row.label.de : '');
}

/**
 * The semantic payload of the upstream (German) content — the shared core of
 * every content hash below. The same rules make it trustworthy:
 *  - it covers EVERY field the card shows, `technicalData` and `specs`
 *    included. A change to "Anzahl Türen" must be a change.
 *  - ordered lists are sorted by their stable key before hashing, so a page
 *    that merely reorders its rows is not a change. (Blinding the hash was
 *    the old bug; making it order-sensitive would be the new one.)
 *
 * English/Arabic are deliberately absent: they are model output, and their
 * drift is not a change in the car.
 */
function sourceTextPayload(fields: GermanOnlyFields): Record<string, unknown> {
  const sortRows = (rows: Array<{ labelKey?: string; label?: MultiLingualString; value?: string | MultiLingualString }>) =>
    rows
      .map(row => [rowKey(row), mlDe(row.value)] as [string, string])
      .sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));

  return {
    brand: mlDe(fields.brand),
    model: mlDe(fields.model),
    title: mlDe(fields.title),
    description: mlDe(fields.description),
    price: normalizeText(fields.price),
    year: normalizeText(fields.year),
    mileage: normalizeText(fields.mileage),
    features: (fields.features || []).map(f => mlDe(f)).sort((a, b) => a.localeCompare(b)),
    technicalData: sortRows(fields.technicalData || []),
    specs: sortRows(fields.specs || []),
  };
}

function hash32(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 32);
}

/**
 * Hash of the German TEXT only. This is the `sourceHash` stored from now on.
 *
 * The split matters: a photo repair must never re-run the translation AI and
 * a text edit must never re-download the gallery. With one mixed hash either
 * event looked like "the whole car changed".
 */
export function hashText(fields: GermanOnlyFields): string {
  return hash32(sourceTextPayload(fields));
}

/**
 * Hash of the OWNED image identities (in gallery order) — the "did the
 * gallery change?" marker, stored as `imagesHash`.
 */
export function hashImages(imageUrls: string[]): string {
  return hash32(imageUrls.map(imageIdentity));
}

/**
 * LEGACY content hash (German text + images in one value) — kept only so
 * records written by the pre-split engine can still be recognised as
 * "unchanged". Do not store it on new records.
 */
export function hashSource(fields: GermanOnlyFields, imageUrls: string[]): string {
  return hash32({ ...sourceTextPayload(fields), images: imageUrls.map(imageIdentity) });
}

async function politeDelay(): Promise<void> {
  const jitter = Math.floor(Math.random() * 250);
  await new Promise(resolve => setTimeout(resolve, UPSTREAM_DELAY_MS + jitter));
}

// ─── temp directory ───────────────────────────────────────────────────────────

/** The temp dir of a job — everything scraped lives here, nothing else. */
export function jobTempDir(jobId: string): string {
  return path.join(SYNC_TMP_ROOT, jobId.replace(/[^a-z0-9-]/gi, ''));
}

/** Removes the whole temp dir of a job. Safe to call twice. */
export async function cleanupJobTemp(jobId: string): Promise<void> {
  const dir = jobTempDir(jobId);
  if (!dir || !dir.startsWith(path.resolve(SYNC_TMP_ROOT) + path.sep)) return;
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}

/** Removes temp dirs of jobs that died long ago. */
export async function sweepOrphanTempDirs(maxAgeMs = 24 * 60 * 60 * 1000): Promise<number> {
  const now = Date.now();
  let removed = 0;

  const sweep = async (root: string) => {
    if (!existsSync(root)) return;
    for (const entry of await fs.readdir(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(root, entry.name);
      try {
        const stat = await fs.stat(dir);
        if (now - stat.mtimeMs > maxAgeMs) {
          await fs.rm(dir, { recursive: true, force: true });
          removed += 1;
        }
      } catch { /* ignore */ }
    }
  };

  // Sync staging + abandoned import staging. Both are scraper workspaces and
  // must not pile up on the disk. The trash holds photo folders that were
  // swapped out during a publish — it must not become a shadow archive.
  await sweep(SYNC_TMP_ROOT);
  await sweep(path.join(process.cwd(), 'data', 'import-tmp'));
  await sweep(TRASH_DIR);
  return removed;
}

// ─── building one car ─────────────────────────────────────────────────────────

interface BuiltCar {
  car: Car;
  stagedDir: string;
  warnings: string[];
  /**
   * True only when at least one photo really landed in the staging folder.
   * An empty staging folder must never be published over a car's existing
   * photos — that would wipe them and leave dead links on the card.
   */
  staged: boolean;
}

interface ListingFields {
  germanFields: GermanOnlyFields;
  /** The OWNED photos of this ad (post-cap) — foreign ad photos never appear. */
  sourceImages: string[];
  /** Owned photos the link exposes after de-duplication — parity ledger's expected count. */
  photosExpected: number;
  /** Owned photos that exist upstream but did not fit into the cap. */
  droppedImages: number;
  /** LEGACY text+images hash — only for recognising pre-split records. */
  hash: string;
  /** German-text hash — the `sourceHash` stored from now on. */
  textHash: string;
  /** Owned-gallery hash — the `imagesHash` stored from now on. */
  imagesHash: string;
  /** Foreign ad photos the ownership extractor excluded (for the job journal). */
  imagesForeign: number;
  /** What the page declares for THIS ad (its title-matched photo count). */
  imagesDeclared: number;
  imageWarnings: string[];
}

/**
 * Fetches the ad page and derives the German fields + the OWNED upstream
 * image list. This is everything the "did anything change?" decision needs —
 * no image is downloaded and no AI is called yet.
 */
async function fetchListingFields(
  url: string,
  signal: AbortSignal | undefined,
  sourceDir: string,
): Promise<ListingFields & { html: string }> {
  const html = await fetchListing(url, signal);
  // The raw page is evidence — it lives in the temp dir until the job ends.
  await fs.mkdir(sourceDir, { recursive: true });
  await fs.writeFile(path.join(sourceDir, 'ad.html'), html, 'utf-8');

  const parsed = parseKleinanzeigenListing(html, url);
  // A page without its <h1> title means the structure changed — the
  // ownership rules cannot be trusted on it. Fail this car loudly instead of
  // publishing an empty or wrong gallery.
  if (!parsed.title) {
    throw new Error(
      'The page has no recognisable <h1 id="viewad-title"> — the upstream structure may have changed. Nothing was extracted.',
    );
  }
  const germanFields = parsedListingToFields(parsed);
  const uniqueImages = dedupeImageUrls(parsed.imageUrls);
  const sourceImages = uniqueImages.slice(0, MAX_IMAGES_PER_CAR);
  return {
    germanFields,
    sourceImages,
    photosExpected: uniqueImages.length,
    droppedImages: uniqueImages.length - sourceImages.length,
    hash: hashSource(germanFields, sourceImages),
    textHash: hashText(germanFields),
    imagesHash: hashImages(sourceImages),
    imagesForeign: parsed.imagesForeign,
    imagesDeclared: parsed.imagesDeclared,
    imageWarnings: parsed.imageWarnings,
    html,
  };
}

/**
 * Canonises the value slots of one row family before a car is written: a
 * short value the translator legitimately kept identical in every language
 * ("Mercedes Benz", "Bluetooth") becomes a PLAIN STRING — the canonical
 * `verbatim` state that `isSilentMirror` never flags. Labels stay
 * multilingual objects: a mirrored label is a model echo the guard rejects
 * as a gap, never a canonical state.
 */
function canonicalizeRows<T extends CarSpec | CarTechnicalData>(rows: T[]): T[] {
  return rows.map((row) => ({
    ...row,
    ...(row.value != null ? { value: canonicalizeVerbatim(row.value) } : {}),
  }));
}

/**
 * Rebuilds the German field set from a car on disk, preserving its existing
 * translations — used by image-repair passes that must never wipe en/ar by
 * going through the German source again.
 */
function fieldsFromCar(car: Car, german: GermanOnlyFields): GermanOnlyFields {
  // A non-empty plain string is the canonical `verbatim` state — NOT a gap.
  // Expanding it to the fresh German parse (whose en/ar are empty) used to
  // fake an "untranslated" gap on every image-repair pass and drag the car
  // through the translation AI on every sync, forever.
  const ml = (v: string | MultiLingualString | undefined, fallback: MultiLingualString): MultiLingualString =>
    v && typeof v === 'object' ? v : typeof v === 'string' && v.trim() ? verbatimMl(v) : fallback;
  return {
    brand: ml(car.brand, german.brand),
    model: ml(car.model, german.model),
    title: ml(car.title, german.title),
    description: ml(car.description, german.description),
    price: german.price,
    year: german.year,
    mileage: german.mileage,
    specs: (car.specs?.length ? car.specs : german.specs) as GermanOnlyFields['specs'],
    technicalData: (car.technicalData?.length ? car.technicalData : german.technicalData) as GermanOnlyFields['technicalData'],
    // Same contract as `ml` above: plain-string features are `verbatim` by
    // definition — never an empty-en/ar gap.
    features: (car.features ?? []).map(f => (typeof f === 'object' ? f : verbatimMl(f))),
    images: german.images,
  };
}

// The translation-repair decision (`needsTranslationRepair`) lives in
// ml-contract.ts — the translation contract owns "does this car still need
// a translation round" (issue #20).

/**
 * True when the German source content of `existing` is semantically the same
 * as what the page just yielded.
 *
 * This is what makes OLD records recognisable as "unchanged": their
 * `sourceHash` mixed text and the old (polluted) image list, so a photo-only
 * cleanup would look like "the whole car changed" and drag every car through
 * the translation AI again. The photo repair must never do that (invariant:
 * an image repair does not re-translate, a text change does not re-download
 * images). Only used as a fast path — a mismatch forces nothing by itself.
 */
function germanContentUnchanged(
  existing: Car,
  german: GermanOnlyFields,
  listing: SellerListing,
): boolean {
  const norm = (v: string | MultiLingualString | undefined): string => {
    const s = typeof v === 'string' ? v : (v?.de ?? '');
    return (s || '').replace(/\s+/g, ' ').trim();
  };
  const rowSig = (rows: Array<{ labelKey?: string; label?: MultiLingualString; value?: string | MultiLingualString }> = []) =>
    JSON.stringify(rows.map(r => `${r.labelKey || norm(r.label)}\u0000${norm(r.value)}`).sort());
  const featureSig = (list: (string | MultiLingualString)[] = []) =>
    JSON.stringify(list.map(norm).sort());

  if (norm(existing.brand) !== norm(german.brand)) return false;
  if (norm(existing.model) !== norm(german.model)) return false;
  if (norm(existing.title) !== norm(german.title)) return false;
  if (norm(existing.description) !== norm(german.description)) return false;
  if (featureSig(existing.features) !== featureSig(german.features)) return false;
  if (rowSig(existing.specs) !== rowSig(german.specs)) return false;
  if (rowSig(existing.technicalData) !== rowSig(german.technicalData)) return false;
  // price / year / mileage are stored display-formatted — compare them the
  // same way buildCar builds them, or every legacy car looks "changed".
  if ((existing.price || '') !== formatPrice(german.price || listing.price)) return false;
  if ((existing.mileage || '') !== formatMileage(german.mileage || listing.mileage)) return false;
  if ((existing.year || '') !== (german.year || listing.firstRegistration || '')) return false;
  return true;
}

async function buildCar(
  listing: SellerListing,
  germanFields: GermanOnlyFields,
  sourceImages: string[],
  /** The German-TEXT hash (`hashText`) — the `sourceHash` stored on the car. */
  hash: string,
  /** The owned-gallery hash (`hashImages`) — the `imagesHash` stored on the car. */
  imagesHash: string,
  stagedDir: string,
  existing: Car | undefined,
  needImages: boolean,
  needTranslation: boolean,
  parity: { photosExpected: number; droppedImages: number },
  signal: AbortSignal | undefined,
): Promise<BuiltCar> {
  const warnings: string[] = [];

  // ── images (invariant I2: every photo of the link, or a recorded gap) ────
  const hosted: string[] = [];
  const missing: string[] = [];
  if (needImages) {
    for (let i = 0; i < sourceImages.length; i++) {
      if (signal?.aborted) throw new Error('cancelled');
      const url = await downloadImage(sourceImages[i], stagedDir, i, signal);
      if (url) hosted.push(url);
      else missing.push(imageIdentity(sourceImages[i]));
      await politeDelay();
    }
  }
  const images = hosted.length ? hosted : existing?.images ?? [];
  if (needImages && hosted.length < sourceImages.length) {
    // Silence here used to hide a car that lost half its gallery.
    warnings.push(
      `${sourceImages.length - hosted.length} of ${sourceImages.length} photo(s) could not be downloaded — retried on the next run`,
    );
  }
  if (needImages && parity.droppedImages > 0) {
    warnings.push(`${parity.droppedImages} photo(s) did not fit the cap ${MAX_IMAGES_PER_CAR} — gallery shorter than the link`);
  }

  // ── translation (best effort, guarded) ───────────────────────────────────
  // Dictionary / static mapping (issue #16): known automotive enum values
  // (fuel, transmission, condition, category …) get their standard en/ar
  // terms BEFORE the translation service is consulted — consistent
  // terminology, and no API roundtrip when the dictionary is all it needs.
  const seededFields = applyAutomotiveDictionary(germanFields);
  let finalFields: GermanOnlyFields = seededFields;
  let translationComplete = false;
  if (!needTranslation && existing) {
    // Image-repair-only pass: the translations on disk were already judged
    // complete — never call the AI again and never let a German-only rebuild
    // wipe them.
    finalFields = fieldsFromCar(existing, seededFields);
    translationComplete = !existing.translationFailed;
  } else if (collectUntranslated(seededFields).length === 0) {
    // Only known enum values were missing and the dictionary filled every
    // one of them — nothing left for the translation service to do. The
    // contract finalize still fills the language-neutral slots verbatim.
    finalFields = applyAutomotiveDictionary(finalizeFieldContract(seededFields), 'enforce');
    translationComplete = true;
  } else {
    try {
      const translated = await translateFields(seededFields, {
        signal,
        sessionId: `sync-${listing.externalId}`,
      });
      const guarded = guardTranslation(seededFields, translated);
      // `enforce`: the dictionary term is canonical for known enum values —
      // the model must never diverge from the standard terminology (and a
      // guard-cleared seeded slot is restored here).
      finalFields = applyAutomotiveDictionary(guarded.fields, 'enforce');
      warnings.push(...guarded.warnings);
      // ANY rejected slot marks the car as still needing translation (issue
      // #20): specs, technical data and feature gaps used to be ignored here,
      // so those bilingual fields stayed empty or untranslated forever.
      translationComplete = guarded.rejected.length === 0;
    } catch (err) {
      if (signal?.aborted) throw new Error('cancelled');
      warnings.push(
        `translation failed: ${err instanceof Error ? err.message : String(err)} — German kept`,
      );
      // Error logging (issue #14): a failure of the translation service must
      // be visible in the server log, not only in the job journal.
      console.error(
        `[sync:${listing.externalId}] translation failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      // The translation contract: language-neutral values stay verbatim, every
      // lexical slot keeps German with EMPTY en/ar — shown behind the explicit
      // "original from the seller" badge instead of a silent German mirror.
      // The dictionary still fills the known enum values (issue #16).
      finalFields = applyAutomotiveDictionary(finalizeFieldContract(seededFields), 'enforce');
      translationComplete = false;
    }
  }
  const untranslated = collectUntranslated(finalFields);
  // Zero gaps is the single definition of "translation complete" (issue #20):
  // in every branch a remaining gap must flag the car for the repair pass.
  if (untranslated.length > 0) translationComplete = false;

  const titleDe = finalFields.title?.de || listing.title;
  const price = formatPrice(finalFields.price || listing.price);
  const mileage = formatMileage(finalFields.mileage || listing.mileage);

  const car: Car = {
    id: existing?.id ?? uniqueSlug(slugify(titleDe) || `car-${listing.externalId}`, []),
    // Value slots are canonised on write (`canonicalizeVerbatim`): a short
    // value legitimately identical in every language ends as a plain string
    // instead of a triple mirror the corruption detector would flag forever.
    brand: canonicalizeVerbatim(finalFields.brand),
    model: canonicalizeVerbatim(finalFields.model),
    title: finalFields.title,
    description: canonicalizeVerbatim(finalFields.description),
    badge: undefined,
    price,
    year: finalFields.year || listing.firstRegistration || '',
    mileage,
    image: images[0] ?? existing?.image ?? '',
    images,
    // Photo parity ledger (invariant I2) — the numbers the dealer checks
    // against the link: how many photos the source has vs what is published.
    photosExpected: needImages ? parity.photosExpected : (existing?.photosExpected ?? parity.photosExpected),
    photosPublished: images.length,
    photosMissing: needImages ? missing : (existing?.photosMissing ?? []),
    imagesComplete: needImages
      ? missing.length === 0 && parity.droppedImages === 0
      : (existing?.imagesComplete ?? true),
    // The gallery hash is stored ONLY when the published gallery really is
    // the owned list. A partial download must stay "changed" so the next run
    // repairs it — freezing it here used to hide half a gallery forever.
    imagesHash: (needImages ? (missing.length === 0 && parity.droppedImages === 0) : true)
      ? imagesHash
      : existing?.imagesHash,
    specs: canonicalizeRows(finalFields.specs),
    technicalData: canonicalizeRows(finalFields.technicalData),
    features: finalFields.features.map(f => canonicalizeVerbatim(f) ?? f),
    negotiable: isNegotiable(listing.priceDisplay),
    featured: existing?.featured ?? false,
    externalId: listing.externalId,
    // The upstream hash is ALWAYS stored — it is the "did the German content
    // change?" marker. The translation state lives in its own flag, so a
    // failed translation is retried without re-downloading every image.
    sourceHash: hash,
    translationFailed: !translationComplete,
    untranslated,
  };

  return { car, stagedDir, warnings, staged: hosted.length > 0 };
}

// ─── the removal guard ────────────────────────────────────────────────────────

export function evaluateRemovalGuard(
  plan: Pick<SyncPlan, 'complete' | 'errors' | 'totalRemote'>,
  state: SyncState,
): SyncRemovalGuard {
  if (!plan.complete) {
    return {
      allowed: false,
      reason: 'incomplete-list',
      message: 'The upstream list could not be verified as complete — nothing is deleted.',
    };
  }
  if (plan.errors.length > 0) {
    return {
      allowed: false,
      reason: 'ad-fetch-errors',
      message: `${plan.errors.length} ad(s) could not be read — nothing is deleted.`,
    };
  }
  if (plan.totalRemote === 0) {
    return {
      allowed: false,
      reason: 'empty-list',
      message: 'The upstream list came back empty — nothing is deleted.',
    };
  }
  const baseline = state.baselineRemoteCount;
  if (baseline !== null) {
    const floor = Math.max(1, Math.floor(baseline * REMOVAL_GUARD_RATIO));
    if (plan.totalRemote < floor) {
      return {
        allowed: false,
        reason: 'remote-count-dropped',
        message: `The upstream list shrank from ${baseline} to ${plan.totalRemote} ads — nothing is deleted until the dealer confirms.`,
      };
    }
  }
  return { allowed: true, reason: 'ok', message: 'The upstream list is verified — deletions are allowed.' };
}

// ─── the job ──────────────────────────────────────────────────────────────────

export interface StartSyncOptions {
  userId: string;
  signal?: AbortSignal;
}

/** True when a sync job is currently running (fetching / planning / applying). */
export async function isSyncRunning(): Promise<boolean> {
  if (existsSync(LOCK_FILE)) return true;
  for (const job of await listSyncJobs(5)) {
    if (job.phase === 'fetching' || job.phase === 'planning' || job.phase === 'applying') return true;
  }
  return false;
}

export async function createSyncJob(
  userId: string,
  mode: 'manual' | 'scheduled' = 'manual',
): Promise<SyncJob> {
  const job: SyncJob = {
    id: crypto.randomUUID(),
    phase: 'fetching',
    userId,
    mode,
    startedAt: new Date().toISOString(),
    heartbeatAt: new Date().toISOString(),
    total: 0,
    done: 0,
    current: null,
  };
  // Single flight: only one sync may run at a time.
  const locked = await acquireLock(job.id);
  if (!locked) {
    throw new Error('A sync is already running. Wait for it to finish.');
  }
  await writeJob(job);
  return job;
}

/**
 * The AbortController of every running job. Cancelling a job has to abort
 * its work — otherwise the job keeps downloading photos and calling the AI
 * long after the dealer pressed "cancel".
 */
const activeJobControllers = new Map<string, AbortController>();

/**
 * Starts a job in the background and returns immediately. The engine owns
 * the abort controller, so `cancelSyncJob()` can really stop the work.
 */
export function startSyncJob(jobId: string): void {
  const controller = new AbortController();
  activeJobControllers.set(jobId, controller);
  void runSyncJob(jobId, controller.signal)
    .catch((err) => {
      console.error(`[sync ${jobId}] crashed:`, err);
    })
    .finally(() => {
      activeJobControllers.delete(jobId);
    });
}

/**
 * Runs the whole "fetch + plan" phase.
 *
 * The plan is written to disk and, when there is nothing to delete, applied
 * right away — the dealer clicks one button and the website mirrors the
 * link. Only a removal (the one irreversible step) needs a confirmation.
 */
export async function runSyncJob(jobId: string, signal: AbortSignal): Promise<void> {
  const job = await getSyncJob(jobId);
  if (!job) return;

  const tmpDir = jobTempDir(jobId);
  const plan: SyncPlan = {
    version: PLAN_VERSION,
    createdAt: new Date().toISOString(),
    userId: job.userId,
    sellerName: null,
    complete: false,
    totalRemote: 0,
    pagesFetched: 0,
    newCars: [],
    changedCars: [],
    removedCars: [],
    unchanged: 0,
    warnings: [],
    errors: [],
    removalGuard: { allowed: false, reason: 'incomplete-list', message: '' },
  };

  try {
    // Housekeeping first: clear scraper workspaces that no job owns any more.
    await sweepOrphanTempDirs();

    // ── step 1: the seller list (every page) ──────────────────────────────
    job.phase = 'fetching';
    job.heartbeatAt = new Date().toISOString();
    await writeJob(job);

    const list = await fetchSellerListings({ userId: job.userId, signal });
    plan.sellerName = list.sellerName;
    plan.complete = list.complete;
    plan.totalRemote = list.listings.length;
    plan.pagesFetched = list.pagesFetched;
    job.total = list.listings.length;
    job.heartbeatAt = new Date().toISOString();
    await writeJob(job);

    // The raw pages + the parsed index land in the temp dir — the dealer
    // asked for the scraped data to be a file, not a pile of memory.
    await fs.mkdir(tmpDir, { recursive: true });
    await fs.writeFile(
      path.join(tmpDir, 'list.html'),
      list.pages.map(p => `<!-- ===== page ${p.pageNum} ===== -->\n${p.html}`).join('\n'),
      'utf-8',
    );
    await fs.writeFile(
      path.join(tmpDir, 'list.json'),
      JSON.stringify(
        {
          userId: job.userId,
          sellerName: list.sellerName,
          pagesFetched: list.pagesFetched,
          complete: list.complete,
          totalRemote: list.listings.length,
          listings: list.listings,
        },
        null,
        2,
      ),
      'utf-8',
    );

    if (!list.complete) {
      plan.warnings.push(
        'The upstream list could not be verified as complete — no car is deleted.',
      );
    }
    if (list.listings.length === 0) {
      plan.errors.push('No listings were found for this seller.');
    }

    // ── step 2: per car ────────────────────────────────────────────────────
    job.phase = 'planning';
    await writeJob(job);

    const remoteIds = new Set(list.listings.map(l => l.externalId));
    const store = getAllCars();
    const storeByExternalId = new Map(
      store.filter(c => c.externalId).map(c => [c.externalId as string, c]),
    );
    // Ids that are already taken — a new car must never steal an existing slug.
    const takenIds = new Set(store.map(c => c.id));

    for (const listing of list.listings) {
      if (signal.aborted) throw new Error('cancelled');
      job.current = listing.title;
      job.heartbeatAt = new Date().toISOString();
      await writeJob(job);

      const existing = storeByExternalId.get(listing.externalId);
      const sourceDir = path.join(tmpDir, 'source', listing.externalId);

      try {
        // The ad page only — cheap, and enough to decide whether anything
        // changed. No image is downloaded and no AI is called for a car whose
        // upstream content is identical.
        const fields = await fetchListingFields(listing.url, signal, sourceDir);
        await fs.writeFile(
          path.join(sourceDir, 'fields.json'),
          JSON.stringify(
            { externalId: listing.externalId, hash: fields.hash, fields: fields.germanFields, images: fields.sourceImages },
            null,
            2,
          ),
          'utf-8',
        );
        await politeDelay();

        if (fields.droppedImages > 0) {
          plan.warnings.push(
            `${listing.externalId}: ${fields.droppedImages} photo(s) were left out (cap ${MAX_IMAGES_PER_CAR})`,
          );
        }

        // "Changed" means the GERMAN content changed (rule 9) — and the two
        // axes are INDEPENDENT (hash split):
        //   textUnchanged  → drives the translation decision;
        //   imagesChanged  → drives the gallery decision.
        // A photo repair must never re-translate; a text edit must never
        // re-download the gallery. `germanContentUnchanged` additionally
        // recognises pre-split records whose `sourceHash` still mixed text
        // and the old image list.
        const textUnchanged = Boolean(
          existing &&
            (existing.sourceHash === fields.textHash ||
              existing.sourceHash === fields.hash ||
              germanContentUnchanged(existing, fields.germanFields, listing)),
        );
        // Translation repair (issue #20): a failed round, ANY gap the
        // contract recorded — specs, technical data and features included;
        // they used to be excluded here ("only the CRITICAL fields decide")
        // and stayed empty or untranslated through every later sync — or a
        // legacy "silent mirror" (German copied into en/ar — those records
        // LOOK translated but are not).
        const translationMissing = Boolean(existing && needsTranslationRepair(existing));
        // Image repair (invariant I2): the link is the authority. If the
        // current extraction sees a different owned gallery than the one on
        // record — or a previous run recorded a gap — the gallery is rebuilt
        // EVEN WHEN the German content is unchanged. The fast path used to
        // freeze half-downloaded (and foreign-polluted) galleries forever.
        const publishedCount = existing?.images?.length ?? 0;
        const imagesIncomplete = !!existing && (
          existing.imagesComplete === false ||
          (existing.photosExpected != null && (existing.photosPublished ?? 0) < existing.photosExpected) ||
          fields.photosExpected > publishedCount
        );
        const imagesChanged =
          !existing || existing.imagesHash !== fields.imagesHash || imagesIncomplete;

        if (textUnchanged && !imagesChanged && !translationMissing) {
          plan.unchanged += 1;
          job.done += 1;
          job.heartbeatAt = new Date().toISOString();
          await writeJob(job);
          await fs.rm(sourceDir, { recursive: true, force: true }).catch(() => {});
          continue;
        }

        // The final id is decided ONCE, here — the plan, the staging folder
        // and the published folder must agree, or the image URLs break.
        const titleDe = fields.germanFields.title?.de || listing.title;
        const finalId = existing?.id ?? uniqueSlug(slugify(titleDe) || `car-${listing.externalId}`, takenIds);
        takenIds.add(finalId);

        // Images are re-downloaded only when the OWNED gallery really changed.
        // A missing translation never re-fetches 20 photos — and a gallery
        // repair never re-runs the AI.
        const needImages = imagesChanged;
        const needTranslation = !textUnchanged || translationMissing;
        const stagedDir = path.join(tmpDir, 'cars', finalId);
        const built = await buildCar(
          listing,
          fields.germanFields,
          fields.sourceImages,
          fields.textHash,
          fields.imagesHash,
          stagedDir,
          existing,
          needImages,
          needTranslation,
          { photosExpected: fields.photosExpected, droppedImages: fields.droppedImages },
          signal,
        );
        built.car.id = finalId;
        plan.warnings.push(...built.warnings.map(w => `${listing.externalId}: ${w}`));
        // The ownership extractor's report belongs in the journal: a gallery
        // that shrank is GOOD news here (foreign photos left), and the dealer
        // must see why.
        if (fields.imagesForeign > 0) {
          plan.warnings.push(
            `${listing.externalId}: ${fields.imagesForeign} photo(s) from OTHER ads were excluded from the gallery`,
          );
        }
        plan.warnings.push(...fields.imageWarnings.map(w => `${listing.externalId}: ${w}`));

        if (existing) {
          const changes: SyncFieldChange[] = [];
          for (const field of MANAGED_FIELDS) {
            const from = field.get(existing);
            const to = field.get(built.car);
            if (from !== to) {
              changes.push({ key: field.key, label: field.label, from: truncate(from), to: truncate(to) });
            }
          }
          // State-only repairs (photo parity ledger, gallery hash, translation
          // contract flags) change no visible text but MUST be persisted —
          // otherwise a repaired gap would be re-detected and re-repaired
          // forever. Checked BEFORE the generic content row, or a hash-format
          // migration would masquerade as a content change.
          const stateChanged =
            existing.imagesComplete !== built.car.imagesComplete ||
            existing.photosExpected !== built.car.photosExpected ||
            existing.photosPublished !== built.car.photosPublished ||
            (existing.photosMissing?.length ?? 0) !== (built.car.photosMissing?.length ?? 0) ||
            (existing.imagesHash ?? '') !== (built.car.imagesHash ?? '') ||
            Boolean(existing.translationFailed) !== Boolean(built.car.translationFailed) ||
            (existing.untranslated?.length ?? 0) !== (built.car.untranslated?.length ?? 0);
          if (changes.length === 0 && stateChanged) {
            changes.push({
              key: 'parity',
              label: 'Photo parity / translation state',
              from: `${existing.photosPublished ?? '?'}/${existing.photosExpected ?? '?'} photos · ${existing.untranslated?.length ?? 0} untranslated`,
              to: `${built.car.photosPublished}/${built.car.photosExpected} photos · ${built.car.untranslated?.length ?? 0} untranslated`,
            });
          }
          // The German text is identical but a spec row changed — the diff has
          // no row to show, yet the card WILL change. Say so explicitly instead
          // of listing the car with an empty table. Only a REAL German change
          // earns this row — never a hash-format migration.
          if (changes.length === 0 && !stateChanged && !textUnchanged) {
            changes.push({
              key: 'content',
              label: 'Content',
              from: 'same count, different values',
              to: 'updated',
            });
          }
          if (changes.length === 0 && !stateChanged && textUnchanged) {
            plan.unchanged += 1;
            await fs.rm(stagedDir, { recursive: true, force: true }).catch(() => {});
            await fs.rm(sourceDir, { recursive: true, force: true }).catch(() => {});
          } else {
            plan.changedCars.push({
              externalId: listing.externalId,
              carId: existing.id,
              title: listing.title,
              changes,
              car: built.car,
              stagedDir,
          expectImages: built.staged,
            });
          }
        } else {
          plan.newCars.push({
            externalId: listing.externalId,
            title: listing.title,
            price: listing.priceDisplay || formatPrice(listing.price),
            url: listing.url,
            car: built.car,
            stagedDir,
            expectImages: built.staged,
          });
        }
      } catch (err) {
        if (signal.aborted) throw new Error('cancelled');
        plan.errors.push(`${listing.externalId} (${listing.title}): ${err instanceof Error ? err.message : String(err)}`);
      }

      job.done += 1;
      job.heartbeatAt = new Date().toISOString();
      await writeJob(job);
    }

    // ── step 3: what disappeared upstream ─────────────────────────────────
    // Only cars that the LINK knows about can disappear. A car the dealer
    // entered by hand has no `externalId` — it is not part of the mirror and
    // must never be deleted by a sync.
    //
    // The ABSENCE LEDGER is updated only on a VERIFIED run (complete walk,
    // zero errors): a broken run proves nothing about the inventory and must
    // not advance any car toward deletion. A car that reappears clears its
    // record immediately — "absent forever" means consecutive, not cumulative.
    const verifiedRun = plan.complete && plan.errors.length === 0;
    const state = await readState();
    const absences: Record<string, SyncAbsence> = { ...(state.absences ?? {}) };
    const nowIso = new Date().toISOString();
    if (verifiedRun) {
      for (const externalId of Object.keys(absences)) {
        if (remoteIds.has(externalId) || !storeByExternalId.has(externalId)) {
          delete absences[externalId];
        }
      }
      for (const car of store) {
        if (!car.externalId) continue;
        if (remoteIds.has(car.externalId)) continue;
        const previous = absences[car.externalId];
        absences[car.externalId] = {
          carId: car.id,
          title: carTitle(car),
          firstMissingAt: previous?.firstMissingAt ?? nowIso,
          lastMissingAt: nowIso,
          runs: (previous?.runs ?? 0) + 1,
        };
      }
      // Persisted BEFORE the apply decision: a crash must not lose the count.
      await writeState({ ...state, absences });
    }
    for (const car of store) {
      if (!car.externalId) continue;
      if (remoteIds.has(car.externalId)) continue;
      const record = absences[car.externalId];
      const missingRuns = record?.runs ?? 0;
      plan.removedCars.push({
        carId: car.id,
        externalId: car.externalId,
        title: carTitle(car),
        price: car.price || '',
        reason: 'absent-from-source',
        firstMissingAt: record?.firstMissingAt ?? null,
        missingRuns,
        // Two VERIFIED runs minimum. The removal guard is an ADDITIONAL veto
        // on top of this — a collapsed upstream list stops deletions even
        // when the absence itself is confirmed.
        autoDeletable: missingRuns >= 2,
      });
    }

    plan.removalGuard = evaluateRemovalGuard(plan, await readState());

    // ── step 4: apply, or wait for the confirmation ───────────────────────
    // The plan ALWAYS goes to disk first — the apply reads the job from disk,
    // and a crashed run must leave a journal behind.
    job.plan = plan;
    job.current = null;
    job.heartbeatAt = new Date().toISOString();
    await writeJob(job);

    if (plan.removedCars.length === 0) {
      // Nothing irreversible — the dealer gets a one-click sync.
      await applySyncPlan(job.id, { confirmRemovalCarIds: [] });
      return;
    }

    if (job.mode === 'scheduled') {
      // The automatic run mirrors the link WITHOUT a human:
      //   • additions and updates always apply (they are reversible by the
      //     next run — the link remains the authority);
      //   • deletions apply only for TWO-run-confirmed absences, and only
      //     when the removal guard is open. The collapse gate is NEVER
      //     acknowledged here — a human is the only one allowed to open it.
      const autoIds = plan.removalGuard.allowed
        ? plan.removedCars.filter(c => c.autoDeletable).map(c => c.carId)
        : [];
      const kept = plan.removedCars.filter(c => !autoIds.includes(c.carId));
      if (kept.length > 0) {
        plan.warnings.push(
          plan.removalGuard.allowed
            ? `${kept.length} car(s) missing from the link are kept — deletion needs a second consecutive missing run (or the dealer's confirmation).`
            : `${kept.length} car(s) missing from the link are kept — ${plan.removalGuard.message}`,
        );
      }
      job.plan = plan;
      await writeJob(job);
      await applySyncPlan(job.id, { confirmRemovalCarIds: autoIds });
      return;
    }

    if (!plan.removalGuard.allowed) {
      plan.warnings.push(plan.removalGuard.message);
      job.plan = plan;
    }

    job.phase = 'awaiting_approval';
    job.heartbeatAt = new Date().toISOString();
    job.finishedAt = new Date().toISOString();
    await writeJob(job);
  } catch (err) {
    job.phase = signal.aborted ? 'cancelled' : 'failed';
    job.error = err instanceof Error ? err.message : String(err);
    job.current = null;
    job.finishedAt = new Date().toISOString();
    job.heartbeatAt = job.finishedAt;
    await writeJob(job);
    // A failed or cancelled run must not leave temp files behind.
    await cleanupJobTemp(job.id);
  } finally {
    // The job is no longer doing work — the next sync may start.
    await releaseLock(job.id);
  }
}

// ─── applying ─────────────────────────────────────────────────────────────────

/**
 * Publishes a staged car directory under its final id.
 *
 * The staged folder is named after the final id on purpose: `processImage()`
 * derives the public URL from the folder name, so the staged images already
 * carry the final path and need no rewriting.
 */
async function publishStagedDir(
  stagedDir: string,
  finalId: string,
  car: Car,
  expectImages: boolean,
): Promise<Car> {
  const finalDir = path.resolve(path.join(UPLOADS_DIR, finalId));
  const root = path.resolve(UPLOADS_DIR);
  if (!finalDir.startsWith(root + path.sep)) {
    throw new Error(`Refusing to publish outside ${UPLOADS_DIR}`);
  }
  if (!existsSync(stagedDir)) {
    // Two very different situations hide behind "no staging folder":
    //   • the plan only had to fix a translation — the car keeps its photos;
    //   • the staging was swept away and the photos were NEVER published —
    //     writing the record now would publish a card with dead images.
    if (expectImages) {
      throw new Error(
        `Staging for "${finalId}" is gone — the plan expired. Run the sync again; nothing was published.`,
      );
    }
    return car;
  }
  if (path.resolve(stagedDir) === finalDir) return car;

  // Move the old directory aside, swap the staged one in, then drop the old.
  // If anything goes wrong the old directory is put back — a sync must never
  // destroy a car's images. The backup lives OUTSIDE `public/`: a half-done
  // publish must never leave a servable copy of a car's photos on the web.
  const hadOld = existsSync(finalDir);
  const backup = path.join(TRASH_DIR, `${finalId}-${Date.now()}`);
  if (hadOld) {
    await fs.mkdir(TRASH_DIR, { recursive: true });
    await fs.rename(finalDir, backup).catch(() => {});
  }
  try {
    await fs.rename(stagedDir, finalDir);
  } catch (err) {
    // Staging and final dir are on different volumes (or the move failed) —
    // fall back to a copy.
    console.warn(`[sync] rename failed (${err instanceof Error ? err.message : err}) — copying`);
    try {
      await fs.cp(stagedDir, finalDir, { recursive: true });
    } catch (copyErr) {
      // Both failed — roll back to the previous directory and give up.
      if (hadOld) {
        await fs.rm(finalDir, { recursive: true, force: true }).catch(() => {});
        await fs.rename(backup, finalDir).catch(() => {});
      }
      throw copyErr;
    }
  }
  if (hadOld) {
    await fs.rm(backup, { recursive: true, force: true }).catch(() => {});
  }
  return car;
}

export interface ApplyOptions {
  /** Ids of the removal candidates the dealer explicitly confirmed. */
  confirmRemovalCarIds: string[];
  /**
   * The dealer confirmed that the upstream inventory really collapsed (a real
   * sell-off, not a broken list). This is the ONLY gate a human is allowed to
   * open, and it never opens an incomplete, errored or empty list.
   */
  acknowledgeCollapse?: boolean;
}

/**
 * Applies an approved plan: first the additions and updates (safe), then
 * the removals (only for the cars the dealer confirmed, and only when every
 * safety gate is open).
 */
export async function applySyncPlan(jobId: string, options: ApplyOptions): Promise<SyncJob> {
  const job = await getSyncJob(jobId);
  if (!job) throw new Error('Sync job not found');
  if (!job.plan) throw new Error('Sync job has no plan');
  if (job.phase === 'applying' || job.phase === 'done') {
    throw new Error('This sync has already been applied.');
  }
  if (job.phase !== 'awaiting_approval' && job.phase !== 'fetching' && job.phase !== 'planning') {
    throw new Error('Sync job is not awaiting approval');
  }

  const plan = job.plan;

  if (plan.version !== PLAN_VERSION) {
    throw new Error(
      'This plan was built by an older version of the sync engine. Run the sync again — nothing was applied.',
    );
  }

  // The guard is re-evaluated HERE, on the server. The client may only say
  // "yes, delete these" — it may never open a gate. The single exception is
  // the collapse gate, which a human may acknowledge explicitly; the
  // completeness witness is never negotiable.
  const state = await readState();
  const guard = evaluateRemovalGuard(plan, state);
  const collapseAcknowledged =
    guard.reason === 'remote-count-dropped' && options.acknowledgeCollapse === true;
  const effectiveGuard: SyncRemovalGuard = collapseAcknowledged
    ? {
        allowed: true,
        reason: 'ok',
        message: `The dealer confirmed the drop from ${state.baselineRemoteCount} to ${plan.totalRemote} ads.`,
      }
    : guard;
  plan.removalGuard = effectiveGuard;
  if (!effectiveGuard.allowed) {
    plan.warnings.push(guard.message);
  }

  job.phase = 'applying';
  job.heartbeatAt = new Date().toISOString();
  await writeJob(job);

  const applied = { created: 0, updated: 0, removed: 0 };

  try {
    // ── phase A: additions ─────────────────────────────────────────────────
    for (const planned of plan.newCars) {
      const published = await publishStagedDir(
        planned.stagedDir,
        planned.car.id,
        planned.car,
        planned.expectImages,
      );
      saveCar({ ...published, id: planned.car.id });
      applied.created += 1;
      job.applied = { ...applied };
      job.heartbeatAt = new Date().toISOString();
      await writeJob(job);
    }

    // ── phase B: updates ───────────────────────────────────────────────────
    for (const planned of plan.changedCars) {
      const published = await publishStagedDir(
        planned.stagedDir,
        planned.carId,
        planned.car,
        planned.expectImages,
      );
      saveCar({ ...published, id: planned.carId });
      applied.updated += 1;
      job.applied = { ...applied };
      job.heartbeatAt = new Date().toISOString();
      await writeJob(job);
    }

    // ── phase C: removals (irreversible — only what was confirmed) ─────────
    if (effectiveGuard.allowed) {
      const confirmed = new Set(options.confirmRemovalCarIds);
      for (const candidate of plan.removedCars) {
        if (!confirmed.has(candidate.carId)) continue;
        // Permanent: the record AND the photos leave the disk. No tombstone,
        // no graveyard, no "archived" state — the dealer asked for a mirror,
        // not an archive that pretends to be one.
        if (!deleteCar(candidate.carId)) continue;
        applied.removed += 1;
        job.applied = { ...applied };
        job.heartbeatAt = new Date().toISOString();
        await writeJob(job);
      }
    } else {
      plan.warnings.push(effectiveGuard.message);
    }

    // A verified list becomes the new baseline for the next run. The absence
    // ledger is preserved — it tracks a different clock (consecutive missing
    // runs) and must not be reset by an apply.
    if (plan.complete && plan.errors.length === 0) {
      await writeState({
        ...(await readState()),
        baselineRemoteCount: plan.totalRemote,
        lastVerifiedAt: new Date().toISOString(),
      });
    }

    job.applied = applied;
    job.plan = plan;
    job.phase = 'done';
    job.finishedAt = new Date().toISOString();
    job.heartbeatAt = job.finishedAt;
    await writeJob(job);
    return job;
  } finally {
    // The temp dir is always gone once the job ends.
    await cleanupJobTemp(job.id);
    await releaseLock(job.id);
    await pruneJobs();
  }
}

/** Removes every staged directory the job left behind. */
export async function cleanupJobStaging(job: SyncJob): Promise<void> {
  await cleanupJobTemp(job.id);
}

export async function cancelSyncJob(jobId: string): Promise<SyncJob | null> {
  const job = await getSyncJob(jobId);
  if (!job) return null;
  // Stop the work first — otherwise the job keeps fetching and translating
  // in the background after the dealer cancelled it.
  const controller = activeJobControllers.get(jobId);
  if (controller) {
    controller.abort();
    activeJobControllers.delete(jobId);
  }
  if (job.phase === 'done' || job.phase === 'cancelled') {
    await cleanupJobTemp(job.id);
    return job;
  }
  job.phase = 'cancelled';
  job.finishedAt = new Date().toISOString();
  job.heartbeatAt = job.finishedAt;
  await writeJob(job);
  // Cancelling an awaiting-approval job MUST clean the temp dir too.
  await cleanupJobTemp(job.id);
  await releaseLock(job.id);
  return job;
}

