// One-shot generator for .impeccable/design.json (run with node, then delete).
import { writeFileSync, mkdirSync } from 'node:fs';

// ── OKLab/OKLCH math (for synthesized tonal ramps) ─────────────
const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const toHex = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');

function hexToOklch(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), H: Math.atan2(B, A) };
}

function oklchToHex({ L, C, H }) {
  const A = C * Math.cos(H), B = C * Math.sin(H);
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return '#' + [r, g, b].map((c) => toHex(linToSrgb(c))).join('');
}

const RAMP_L = [0.15, 0.25, 0.35, 0.45, 0.55, 0.68, 0.82, 0.95];
function tonalRamp(hex) {
  const { C, H } = hexToOklch(hex);
  return RAMP_L.map((L) => {
    const taper = Math.max(0.08, 1 - Math.abs(L - 0.55) * 1.3);
    return oklchToHex({ L, C: C * taper, H });
  });
}

// ── Color metadata ─────────────────────────────────────────────
const colors = {
  'harbor-navy':       { role: 'primary',  displayName: 'Deep Harbor Navy',  canonical: '#0d1e33' },
  'harbor-navy-deep':  { role: 'primary',  displayName: 'Harbor Navy Deep',  canonical: '#081422' },
  'signal-blue':       { role: 'primary',  displayName: 'Signal Blue',       canonical: '#42a5f5' },
  'signal-blue-deep':  { role: 'primary',  displayName: 'Signal Blue Deep',  canonical: '#1e88e5' },
  'signal-blue-soft':  { role: 'primary',  displayName: 'Signal Blue Soft',  canonical: '#90caf9' },
  'tail-light-red':    { role: 'tertiary', displayName: 'Tail-Light Red',    canonical: '#e53935' },
  'whatsapp-green':    { role: 'tertiary', displayName: 'WhatsApp Green',    canonical: '#25d366' },
  'text-white':        { role: 'neutral',  displayName: 'Text White',        canonical: '#ffffff' },
  'text-mist':         { role: 'neutral',  displayName: 'Text Mist',         canonical: '#e8eef4' },
  'card-navy':         { role: 'neutral',  displayName: 'Card Navy',         canonical: '#152a45' },
  'card-hairline':     { role: 'neutral',  displayName: 'Card Hairline',     canonical: '#1e3a5f' },
  'day-sky':           { role: 'neutral',  displayName: 'Day Sky',           canonical: '#f8fafc' },
  'day-accent':        { role: 'primary',  displayName: 'Day Accent',        canonical: '#1565c0' },
};
const colorMeta = Object.fromEntries(
  Object.entries(colors).map(([k, v]) => [k, { ...v, tonalRamp: tonalRamp(v.canonical) }])
);

// ── Components (self-contained shadow-DOM snippets) ────────────
const components = [
  {
    name: 'Primary Button', kind: 'button', refersTo: 'button-primary',
    description: 'The main call to action: Signal Blue gradient with a resting blue halo that blooms on hover.',
    html: '<button class="ds-btn-primary">VIEW INVENTORY</button>',
    css: `.ds-btn-primary { background: linear-gradient(180deg, #42a5f5 0%, #1e88e5 100%); color: #ffffff; padding: 1rem 2.5rem; border-radius: 12px; border: none; font-family: var(--font-manrope), sans-serif; font-weight: 600; font-size: 1rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.75rem; box-shadow: 0 4px 20px rgba(66, 165, 245, 0.4); transition: all 0.3s ease; }
.ds-btn-primary:hover { transform: translateY(-3px); box-shadow: 0 8px 30px rgba(66, 165, 245, 0.6); }
.ds-btn-primary:focus-visible { outline: 2px solid #90caf9; outline-offset: 3px; }`,
  },
  {
    name: 'Secondary Button', kind: 'button', refersTo: 'button-secondary',
    description: 'Outlined alternative: 2px Signal Blue stroke, fills on hover.',
    html: '<button class="ds-btn-secondary">CONTACT THE DEALER</button>',
    css: `.ds-btn-secondary { background: transparent; color: #ffffff; border: 2px solid #42a5f5; padding: 1rem 2.5rem; border-radius: 12px; font-family: var(--font-manrope), sans-serif; font-weight: 600; font-size: 1rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.75rem; transition: all 0.3s ease; }
.ds-btn-secondary:hover { background: #42a5f5; transform: translateY(-3px); }
.ds-btn-secondary:focus-visible { outline: 2px solid #90caf9; outline-offset: 3px; }`,
  },
  {
    name: 'WhatsApp Button', kind: 'button', refersTo: 'button-whatsapp',
    description: 'Channel-locked green action for WhatsApp contact.',
    html: '<button class="ds-btn-whatsapp"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.6-6.1c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.3-.6.8-.8 1-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.3-.4 0-.5.1-.7l.4-.5c.1-.2.2-.3.3-.5v-.5c0-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 .6.3 1.1.4 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3z"/></svg>WhatsApp</button>',
    css: `.ds-btn-whatsapp { background: #25d366; color: #ffffff; border: none; padding: 1rem 2.5rem; border-radius: 12px; font-family: var(--font-manrope), sans-serif; font-weight: 600; font-size: 1rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.75rem; transition: all 0.3s ease; }
.ds-btn-whatsapp:hover { transform: translateY(-3px); box-shadow: 0 8px 30px rgba(37, 211, 102, 0.5); }
.ds-btn-whatsapp:focus-visible { outline: 2px solid #25d366; outline-offset: 3px; }`,
  },
  {
    name: 'Car Card', kind: 'card', refersTo: 'car-card',
    description: 'The inventory unit: navy panel with photo, title, specs and price; lifts with a blue glow on hover.',
    html: '<div class="ds-car-card"><div class="ds-car-card__media"></div><div class="ds-car-card__body"><h3 class="ds-car-card__title">VW Golf Plus 1.6 TDI</h3><p class="ds-car-card__meta">2012 · 98.210 km · Diesel</p><p class="ds-car-card__price">6.900 €</p></div></div>',
    css: `.ds-car-card { background: var(--card-bg, #152a45); border: 1px solid var(--card-border, #1e3a5f); border-radius: 20px; overflow: hidden; font-family: var(--font-manrope), sans-serif; transition: all 0.5s cubic-bezier(0.23, 1, 0.32, 1); }
.ds-car-card:hover { transform: translateY(-6px); box-shadow: 0 20px 50px rgba(66, 165, 245, 0.2); }
.ds-car-card__media { aspect-ratio: 4 / 3; background: linear-gradient(135deg, #0d1e33 0%, #1a3a5c 50%, #0d1e33 100%); }
.ds-car-card__body { padding: 1.25rem; }
.ds-car-card__title { margin: 0 0 0.4rem; font-size: 1.15rem; font-weight: 600; color: var(--text-white, #ffffff); }
.ds-car-card__meta { margin: 0 0 0.75rem; font-size: 0.9rem; color: var(--text-light, #e8eef4); opacity: 0.75; }
.ds-car-card__price { margin: 0; font-family: var(--font-bebas), sans-serif; font-size: 1.6rem; letter-spacing: 2px; color: var(--accent-blue, #42a5f5); }`,
  },
  {
    name: 'Source Badge', kind: 'chip', refersTo: 'source-badge',
    description: 'Signature provenance chip: marks seller-verbatim content in Tail-Light Red tint.',
    html: '<span class="ds-source-badge"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Original from seller</span>',
    css: `.ds-source-badge { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.12rem 0.5rem; border: 1px solid rgba(229, 57, 53, 0.45); background: rgba(229, 57, 53, 0.16); color: #ff8a80; border-radius: 999px; font-family: var(--font-manrope), sans-serif; font-size: 0.62rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; white-space: nowrap; line-height: 1.5; }`,
  },
  {
    name: 'Input Field', kind: 'input', refersTo: 'input-field',
    description: 'Labeled text field with a Signal Blue focus glow.',
    html: '<label class="ds-input"><span class="ds-input__label">Mileage (km)</span><input class="ds-input__field" type="text" placeholder="98.210"></label>',
    css: `.ds-input { display: flex; flex-direction: column; gap: 0.4rem; font-family: var(--font-manrope), sans-serif; }
.ds-input__label { font-size: 0.95rem; font-weight: 600; color: var(--text-white, #ffffff); }
.ds-input__field { padding: 0.75rem 1rem; border: 1px solid var(--card-border, #1e3a5f); border-radius: 10px; background: var(--card-bg, #152a45); color: var(--text-white, #ffffff); font-family: inherit; font-size: 1rem; transition: all 0.3s ease; }
.ds-input__field::placeholder { color: rgba(232, 238, 244, 0.4); }
.ds-input__field:focus { outline: none; border-color: var(--accent-blue, #42a5f5); box-shadow: 0 0 0 3px rgba(66, 165, 245, 0.25); }`,
  },
  {
    name: 'Section Header', kind: 'custom', refersTo: 'section-header',
    description: 'Bebas signage title with a calm Manrope subtitle — the rhythm of every page band.',
    html: '<div class="ds-section-header"><h2 class="ds-section-header__title">OUR INVENTORY</h2><p class="ds-section-header__subtitle">Every car mirrored live from our kleinanzeigen.de listing.</p></div>',
    css: `.ds-section-header { text-align: center; margin-bottom: 2.5rem; }
.ds-section-header__title { margin: 0 0 1rem; font-family: var(--font-bebas), sans-serif; font-size: clamp(2.5rem, 5vw, 4rem); font-weight: 400; letter-spacing: 2px; color: var(--text-white, #ffffff); }
.ds-section-header__subtitle { margin: 0 auto; max-width: 42rem; font-family: var(--font-manrope), sans-serif; font-size: 1.05rem; line-height: 1.6; color: var(--text-light, #e8eef4); opacity: 0.85; }`,
  },
  {
    name: 'WhatsApp Beacon', kind: 'custom', refersTo: 'whatsapp-beacon',
    description: 'Floating contact beacon with a pulsing green glow — the one animated-at-rest element.',
    html: '<button class="ds-whatsapp-fab" aria-label="Chat on WhatsApp"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.6-6.1c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.3-.6.8-.8 1-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.3-.4 0-.5.1-.7l.4-.5c.1-.2.2-.3.3-.5v-.5c0-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 .6.3 1.1.4 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3z"/></svg></button>',
    css: `.ds-whatsapp-fab { position: fixed; bottom: 1.5rem; inset-inline-end: 1.5rem; width: 60px; height: 60px; border-radius: 50%; border: none; background: #25d366; color: #ffffff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 4px 20px rgba(37, 211, 102, 0.5); animation: ds-beacon-pulse 2.4s ease-in-out infinite; }
@keyframes ds-beacon-pulse { 0%, 100% { box-shadow: 0 4px 20px rgba(37, 211, 102, 0.5); } 50% { box-shadow: 0 6px 30px rgba(37, 211, 102, 0.8); } }`,
  },
];

// ── Narrative (pulled verbatim from DESIGN.md) ─────────────────
const sidecar = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  title: 'Design System: AutoNova',
  extensions: {
    colorMeta,
    typographyMeta: {
      display: { displayName: 'Display', purpose: 'Section titles and hero headlines only — Bebas Neue signage.' },
      body: { displayName: 'Body', purpose: 'All prose in DE/EN — Manrope, line-height 1.6.' },
      'body-arabic': { displayName: 'Body (Arabic/RTL)', purpose: 'Noto Sans Arabic first in the stack under [dir="rtl"].' },
      label: { displayName: 'Label', purpose: 'Buttons, chips, badges, nav links — Manrope 600.' },
    },
    shadows: [
      { name: 'halo-blue', value: '0 4px 20px rgba(66, 165, 245, 0.4)', purpose: 'Primary button resting halo (one of two resting-glow exceptions).' },
      { name: 'halo-blue-hover', value: '0 8px 30px rgba(66, 165, 245, 0.6)', purpose: 'Primary button hover bloom.' },
      { name: 'lift-blue', value: '0 15px 40px rgba(66, 165, 245, 0.3)', purpose: 'Hover lift under cards and panels.' },
      { name: 'ambient-blue', value: '0 25px 60px rgba(66, 165, 245, 0.3)', purpose: 'Rare, large showcase moments only (hero panel).' },
      { name: 'beacon-green', value: '0 4px 20px rgba(37, 211, 102, 0.5)', purpose: 'WhatsApp beacon resting glow (second resting-glow exception).' },
    ],
    motion: [
      { name: 'ease-standard', value: 'ease', purpose: 'Default state transitions (0.3s).' },
      { name: 'ease-card', value: 'cubic-bezier(0.23, 1, 0.32, 1)', purpose: 'Car-card lift/settle transitions (0.5s).' },
      { name: 'beacon-pulse', value: '2.4s ease-in-out infinite', purpose: 'WhatsApp beacon glow pulse.' },
    ],
    breakpoints: [
      { name: 'nav-stack', value: '900px' },
      { name: 'grid-single', value: '768px' },
      { name: 'single-column', value: '600px' },
    ],
  },
  components,
  narrative: {
    northStar: 'The Night Showroom',
    overview: "The system is a car lot after dark: deep harbor navy space (#0d1e33) in which vehicles — the inventory itself — are the lit objects. A slow particle field drifts behind everything like dust in showroom spotlights, and every control that matters answers with a cool blue halo. The mood is confident and precise, never loud: the site sells trust in its stock (\"what you see is what is for sale\"), so the interface behaves like a well-lit, well-run showroom — nothing hidden in shadow that a buyer needs to see.\n\nThe second language of the system is automotive instrumentation. Signal Blue (#42a5f5) is the backlight of every action and navigation cue; Tail-Light Red (#e53935) is reserved for risk and provenance, exactly as a brake light is reserved for stopping. Typography follows the same confidence: Bebas Neue, letter-spaced and oversized, announces each section like signage over a forecourt; Manrope carries the facts calmly at 1.6 line-height, with Noto Sans Arabic standing in fully for RTL. The look rejects noisy gamer neon and casino flash: glow is earned by interaction, not sprinkled everywhere.\n\nThe system is built trilingually at the token level — DE, EN and AR share one palette, one spacing rhythm and one component vocabulary, and RTL is a mirror, not an afterthought (logical properties throughout).",
    keyCharacteristics: [
      'Deep harbor navy canvas (#0d1e33) with navy-on-navy panels (#152a45 / #1e3a5f hairlines)',
      'Signal Blue (#42a5f5 → #1e88e5) carries all action and navigation',
      'Tail-Light Red (#e53935) reserved for risk, deletion, and "original from seller" provenance',
      'Flat surfaces at rest; blue-tinted glow appears on interaction (two deliberate beacon exceptions)',
      'Bebas Neue display signage + Manrope body + Noto Sans Arabic for RTL, all self-hosted',
      'Generous rounding: 20px panels, 12px controls, full circles/pills for beacons and chips',
    ],
    rules: [
      { name: 'The Signal vs. Tail-Light Rule.', body: 'Signal Blue carries action and navigation; Tail-Light Red marks risk and provenance only. Red is the brake light of this system — if it is not "danger" or "from the seller", it is not red.', section: 'colors' },
      { name: 'The Two-Theme Rule.', body: 'Every color role has a day-mode counterpart ([data-theme="light"]); the accent always darkens to Day Accent (#1565c0) rather than staying #42a5f5 on pale surfaces.', section: 'colors' },
      { name: 'The Signage Rule.', body: 'Bebas Neue is reserved for display signage — section titles, hero headlines, big numbers. Prose, labels and long text never borrow its uppercase voice.', section: 'typography' },
      { name: 'The Flat-By-Default Rule.', body: 'Surfaces are flat at rest; shadow is a response to state. Two deliberate exceptions, both calls to action: the primary button\'s blue halo and the WhatsApp beacon\'s green glow.', section: 'elevation' },
      { name: 'The Soft-Edge Rule.', body: 'Every contained surface is rounded (min 6px); the radius scale (6 / 12 / 20 / pill) is closed — new surfaces pick from it rather than inventing a step.', section: 'shapes' },
    ],
    dos: [
      'Do keep every color role paired with its day-mode counterpart and darken the accent to #1565c0 on light ground (The Two-Theme Rule).',
      'Do use Tail-Light Red only for risk and seller-provenance; use Signal Blue for everything actionable.',
      'Do keep the particle canvas behind content with `pointer-events: none` — it is atmosphere, never an interaction surface.',
      'Do use logical properties (`margin-inline-start`, `padding-inline`) so RTL mirrors cleanly.',
      'Do round every contained surface from the closed radius scale (6 / 12 / 20 / pill).',
    ],
    donts: [
      "Don't add resting drop shadows to content panels — depth at rest comes from tone and hairlines (The Flat-By-Default Rule).",
      "Don't introduce new font families; Bebas Neue, Manrope, and Noto Sans Arabic cover DE/EN/AR completely.",
      "Don't use Tail-Light Red as a general CTA or accent color, or WhatsApp Green outside the WhatsApp channel.",
      "Don't use gray/black heavy drop shadows; the shadow vocabulary is blue-tinted (green for the beacon only).",
      "Don't put long prose in Bebas Neue or letter-space body text (The Signage Rule).",
    ],
  },
};

mkdirSync('.impeccable', { recursive: true });
writeFileSync('.impeccable/design.json', JSON.stringify(sidecar, null, 2) + '\n');
console.log('wrote .impeccable/design.json');
