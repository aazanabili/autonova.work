# Graph Report - autonova-nextjs  (2026-08-26)

## Corpus Check
- 113 files · ~140,565 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 525 nodes · 989 edges · 43 communities (21 shown, 22 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Frontend Pages & Components
- Admin Dashboard & Car CRUD
- NPM Dependencies
- Semantic Concepts & Rationale
- OpenCode AI Integration
- Kleinanzeigen Import Pipeline
- i18n & Translations System
- Car Pages & Routing
- Admin Auth & Sessions
- TypeScript Configuration
- Car Form & Slug Utils
- Data Layer & Documentation
- Kleinanzeigen Parser
- Image Gallery & Uploads
- Middleware & Security Headers
- Root Layout & Consent
- Seed Car Data
- Taigo Image Variants
- Next.js Security Config
- SVG Icon Assets
- Shell Scripts
- Datenschutz Layout
- Impressum Layout
- ESLint Config
- PostCSS Config
- Robots Text
- Claude Settings
- BackToTop Button
- Datenschutz Layout Page
- Car Static Params
- Impressum Layout Page
- Image Metadata
- Image Validation
- Package JSON
- Vercel SVG
- Window SVG
- Upload Route GET
- Server Shell Script
- GH CLI Skill
- Git Commit Skill
- Skills Lock

## God Nodes (most connected - your core abstractions)
1. `useLanguage()` - 38 edges
2. `constants` - 23 edges
3. `Cars CRUD API` - 22 edges
4. `useLanguage hook` - 19 edges
5. `isAuthenticated()` - 19 edges
6. `Admin Login API` - 16 edges
7. `Navbar` - 16 edges
8. `getCars()` - 16 edges
9. `compilerOptions` - 16 edges
10. `Footer` - 15 edges

## Surprising Connections (you probably didn't know these)
- `Kleinanzeigen Import Plan` --references--> `parseKleinanzeigenListing`  [INFERRED]
  planwork.md → src/lib/kleinanzeigen-parser.ts
- `translations barrel` --implements--> `Trilingual i18n System`  [EXTRACTED]
  src/lib/translations/index.ts → PRD.md
- `Session-Based Authentication` --conceptually_related_to--> `db`  [EXTRACTED]
  PRD.md → src/lib/db.ts
- `processImage` --implements--> `Multi-Size Image Pipeline`  [EXTRACTED]
  src/lib/image-processing.ts → PRD.md
- `SQLite Data Store` --conceptually_related_to--> `readSessions`  [EXTRACTED]
  PRD.md → src/lib/db.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Admin Authentication Subsystem** — src_app_api_admin_login_route, src_app_api_admin_logout_route, src_app_api_admin_password_route, admin_login_page, src_app_admin_page [EXTRACTED 0.95]
- **Car Management API Group** — src_app_api_admin_cars_route, cars_import_route, cars_discard_route, src_app_api_admin_upload_route [EXTRACTED 0.95]
- **Security Headers Implementation** — middleware_middleware, nextconfig_nextconfig, security_headers_pattern [EXTRACTED 0.95]
- **Page-Level Layout Composition Pattern** — app_page_home, cars_page_carspage, id_page_cardetailpage, datenschutz_page_datenschutzpage, impressum_page_impressumpage, app_layout_rootlayout [INFERRED 0.85]
- **Admin CRUD Workflow (Dashboard → Form → API)** — components_admindashboard, components_carform, components_resolvevalue, components_compressimageclient, components_autoexpandingtextarea, concepts_slugify, concepts_ensureuniqueslug [INFERRED 0.90]
- **Shared WhatsApp Contact Pattern** — components_cardetailclient, components_carcard, components_contactsection, concepts_whatsapp_number, concepts_obfuscateemail [INFERRED 0.85]
- **Car Display Components (List → Card → Detail)** — components_carssection, components_carcard, components_cardetailclient, concepts_car_type, concepts_uselanguage [INFERRED 0.90]
- **Legal Pages Pattern (Datenschutz + Impressum)** — datenschutz_datenschutzcontent, datenschutz_page_datenschutzpage, datenschutz_layout_datenschutzlayout, impressum_impressumcontent, impressum_page_impressumpage, impressum_layout_impressumlayout, concepts_legalpagelayout, concepts_uselanguage [EXTRACTED 0.95]
- **Global Animation Initialization System** — components_animationinitializer, app_page_home, cars_page_carspage, id_page_cardetailpage, concepts_uselanguage [EXTRACTED 0.90]
- **SEO Metadata and Sitemap System** — app_robots_robots, app_sitemap_sitemap, app_sitemap_buildimageurl, id_page_cardetailpage, cars_page_carspage, rationale_jsonld_structured_data [INFERRED 0.85]
- **i18n language system** — src_contexts_languagecontext, src_hooks_uselanguage, src_components_cookieconsent, src_components_navbar, src_components_hero, src_components_footer, src_components_servicessection, src_components_passwordchangeform, src_components_legalpagelayout, src_components_particlecanvas, src_lib_translations [EXTRACTED 0.95]
- **Admin authentication chain** — src_lib_auth, src_lib_admin_sessions, src_lib_admin_admin_auth, src_lib_db [EXTRACTED 0.95]
- **Car inventory data system** — src_lib_cars, lib_carsdb, types_car [EXTRACTED 0.95]
- **OpenCode AI Car Extraction Pipeline** — src_lib_opencode_extractcarfromlisting, src_lib_opencode_callcode, src_lib_opencode_buildprompt, src_lib_opencode_normalizeextracted, concept_opencode_zen_ai, concept_model_fallback_chain [EXTRACTED 0.95]
- **OpenCode AI Translation Pipeline** — src_lib_opencode_translatetranslation, src_lib_opencode_mergetranslation, src_lib_opencode_fetchwithtimeout, concept_ai_translation, concept_model_fallback_chain [EXTRACTED 0.95]
- **Kleinanzeigen Listing Parser** — lib_kleinanzeigenparser_parsekleinanzeigenlisting, lib_kleinanzeigenparser_parsepricetofields, lib_kleinanzeigenparser_parsespecs, lib_kleinanzeigenparser_parsefeatures, lib_kleinanzeigenparser_parsedescription, lib_kleinanzeigenparser_parseimageurls, lib_kleinanzeigenparser_parseimprint, concept_deterministic_parser [EXTRACTED 0.95]
- **Multi-Size Image Processing System** — lib_imageprocessing_processimage, lib_imageprocessing_validateimage, lib_imageprocessing_getimagemetadata, concept_image_pipeline, concept_client_precompression [EXTRACTED 0.95]
- **Trilingual i18n System** — lib_translations_index_translations, lib_translations_en, lib_translations_de, lib_translations_ar, src_lib_translations, src_types_index_language, src_types_index_translation, concept_multilingual_i18n [EXTRACTED 0.95]
- **Database Session Management** — src_lib_db_db, src_lib_db_readsessions, src_lib_db_writesessions, src_lib_db_readadmin, src_lib_db_writeadmin, concept_sqlite_datastore, concept_session_auth [EXTRACTED 0.95]
- **Shared TypeScript Type Contracts** — src_types_index_car, src_types_index_carspec, src_types_index_cartechnicaldata, src_types_index_multilingualstring, src_types_index_service, src_types_index_galleryimage, src_types_index_language, src_types_index_translation [EXTRACTED 1.00]
- **AutoNova Dealership Photo Gallery** — public_gallery_building_photo, public_gallery_car_photo, public_gallery_entrance_photo, public_gallery_registration_photo, public_gallery_waiting_room_photo, public_gallery_workplace_photo [EXTRACTED 0.95]
- **Volkswagen Taigo R-Line Listing Photo Set** — public_uploads_cars_volkswagen_taigo_r_line_photo1, public_uploads_cars_volkswagen_taigo_r_line_photo2, public_uploads_cars_volkswagen_taigo_r_line_photo3, public_uploads_cars_volkswagen_taigo_r_line_photo4, public_uploads_cars_volkswagen_taigo_r_line_photo5 [EXTRACTED 1.00]
- **Next.js and UI Icon SVG Assets** — public_next_svg_logo, public_file_svg_icon, public_globe_svg_icon [INFERRED 0.85]
- **Volkswagen Taigo Image Variants** — public_uploads_cars_volkswagen_taigo_r_line_black_style_panorama_iq_drive_ca8a072b_10eb_406b_abd0_3bb4d340b4d7_webp, public_uploads_cars_volkswagen_taigo_r_line_black_style_panorama_iq_drive_ca8a072b_10eb_406b_abd0_3bb4d340b4d7_md_webp, public_uploads_cars_volkswagen_taigo_r_line_black_style_panorama_iq_drive_ca8a072b_10eb_406b_abd0_3bb4d340b4d7_thumb_webp [EXTRACTED 1.00]

## Communities (43 total, 22 thin omitted)

### Community 0 - "Frontend Pages & Components"
Cohesion: 0.08
Nodes (44): Email HTML Obfuscation, DatenschutzContent(), metadata, ImpressumContent(), metadata, AboutSection, ContactSection, Footer (+36 more)

### Community 1 - "Admin Dashboard & Car CRUD"
Cohesion: 0.08
Nodes (45): Discard Car Draft API, Import Car from Kleinanzeigen API, Kleinanzeigen Import Pipeline, cars-db, Admin Dashboard Page, AdminPage(), dynamic, revalidate (+37 more)

### Community 2 - "NPM Dependencies"
Cohesion: 0.05
Nodes (43): eslint, eslint-config-next, @fortawesome/fontawesome-svg-core, @fortawesome/free-brands-svg-icons, @fortawesome/free-regular-svg-icons, @fortawesome/free-solid-svg-icons, @fortawesome/react-fontawesome, gsap (+35 more)

### Community 3 - "Semantic Concepts & Rationale"
Cohesion: 0.06
Nodes (41): Home, buildImageUrl, sitemap, CarsPage, AboutSection, AdminDashboard, AnimationInitializer, AutoExpandingTextarea (+33 more)

### Community 4 - "OpenCode AI Integration"
Cohesion: 0.12
Nodes (37): AI-Powered Translation, AI Model Fallback Chain, OpenCode Zen AI Gateway, Kleinanzeigen Import Plan, processImage, parsedListingToFields, ALLOWED_LABEL_KEYS, asNumberString() (+29 more)

### Community 5 - "Kleinanzeigen Import Pipeline"
Cohesion: 0.10
Nodes (33): BROWSER_USER_AGENTS, CDN_HOSTS, DELETE(), downloadImage(), ensureTmpDir(), fetchListing(), ImportResultFile, isValidHttpUrl() (+25 more)

### Community 6 - "i18n & Translations System"
Cohesion: 0.11
Nodes (26): ar translation, de translation, en translation, translations barrel, bebasNeue, manrope, metadata, notoSansArabic (+18 more)

### Community 7 - "Car Pages & Routing"
Cohesion: 0.12
Nodes (24): CarDetailPage(), extractPrice(), generateMetadata(), generateStaticParams(), getSpecValue(), getTitle(), revalidate, CarsPage() (+16 more)

### Community 8 - "Admin Auth & Sessions"
Cohesion: 0.15
Nodes (31): Admin Login Page, Admin Login API, clearAttempts(), getClientIP(), isRateLimited(), loginAttempts, POST(), recordFailedAttempt() (+23 more)

### Community 9 - "TypeScript Configuration"
Cohesion: 0.07
Nodes (28): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+20 more)

### Community 10 - "Car Form & Slug Utils"
Cohesion: 0.15
Nodes (17): CarCardProps, CarForm(), CarFormProps, DEFAULT_MULTILINGUAL, DEFAULT_SPECS, ICON_SPEC_KEYS, LANGUAGES, resolveValue() (+9 more)

### Community 11 - "Data Layer & Documentation"
Cohesion: 0.16
Nodes (20): Client-Side Pre-Compression, Multi-Size Image Pipeline, Trilingual i18n System, Session-Based Authentication, SQLite Data Store, Admin Control Panel PRD, README, db (+12 more)

### Community 12 - "Kleinanzeigen Parser"
Cohesion: 0.21
Nodes (14): Deterministic HTML Parser, decodeEntities, parseDescription, parseExternalId, parseFeatures, parseImageUrls, parseImprint, parseKleinanzeigenListing (+6 more)

### Community 13 - "Image Gallery & Uploads"
Cohesion: 0.17
Nodes (12): Dealership Building Exterior Photo, Dealership Car Display Photo, Dealership Entrance Photo, Dealership Registration Desk Photo, Dealership Waiting Room Photo, Dealership Workplace Office Photo, Volkswagen Taigo R-Line Black Style Panorama IQ Drive Listing, Volkswagen Taigo R-Line Photo 1 (5588bb11) (+4 more)

### Community 14 - "Middleware & Security Headers"
Cohesion: 0.40
Nodes (5): config, CSP_BASE, middleware(), Next.js Configuration, Dual Security Headers Pattern

### Community 15 - "Root Layout & Consent"
Cohesion: 0.40
Nodes (3): RootLayout, LanguageProvider, GTM lazyOnload Strategy to Avoid Blocking FCP

### Community 16 - "Seed Car Data"
Cohesion: 0.50
Nodes (5): Car Listing Data Schema, Ford Fiesta EcoBoost Listing Data, Ford Focus EcoBoost Listing Data, Ford Fiesta EcoBoost Upload Copy, Ford Focus EcoBoost Upload Copy

### Community 17 - "Taigo Image Variants"
Cohesion: 1.00
Nodes (4): Volkswagen Taigo R-Line Black Style Panorama IQ Drive - Medium Image, Volkswagen Taigo R-Line Black Style Panorama IQ Drive - Thumbnail Image, Volkswagen Taigo R-Line Black Style Panorama IQ Drive - Full Image, Volkswagen Taigo R-Line Black Style Panorama IQ Drive

### Community 19 - "SVG Icon Assets"
Cohesion: 0.67
Nodes (3): File Document Icon, Globe World Icon, Next.js Logo

## Ambiguous Edges - Review These
- `CarDetailPage` → `Path Traversal Security Guard`  [AMBIGUOUS]
  src/app/cars/[id]/page.tsx · relation: references

## Knowledge Gaps
- **154 isolated node(s):** `eslintConfig`, `CSP_BASE`, `config`, `securityHeaders`, `nextConfig` (+149 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `CarDetailPage` and `Path Traversal Security Guard`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
- **Why does `auth` connect `Admin Auth & Sessions` to `Admin Dashboard & Car CRUD`, `Kleinanzeigen Import Pipeline`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Why does `Cars CRUD API` connect `Admin Dashboard & Car CRUD` to `OpenCode AI Integration`, `i18n & Translations System`, `Car Pages & Routing`, `Admin Auth & Sessions`, `Car Form & Slug Utils`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Cars CRUD API` (e.g. with `Admin Dashboard Page` and `Image Upload API`) actually correct?**
  _`Cars CRUD API` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `eslintConfig`, `CSP_BASE`, `config` to the rest of the system?**
  _154 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Frontend Pages & Components` be split into smaller, more focused modules?**
  _Cohesion score 0.08196721311475409 - nodes in this community are weakly interconnected._
- **Should `Admin Dashboard & Car CRUD` be split into smaller, more focused modules?**
  _Cohesion score 0.07510204081632653 - nodes in this community are weakly interconnected._