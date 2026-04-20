import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const CSP = [
  "default-src 'self'",
  "script-src  'self' 'unsafe-inline'",
  "style-src   'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src    'self' https://fonts.gstatic.com",
  "img-src     'self' data: https://images.unsplash.com https://commondatastorage.googleapis.com",
  "media-src   'self' https://commondatastorage.googleapis.com",
  "frame-src   'none'",
  "connect-src 'self'",
  "object-src  'none'",
  "base-uri    'self'",
].join('; ');

export function middleware(_request: NextRequest) {
  const response = NextResponse.next();

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Content-Security-Policy', CSP);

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