# AGENTS.md - AutoNova Next.js Project

## Project Overview

AutoNova is a multilingual (EN/DE/AR) car dealership website built with Next.js 16, featuring static export deployment. The site includes car listings, services, and contact information with RTL support for Arabic.

## Build/Lint/Test Commands

```bash
# Development
npm run dev              # Start dev server on http://localhost:3000

# Build
npm run build            # Build for production (outputs to /out directory)

# Linting
npm run lint             # Run ESLint on the project

# Docker
docker compose build     # Build Docker image
docker compose up -d     # Start container in detached mode
docker compose down      # Stop container
```

**Note:** This project uses static export (`output: 'export'` in next.config.ts). There is no test framework configured.

## Project Structure

```
src/
├── app/              # Next.js App Router pages
│   ├── layout.tsx    # Root layout with providers
│   ├── page.tsx      # Home page
│   └── globals.css   # Global styles (CSS variables, theme)
├── components/       # React components (PascalCase files)
├── contexts/         # React Context providers
├── hooks/            # Custom React hooks
├── lib/              # Constants, translations, utilities
└── types/            # TypeScript type definitions
```

## Code Style Guidelines

### Imports

```typescript
// 1. React imports first
import { useState, useEffect } from 'react';

// 2. Third-party imports (alphabetical)
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCar, faCog } from '@fortawesome/free-solid-svg-icons';

// 3. Internal imports using @ alias (alphabetical)
import { useLanguage } from '@/hooks/useLanguage';
import { Language } from '@/types';
import { translations } from '@/lib/translations';
```

### Component Structure

- Use `'use client'` directive at the top for client components
- Default export for components: `export default function ComponentName()`
- Named export for utilities and hooks: `export function useHook()`
- Keep components in their own files with matching filename

### TypeScript

- Strict mode enabled - all variables must be typed
- Use `interface` for object shapes, `type` for unions/primitives
- Define types in `src/types/index.ts` for shared types
- Use `Readonly<>` for props that shouldn't be mutated

```typescript
// Good
interface CarSpec {
  icon: string;
  value: string;
  labelKey: string;
}

// Use type for unions
export type Language = 'en' | 'de' | 'ar';
```

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `Hero.tsx`, `Navbar.tsx` |
| Hooks | camelCase with `use` prefix | `useLanguage.ts` |
| Constants | SCREAMING_SNAKE_CASE | `WHATSAPP_NUMBER` |
| Variables | camelCase | `langDropdownOpen` |
| CSS classes | kebab-case | `.hero-content`, `.nav-menu` |
| Translation keys | dot notation | `nav.home`, `hero.title1` |

### React Patterns

- Use functional components with hooks
- Destructure props in function signature
- Use `useCallback` for functions passed to children
- Handle loading states with `mounted` pattern for client-only features

```typescript
// Client-side only pattern
const [mounted, setMounted] = useState(false);
useEffect(() => {
  setMounted(true);
}, []);
if (!mounted) return null;
```

### Error Handling

- Throw descriptive errors for context usage outside provider
- Use optional chaining for nullable values: `translation[key] as string`
- Return fallback values: `return (translation[key] as string) || key`

```typescript
// Context error pattern
if (!context) {
  throw new Error('useLanguage must be used within LanguageProvider');
}
```

### Styling

- Use CSS variables for theming (defined in `globals.css`)
- Support dark/light themes via `[data-theme="light"]` selector
- Support RTL via `dir="rtl"` attribute
- Use inline styles only for dynamic values

### Internationalization (i18n)

- All user-facing text must use translation keys
- Translation keys follow `section.element` pattern
- Add translations to all three languages in `src/lib/translations.ts`
- Use `t('key')` function from `useLanguage` hook

### Static Export Considerations

- No server-side features (API routes, server actions)
- Images must use `unoptimized: true` or be external URLs
- Use `trailingSlash: true` for clean URLs
- All data must be available at build time

## Deployment

- Domain: autonova.work
- Server path: `/home/aaz/autonova-nextjs`
- Uses Docker with nginx for static file serving
- See `DEPLOYMENT.md` for full deployment instructions

## Important Notes

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

- Next.js 16 may have different APIs than older versions
- Always check `node_modules/next/dist/docs/` for current documentation
- The project uses React 19, which may have different behavior than React 18
