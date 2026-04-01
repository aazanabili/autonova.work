# AutoNova - Next.js Single Page Application

## Product Requirements Document (PRD)

### Overview
AutoNova is a single-page web application for a car dealership and repair service in Aurich, Germany. The application is built with Next.js 14, TypeScript, and deployed via Docker on port 80.

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Custom CSS (globals.css) |
| Animations | GSAP 3.12 + ScrollTrigger |
| Icons | Font Awesome 6 (React) |
| Fonts | Google Fonts (Bebas Neue, Manrope, Noto Sans Arabic) |
| Deployment | Docker + Nginx |
| Port | 80 |

---

## Features

### 1. Theme Toggle
- Dark/Light mode switching
- Persisted in localStorage
- Smooth transitions between themes

### 2. Multi-language Support
- Languages: English, German, Arabic
- RTL support for Arabic
- Language persisted in localStorage
- Dynamic HTML dir/lang attributes

### 3. Particle Background Animation
- Canvas-based particle system
- Mouse interaction effects
- Theme-aware colors
- Performance optimized

### 4. GSAP Animations
- Scroll-triggered fade-in animations
- Hero section entrance animations
- Car card hover effects
- Service card interactions

### 5. Responsive Design
- Mobile-first approach
- Breakpoints: 768px, 900px
- Mobile navigation menu
- Touch-friendly interactions

### 6. Interactive Components
- Image lightbox gallery
- Favorite car toggle
- WhatsApp floating button
- Back-to-top button

---

## Project Structure

```
autonova-nextjs/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout with fonts
│   │   ├── page.tsx            # Main page component
│   │   └── globals.css         # All styles
│   ├── components/
│   │   ├── Navbar.tsx          # Navigation with language/theme toggles
│   │   ├── Hero.tsx            # Hero section with video background
│   │   ├── CarsSection.tsx     # Car inventory grid
│   │   ├── ServicesSection.tsx # Services grid
│   │   ├── AboutSection.tsx    # About with gallery
│   │   ├── ContactSection.tsx  # Contact info + map
│   │   ├── Footer.tsx          # Footer links
│   │   ├── ParticleCanvas.tsx  # Background animation
│   │   ├── WhatsAppButton.tsx  # Floating WhatsApp
│   │   └── BackButton.tsx      # Back navigation
│   ├── hooks/
│   │   ├── useTheme.ts         # Theme management
│   │   ├── useLanguage.ts      # Language/i18n
│   │   └── useAnimations.ts    # GSAP animations
│   ├── lib/
│   │   ├── translations.ts     # All translations (EN/DE/AR)
│   │   └── constants.ts        # Cars, services, contact data
│   └── types/
│       └── index.ts            # TypeScript interfaces
├── Dockerfile                  # Multi-stage Docker build
├── docker-compose.yml          # Docker Compose config
├── nginx.conf                  # Nginx server config
├── next.config.ts              # Next.js config (static export)
└── package.json
```

---

## Docker Deployment

### Build & Run

```bash
# Build and run with Docker Compose
docker-compose up -d --build

# Or build manually
docker build -t autonova .
docker run -p 80:80 autonova
```

### Dockerfile Stages

1. **Builder Stage** (Node.js 20 Alpine)
   - Install dependencies
   - Build Next.js static export

2. **Production Stage** (Nginx Alpine)
   - Serve static files from `/usr/share/nginx/html`
   - Custom nginx config for SPA routing
   - Gzip compression enabled
   - Cache headers for static assets

---

## Configuration

### Next.js Config (`next.config.ts`)
```typescript
{
  output: 'export',      // Static site generation
  trailingSlash: true,   // Clean URLs
  images: {
    unoptimized: true    // External images
  }
}
```

### Environment Variables
None required - all configuration is static.

---

## Sections

### 1. Hero Section
- Video background with fallback
- Animated floating icons
- Statistics (500+ cars, 10+ years, 100% certified)
- CTA buttons (View Inventory, Book Service)

### 2. Cars Section
- Featured car (full-width)
- Car grid with hover effects
- Specs: fuel, transmission, power, seats
- WhatsApp inquiry links

### 3. Services Section
- 6 service cards
- Icons: Repairs, Oil, Body, Tires, AC, Inspection
- Hover animations

### 4. About Section
- Company description
- Feature checklist
- Image gallery with lightbox

### 5. Contact Section
- Phone, Email, Address, Hours
- Google Maps embed
- Contact cards with hover effects

### 6. Footer
- Brand info
- Quick links
- Services links
- Contact info
- Social links (WhatsApp, Email, Location)

---

## Contact Information

| Field | Value |
|-------|-------|
| Phone | 01634054094 |
| Email | Nova.i@gmx.de |
| Address | Leerer Landstraße 105, 26605 Aurich, Germany |
| Hours | Mon-Fri: 8:00-17:00, Sat: By appointment |

---

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Export static files
npm run build  # Output to /out
```

---

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers (iOS Safari, Chrome Android)

---

## Performance Optimizations

1. Static site generation (no server runtime)
2. Gzip compression via Nginx
3. Cache headers for static assets
4. Font optimization via next/font
5. Canvas particle system (efficient rendering)
6. Lazy loading for images
7. Reduced motion support for accessibility

---

## Accessibility

- Semantic HTML structure
- ARIA labels on interactive elements
- Keyboard navigation support
- Reduced motion preference support
- High contrast theme option (light mode)
- RTL language support

---

## License

© 2024 AutoNova. All rights reserved.
