import type { NextConfig } from "next";

// ─── HTTP Security Headers ────────────────────────────────────────────────────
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

  // Content Security Policy
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // Allow inline scripts for Next.js hydration + Google Analytics
      "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
      // Allow inline styles for Next.js + Google Fonts
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      // Google Fonts files
      "font-src 'self' https://fonts.gstatic.com",
      // Images: self, data URIs (inline SVGs), blob (canvas uploads)
      "img-src 'self' data: blob:",
      // Fetch/XHR: self + Analytics
      "connect-src 'self' https://www.google-analytics.com https://www.googletagmanager.com",
      // Google Maps iframe (contact section)
      "frame-src https://www.google.com",
      // Block plugins (Flash, etc.)
      "object-src 'none'",
      // Prevent base tag hijacking
      "base-uri 'self'",
      // Prevent form submissions to external sites
      "form-action 'self'",
    ].join('; '),
  },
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