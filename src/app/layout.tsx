import type { Metadata } from "next";
import { Bebas_Neue, Manrope, Noto_Sans_Arabic } from "next/font/google";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false; // Prevents FOUC
import "./globals.css";

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bebas',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const notoSansArabic = Noto_Sans_Arabic({
  subsets: ['arabic'],
  variable: '--font-noto-sans-arabic',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "AutoNova - Premium Used Cars & Professional Car Service in Aurich",
  description: "AutoNova Aurich offers a hand-picked selection of high-quality used cars and professional vehicle maintenance. Your trusted car dealer and service center in Germany.",
  keywords: ["Used Cars Aurich", "Gebrauchtwagen Aurich", "Autoservice Aurich", "Car Dealer Germany", "Auto Maintenance", "AutoNova"],
  authors: [{ name: "AutoNova Team" }],
  creator: "AutoNova",
  publisher: "AutoNova",
  formatDetection: {
    email: false,
    address: true,
    telephone: true,
  },
  metadataBase: new URL("https://autonova.work"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "AutoNova - Premium Used Cars & Professional Car Service",
    description: "Quality used cars and professional repair services in Aurich. Your trusted automotive partner.",
    url: "https://autonova.work",
    siteName: "AutoNova",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "AutoNova Showroom",
      },
    ],
    locale: "en_US",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" className={`${bebasNeue.variable} ${manrope.variable} ${notoSansArabic.variable}`} data-scroll-behavior="smooth">
      <body>
        <LanguageProvider>
          <StructuredData />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}

