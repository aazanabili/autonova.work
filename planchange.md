# Plan: UI & Content Updates

## Branch
`ui-content-updates` (from current main/master)

---

## 1. Hero Stats Text Change
**File:** `src/components/Hero.tsx` (line 57)
- Change hardcoded `500+` to `Many`

**File:** `src/lib/translations.ts` — key `hero.stat1`
| Lang | Current | New |
|------|---------|-----|
| EN | "Cars Sold" | "of the sold cars" |
| DE | "Verkaufte Autos" | "der verkauften Autos" |
| AR | "سيارة مباعة" | "من السيارات المباعة" |

**Result:** "Many of the sold cars"

---

## 2. Car Cards — Replace All 4 With 2 New Cars

### Files Modified
- `src/types/index.ts` — Expand `Car` interface with: `images?: string[]`, `description?: string`, `features?: string[]`, `technicalData?: Record<string, string>`, `negotiable?: boolean`
- `src/lib/constants.ts` — Delete 4 existing cars, add 2 new cars
- `src/components/CarsSection.tsx` — Add image carousel, expanded specs, collapsible details section
- `src/app/globals.css` — Add CSS for carousel controls, details toggle, features grid

### Car Images
- Copy 13 images from `C:\Users\aaz\Desktop\AutoNova\autos\Auto1` → `public/cars/auto1/` (renamed 1.avif–13.avif)
- Copy 9 images from `C:\Users\aaz\Desktop\AutoNova\autos\Auto2` → `public/cars/auto2/` (renamed 1.avif–9.avif)

### Car 1: Ford Focus 1.0 EcoBoost (2017)
- **Price:** EUR7,900 (Negotiable)
- **Key Specs:** 97,000 km | 74 kW (101 HP) | Gasoline | Manual | Reg: 10/2017 | 1 owner
- **Condition:** Used, repaired accident damage
- **Category:** Sedan | 999 cm3 | 5 seats | 4/5 doors | Euro 6
- **Full equipment list and seller description stored in constants**

### Car 2: Ford Fiesta 1.0 EcoBoost Automatic (2015)
- **Price:** EUR8,999 (Negotiable)
- **Key Specs:** 114,788 km | 74 kW (101 HP) | Gasoline | Automatic | Reg: 07/2015 | 1 owner
- **Condition:** Used, accident-free
- **Category:** Small car | 998 cm3 | 5 seats | 4/5 doors | Euro 6
- **Full equipment list and seller description stored in constants**

---

## 3. Service Cards Text Updates

**File:** `src/lib/translations.ts`

### Card 1 (`services.s1.desc`)
| Lang | Current | New |
|------|---------|-----|
| EN | "Complete diagnostic and repair services for all vehicle makes and models." | "Basic diagnostic and repair services for all car makes and models." |
| DE | "Umfassende Diagnose- und Reparaturdienstleistungen fur alle Fahrzeugmarken und Modelle." | "Grundlegende Diagnose- und Reparaturdienstleistungen fur alle Automarken und Modelle." |
| AR | "خدمات تشخيص وإصلاح شاملة لجميع ماركات وموديلات السيارات." | "خدمات تشخيص وإصلاح أساسية لجميع ماركات وموديلات السيارات." |

### Card 2 — NO CHANGE

### Card 3 (`services.s3.desc`)
| Lang | Current | New |
|------|---------|-----|
| EN | "Professional dent repair, painting, and accident restoration services." | "Minor scratch and paint repair services and minor post-accident restoration." |
| DE | "Professionelle Beulenreparatur, Lackierung und Unfallinstandsetzung." | "Kleinere Kratzer- und Lackreparaturen sowie kleinere Unfallinstandsetzung." |
| AR | "خدمات إصلاح الخدوش والطلاء وإعادة الترميم بعد الحوادث." | "خدمات إصلاح الخدوش البسيطة والطلاء وإعادة الترميم البسيطة بعد الحوادث." |

### Card 4 — NO CHANGE

### Card 5 (`services.s5.desc`)
| Lang | Current | New |
|------|---------|-----|
| EN | "Air conditioning inspection, repair, and refrigerant recharge." | "Minor air conditioning inspection and repair and refrigerant recharge." |
| DE | "Klimaanlagen-Inspektion, Reparatur und Kaltemittel-Nachfullung." | "Kleinere Klimaanlagen-Inspektion und -Reparatur sowie Kaltemittel-Nachfullung." |
| AR | "فحص وإصلاح التكييف وإعادة شحن غاز التبريد." | "فحص وإصلاح بسيط للتكييف وإعادة شحن غاز التبريد." |

### Card 6 (`services.s6.desc`)
| Lang | Current | New |
|------|---------|-----|
| EN | "Official TUV/DEKRA inspection preparation and certification." | "Preparation for the official TUV/DEKRA inspection." |
| DE | "TUV/DEKRA Prufungsvorbereitung und Zertifizierung." | "Vorbereitung auf die offizielle TUV/DEKRA-Prufung." |
| AR | "التحضير للفحص الرسمي TUV/DEKRA والشهادة." | "التحضير للفحص الرسمي TUV/DEKRA." |

---

## 4. About Us / Footer Text Updates

**File:** `src/lib/translations.ts`

### `about.p2`
| Lang | Current | New |
|------|---------|-----|
| EN | "Our team of certified mechanics ensures your vehicle receives the best care possible. Whether you're looking for your next car or need expert repairs, we're here to help." | "Our team of knowledgeable mechanics is committed to ensuring your vehicle receives the best possible care. Whether you're looking for your next car or need repairs, we're here to help." |
| DE | "Unser Team zertifizierter Mechaniker sorgt dafur..." | "Unser Team erfahrener Mechaniker setzt sich dafur ein, dass Ihr Fahrzeug die bestmogliche Pflege erhalt. Ob Sie Ihr nachstes Auto suchen oder Reparaturen benotigen -- wir sind fur Sie da." |
| AR | "يضمن فريقنا من الميكانيكيين المعتمدين..." | "يلتزم فريقنا من الميكانيكيين ذوي الخبرة بضمان حصول مركبتك على أفضل رعاية ممكنة. سواء كنت تبحث عن سيارتك القادمة أو تحتاج إلى إصلاحات، نحن هنا لمساعدتك." |

### `about.f1` — "Certified Mechanics" to "Knowledgeable Mechanics"
| Lang | Current | New |
|------|---------|-----|
| EN | "Certified Mechanics" | "Knowledgeable Mechanics" |
| DE | "Zertifizierte Mechaniker" | "Erfahrene Mechaniker" |
| AR | "ميكانيكيون معتمدون" | "ميكانيكيون ذوو خبرة" |

---

## 5. What Is NOT Changed
- Hero video, title, subtitle, buttons, other stats (10+, 100%)
- Navigation, theme toggle, language switcher
- Service cards 2 and 4 (Oil Change, Tire Service)
- Contact section (phone, email, address, hours, map)
- Gallery images
- Footer structure (only affected via translation key changes above)
- CSS theme variables, RTL support
- Any deployment or build configuration

---

## File Change Summary

| File | Changes |
|------|---------|
| `src/components/Hero.tsx` | `500+` to `Many` |
| `src/lib/translations.ts` | hero.stat1, services s1/s3/s5/s6 desc, about.p2, about.f1 (all 3 langs) |
| `src/types/index.ts` | Expand Car interface |
| `src/lib/constants.ts` | Replace 4 cars with 2 new cars |
| `src/components/CarsSection.tsx` | Image carousel, expanded details, new spec icons |
| `src/app/globals.css` | CSS for carousel, details toggle, features grid |
| `public/cars/auto1/*` | 13 new car images (NEW) |
| `public/cars/auto2/*` | 9 new car images (NEW) |
| `planchange.md` | This plan file (NEW) |
