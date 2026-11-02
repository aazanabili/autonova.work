import type { Metadata } from "next";
import localFont from 'next/font/local';
import { LanguageProvider } from "@/contexts/LanguageContext";
import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false; // Prevents FOUC
import "./globals.css";

// The fonts are hosted in this repository on purpose. `next/font/google`
// downloads them from fonts.gstatic.com at BUILD time, which made
// `pnpm build` fail intermittently — and `server.sh deploy` aborts on a
// failed build. Local files make the build hermetic.
const bebasNeue = localFont({
  src: './fonts/BebasNeue-latin-400.woff2',
  weight: '400',
  style: 'normal',
  variable: '--font-bebas',
  display: 'swap',
  fallback: ['sans-serif'],
});

const playfairDisplay = localFont({
  src: [
    { path: './fonts/PlayfairDisplay-latin-var.woff2', style: 'normal', weight: '400 900' },
    { path: './fonts/PlayfairDisplay-latin-italic-var.woff2', style: 'italic', weight: '400 900' },
  ],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

const manrope = localFont({
  src: './fonts/Manrope-latin-200_800.woff2',
  weight: '200 800',
  style: 'normal',
  variable: '--font-manrope',
  display: 'swap',
  fallback: ['sans-serif'],
});

const notoSansArabic = localFont({
  src: './fonts/NotoSansArabic-arabic-var.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-noto-sans-arabic',
  display: 'swap',
  fallback: ['sans-serif'],
});

export const metadata: Metadata = {
  title: {
    template: "%s | AutoNova Aurich",
    default: "AutoNova Aurich | Kfz-Reparatur Service & Gebrauchtwagen",
  },
  description: "AutoNova Aurich ist Ihr zuverlässiger Partner für hochwertige Gebrauchtwagen und professionellen Autoservice. Reparatur Service, Reifenwechsel und Wartung in Meisterqualität.",
  keywords: ["Reparatur Service Aurich", "Gebrauchtwagen Aurich", "Reifenwechsel Aurich", "Kfz-Reparatur Service", "AutoNova", "Autoservice Aurich", "Reifen Aurich"],
  authors: [{ name: "AutoNova Team" }],
  creator: "AutoNova",
  publisher: "AutoNova",
  formatDetection: {
    email: false,
    address: true,
    telephone: true,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work'),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "AutoNova - Premium Used Cars & Professional Car Service",
    description: "Quality used cars and professional repair services in Aurich. Your trusted automotive partner.",
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work',
    siteName: "AutoNova",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "AutoNova Showroom",
      },
    ],
    locale: "de_DE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AutoNova - Premium Used Cars & Service",
    description: "Quality used cars and professional repair services in Aurich.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
};


import StructuredData from "@/components/StructuredData";
import CookieConsent from "@/components/CookieConsent";
import Script from "next/script";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" dir="ltr" className={`${bebasNeue.variable} ${playfairDisplay.variable} ${manrope.variable} ${notoSansArabic.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Preconnect to GTM/Analytics to reduce DNS + TCP latency */}
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
      </head>
      <body>
        {/* lazyOnload = loads after page is fully interactive, does not block FCP/LCP/TBT */}
        <Script src="https://www.googletagmanager.com/gtag/js?id=AW-17954267162" strategy="lazyOnload" />
        <Script id="google-tag" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'AW-17954267162', { send_page_view: true });
          `}
        </Script>
        <LanguageProvider>
          <StructuredData />
          <CookieConsent />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

