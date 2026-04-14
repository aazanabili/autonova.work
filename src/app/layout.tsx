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
  title: "AutoNova - Cars & Service",
  description: "AutoNova - Premium used cars and professional car repair services in Aurich, Germany",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" className={`${bebasNeue.variable} ${manrope.variable} ${notoSansArabic.variable}`} data-scroll-behavior="smooth">
      <body>
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
