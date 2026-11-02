import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const CSP_BASE = [
  "default-src 'self'",
  // 'unsafe-eval' is required by Next.js + Turbopack in development for
  // source-map reconstruction. Stripped in production so the production CSP
  // stays as tight as possible.
  `script-src  'self' 'unsafe-inline'${process.env.NODE_ENV !== 'production' ? " 'unsafe-eval' http://localhost:8400" : ''} https://www.googletagmanager.com https://www.google.com https://www.google-analytics.com`,
  "style-src   'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src    'self' https://fonts.gstatic.com",
  "img-src     'self' data: blob: https://images.unsplash.com https://commondatastorage.googleapis.com https://maps.googleapis.com https://maps.gstatic.com",
  "frame-src   'self' https://maps.google.com https://www.google.com",
  `connect-src 'self'${process.env.NODE_ENV !== 'production' ? " http://localhost:8400" : ''} https://www.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://maps.googleapis.com`,
  "media-src   'self' https://commondatastorage.googleapis.com",
  "object-src  'none'",
  "base-uri    'self'",
  "form-action 'self'",
].join('; ');

export function middleware(_request: NextRequest) {
  const response = NextResponse.next();

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Content-Security-Policy', CSP_BASE);

  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};