import type { NextConfig } from "next";

// ─── HTTP Security Headers ────────────────────────────────────────────────────
// Note: Content-Security-Policy is set in middleware.ts (single source of
// truth — browsers enforce the *intersection* of every CSP header they
// receive, so defining it twice would silently weaken the effective policy).
const securityHeaders = [
  // Prevent DNS prefetch leaking to third parties
  { key: 'X-DNS-Prefetch-Control', value: 'on' },

  // Block clickjacking — only allow same-origin iframes
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },

  // Stop browsers from MIME-sniffing the content type
  { key: 'X-Content-Type-Options', value: 'nosniff' },

  // Control Referer header to avoid leaking full URLs
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },

  // Restrict powerful browser features
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },

  // Force HTTPS for 2 years (only effective once HTTPS is configured)
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  trailingSlash: true,
  compress: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96],
    minimumCacheTTL: 86400,
  },

  // Apply security headers to all routes
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;