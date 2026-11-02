---
name: AutoNova
description: Trilingual (DE/EN/AR) car-dealership site — a night-showroom system in deep harbor navy, with signal-blue action, tail-light red risk cues, and glow only on interaction.
colors:
  harbor-navy: "#0d1e33"
  harbor-navy-deep: "#081422"
  signal-blue: "#42a5f5"
  signal-blue-deep: "#1e88e5"
  signal-blue-soft: "#90caf9"
  tail-light-red: "#e53935"
  whatsapp-green: "#25d366"
  text-white: "#ffffff"
  text-mist: "#e8eef4"
  card-navy: "#152a45"
  card-hairline: "#1e3a5f"
  day-sky: "#f8fafc"
  day-accent: "#1565c0"
typography:
  display:
    fontFamily: "Bebas Neue, sans-serif"
    fontSize: "clamp(2.5rem, 5vw, 4rem)"
    fontWeight: 400
    letterSpacing: "2px"
  body:
    fontFamily: "Manrope, 'Noto Sans Arabic', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-arabic:
    fontFamily: "'Noto Sans Arabic', Manrope, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
rounded:
  sm: "6px"
  md: "12px"
  lg: "20px"
  pill: "999px"
spacing:
  sm: "0.75rem"
  md: "1.25rem"
  lg: "2.5rem"
  xl: "4rem"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.text-white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "1rem 2.5rem"
  button-primary-hover:
    backgroundColor: "{colors.signal-blue-soft}"
    textColor: "{colors.text-white}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text-white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "1rem 2.5rem"
  button-whatsapp:
    backgroundColor: "{colors.whatsapp-green}"
    textColor: "{colors.text-white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "1rem 2.5rem"
  car-card:
    backgroundColor: "{colors.card-navy}"
    textColor: "{colors.text-white}"
    rounded: "{rounded.lg}"
    padding: "0"
  source-badge:
    backgroundColor: "rgba(229, 57, 53, 0.16)"
    textColor: "#ff8a80"
    rounded: "{rounded.pill}"
    padding: "0.12rem 0.5rem"
---

# Design System: AutoNova

## Overview

**Creative North Star: "The Night Showroom"**

The system is a car lot after dark: deep harbor navy space (#0d1e33) in which vehicles — the inventory itself — are the lit objects. A slow particle field drifts behind everything like dust in showroom spotlights, and every control that matters answers with a cool blue halo. The mood is confident and precise, never loud: the site sells trust in its stock ("what you see is what is for sale"), so the interface behaves like a well-lit, well-run showroom — nothing hidden in shadow that a buyer needs to see.

The second language of the system is automotive instrumentation. Signal Blue (#42a5f5) is the backlight of every action and navigation cue; Tail-Light Red (#e53935) is reserved for risk and provenance, exactly as a brake light is reserved for stopping. Typography follows the same confidence: Bebas Neue, letter-spaced and oversized, announces each section like signage over a forecourt; Manrope carries the facts calmly at 1.6 line-height, with Noto Sans Arabic standing in fully for RTL. The look rejects noisy gamer neon and casino flash: glow is earned by interaction, not sprinkled everywhere.

The system is built trilingually at the token level — DE, EN and AR share one palette, one spacing rhythm and one component vocabulary, and RTL is a mirror, not an afterthought (logical properties throughout).

**Key Characteristics:**
- Deep harbor navy canvas (#0d1e33) with navy-on-navy panels (#152a45 / #1e3a5f hairlines)
- Signal Blue (#42a5f5 → #1e88e5) carries all action and navigation
- Tail-Light Red (#e53935) reserved for risk, deletion, and "original from seller" provenance
- Flat surfaces at rest; blue-tinted glow appears on interaction (two deliberate beacon exceptions)
- Bebas Neue display signage + Manrope body + Noto Sans Arabic for RTL, all self-hosted
- Generous rounding: 20px panels, 12px controls, full circles/pills for beacons and chips

## Colors

A dark, cool palette anchored by two navies, with one action hue and one risk hue — automotive signal logic on a night-showroom ground.

### Primary
- **Deep Harbor Navy** (#0d1e33): The page itself — body background, footer wells, the night-showroom ground everything floats on.
- **Harbor Navy Deep** (#081422): The one step darker: scrollbar track, deepest wells, and the dark end of hero gradients (`--gradient-hero` passes through #1a3a5c at its midpoint).
- **Signal Blue** (#42a5f5): The action color. Primary buttons (as a vertical gradient into #1e88e5), links, active nav, focus rings, icon accents, the scrollbar thumb. If it glows blue, it does something.
- **Signal Blue Deep** (#1e88e5): The gradient's lower stop and pressed states; never used alone as a fill.
- **Signal Blue Soft** (#90caf9): Hover brightening for blue controls and the particle field's lighter tones.

### Tertiary
- **Tail-Light Red** (#e53935): Risk and provenance only — destructive admin actions and the "Original from seller" badge (bg rgba(229,57,53,0.16), text #ff8a80, border rgba(229,57,53,0.45)). A brake light, never wallpaper.

### Neutral
- **Text White** (#ffffff): Primary text on dark surfaces; button labels.
- **Text Mist** (#e8eef4): Secondary text — descriptions, subtitles, spec labels.
- **Card Navy** (#152a45): Every contained surface: car cards, spec panels, admin sections.
- **Card Hairline** (#1e3a5f): 1px borders and dividers — the only border weight the system uses on dark.

### Brand Channels
- **WhatsApp Green** (#25d366): Exclusively the WhatsApp channel — its button and floating beacon (with green glow rgba(37,211,102,0.5→0.8)). Never a general success color.

### Day Mode
- **Day Sky** (#f8fafc): Light-theme background (`[data-theme="light"]`); panels become #ffffff with #e2e8f0 hairlines.
- **Day Accent** (#1565c0): The light-theme Signal Blue — the same role, darkened to hold contrast on pale ground.

### Named Rules
**The Signal vs. Tail-Light Rule.** Signal Blue carries action and navigation; Tail-Light Red marks risk and provenance only. Red is the brake light of this system — if it is not "danger" or "from the seller", it is not red.

**The Two-Theme Rule.** Every color role has a day-mode counterpart ([data-theme="light"]); the accent always darkens to Day Accent (#1565c0) rather than staying #42a5f5 on pale surfaces.

## Typography

**Display Font:** Bebas Neue (fallback: sans-serif)
**Body Font:** Manrope 200–800 (fallback: 'Noto Sans Arabic', sans-serif)
**Arabic/RTL Font:** Noto Sans Arabic (variable), which replaces Manrope first in the stack under `[dir="rtl"]`

**Character:** Forecourt signage over calm engineering prose. Bebas Neue is loud, condensed, always uppercase and letter-spaced — it announces. Manrope is geometric, quiet, and highly legible in three scripts — it informs. All three families are self-hosted woff2 in `src/app/fonts/` (no build-time font fetching).

### Hierarchy
- **Display** (400, clamp(2.5rem, 5vw, 4rem), letter-spacing 2px): Section titles (`--font-bebas`), the signage voice. Hero headlines use the same family at larger display sizes.
- **Title** (600, 1.25–1.5rem): Card and panel titles, admin section titles — Manrope, sentence case.
- **Body** (400, 1rem, line-height 1.6): All prose; max line length governed by layout columns (~65–75ch in text sections).
- **Label** (600, 0.95–1rem): Buttons, chips, badges, nav links; badges add uppercase + tight padding.

### Named Rules
**The Signage Rule.** Bebas Neue is reserved for display signage — section titles, hero headlines, big numbers. Prose, labels and long text never borrow its uppercase voice.

## Layout

A single centered column system: `.container` caps at 1400px, centered, with generous vertical rhythm (section headers carry 4rem bottom margin; sections stack with large gaps). Content sits on a fixed, full-viewport particle canvas (`#particle-canvas`, z-index 0, `pointer-events: none`) — the night-showroom atmosphere layer that must never intercept input.

Card collections use responsive auto-fit grids — the car grid is `repeat(auto-fit, minmax(350px, 1fr))` with 2rem gaps, aligning cards to the top so varied content heights don't stretch neighbors.

Responsive breakpoints, in the project's own words: 900px (nav and section clusters stack), 768px (car grid collapses to one column), 600px (single-column everything; action rows go full-width, admin forms stack). RTL mirrors the whole layout via logical properties (`margin-inline-start`, etc.) rather than duplicated rules.

## Elevation & Depth

Flat at rest, glow on interaction. Panels and cards are separated by tone (Card Navy on Harbor Navy) and 1px hairlines, not by resting shadows. Depth is a response to state: hover lifts controls 2–3px and blooms a blue-tinted shadow — `0 8px 30px rgba(66,165,245,0.6)` for buttons, `0 15px 40px rgba(66,165,245,0.3)` / `0 20px 50px rgba(66,165,245,0.2)` for cards and panels; hero showcase panels may carry the largest ambient glow (`0 25px 60px rgba(66,165,245,0.3)`).

### Shadow Vocabulary
- **Halo-blue** (`0 4px 20px rgba(66,165,245,0.4)` → hover `0 8px 30px rgba(66,165,245,0.6)`): The primary button's resting halo and bloom on hover — one of two deliberate resting-glow exceptions.
- **Lift-blue** (`0 15px 40px rgba(66,165,245,0.3)`): Hover lift under cards and panels.
- **Ambient-blue** (`0 25px 60px rgba(66,165,245,0.3)`): Rare, large showcase moments only (hero panel).
- **Beacon-green** (`0 4px 20px rgba(37,211,102,0.5)`, pulsing to `0 6px 30px rgba(37,211,102,0.8)`): The WhatsApp beacon only — the second resting-glow exception.

### Named Rules
**The Flat-By-Default Rule.** Surfaces are flat at rest; shadow is a response to state. Two deliberate exceptions, both calls to action: the primary button's blue halo and the WhatsApp beacon's green glow.

## Shapes

Generous rounding everywhere: 20px on cards and panels, 12px on buttons and primary inputs, 6px on compact admin inputs, full circles for icon wells and floating beacons, 999px pills for badges and chips. Borders are 1px hairlines in Card Hairline (#1e3a5f) on dark, #e2e8f0 in day mode; secondary buttons are the only 2px strokes. No square corners on contained UI — full-bleed sections are the only unrounded surfaces.

### Named Rules
**The Soft-Edge Rule.** Every contained surface is rounded (min 6px); the radius scale (6 / 12 / 20 / pill) is closed — new surfaces pick from it rather than inventing a step.

## Components

Tactile and confident: chunky proportions, physical hover responses (lift + glow), sturdy containment.

### Buttons
- **Shape:** Gently rounded (12px), padding 1rem 2.5rem, Manrope 600 at 1rem, inline-flex with 0.75rem icon gap, no borders on fills.
- **Primary:** Signal Blue vertical gradient (#42a5f5 → #1e88e5) with white label and the Halo-blue resting shadow. Hover: translateY(-3px) and shadow bloom to 0 8px 30px rgba(66,165,245,0.6).
- **Secondary:** Transparent with 2px Signal Blue stroke and white label. Hover fills Signal Blue and lifts 3px.
- **WhatsApp:** Solid WhatsApp Green (#25D366) with white label — the channel-locked variant.
- **Compact variants** (admin, car detail): same language at 0.85–0.95rem and proportionally tighter padding; solid accent hover shifts to Signal Blue Soft.

### Cards / Containers
- **Corner Style:** Gently rounded (20px), 1px Card Hairline border, overflow hidden.
- **Background:** Card Navy (#152a45).
- **Shadow Strategy:** Flat at rest (see Elevation); hover lift with Lift-blue.
- **Signature detail:** service cards reveal a 4px Signal Blue gradient top-line that scales in from the left (`scaleX(0→1)`) on hover.

### Inputs / Fields
- **Style:** 1px hairline stroke on Card Navy or day-mode white, radius 6–10px, Manrope inherit, comfortable 0.75–1rem padding.
- **Focus:** border shifts to Signal Blue with a soft blue glow; labels are Manrope 600.

### Chips / Badges (signature)
- **Source Badge ("Original from seller"):** tiny uppercase pill — Tail-Light Red tint (bg rgba(229,57,53,0.16), text #ff8a80, 1px rgba(229,57,53,0.45) border), radius 999px, 0.12rem 0.5rem padding, tracked small text. The visible half of the translation contract: red marks seller-verbatim content. A compact variant exists for narrow spec chips (full phrase in tooltip).

### Navigation
- **Style:** Dark bar on Harbor Navy; Manrope label links, active/hover states in Signal Blue; collapses for mobile at the 900px breakpoint.

### WhatsApp Beacon (signature)
Fixed circle (50% radius), WhatsApp Green, white glyph, with the Beacon-green pulsing glow — the site's one animated-at-rest element and its loudest affordance.

## Do's and Don'ts

### Do:
- **Do** keep every color role paired with its day-mode counterpart and darken the accent to #1565c0 on light ground (The Two-Theme Rule).
- **Do** use Tail-Light Red only for risk and seller-provenance; use Signal Blue for everything actionable.
- **Do** keep the particle canvas behind content with `pointer-events: none` — it is atmosphere, never an interaction surface.
- **Do** use logical properties (`margin-inline-start`, `padding-inline`) so RTL mirrors cleanly.
- **Do** round every contained surface from the closed radius scale (6 / 12 / 20 / pill).

### Don't:
- **Don't** add resting drop shadows to content panels — depth at rest comes from tone and hairlines (The Flat-By-Default Rule).
- **Don't** introduce new font families; Bebas Neue, Manrope, and Noto Sans Arabic cover DE/EN/AR completely.
- **Don't** use Tail-Light Red as a general CTA or accent color, or WhatsApp Green outside the WhatsApp channel.
- **Don't** use gray/black heavy drop shadows; the shadow vocabulary is blue-tinted (green for the beacon only).
- **Don't** put long prose in Bebas Neue or letter-space body text (The Signage Rule).
