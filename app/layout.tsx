import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import CookieConsent from '@/components/CookieConsent';
import { PWAProvider } from '@/lib/pwa-context';
import OfflineStatusBanner from '@/components/OfflineStatusBanner';
import './globals.css';
import Script from 'next/script';
import { cn } from '@/lib/utils';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-sans',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  weight: ['500', '600', '700', '800'],
  variable: '--font-heading',
});

export const viewport: Viewport = {
  themeColor: '#ea580c',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const APP_TITLE = 'EVA CALÒR · Rapportini';
const APP_DESCRIPTION =
  'Gestione dei rapportini di intervento su stufe a pellet e legna: firme digitali, PDF e storico clienti.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: {
    default: APP_TITLE,
    template: '%s · EVA CALÒR',
  },
  description: APP_DESCRIPTION,
  applicationName: APP_TITLE,
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'EVA CALÒR',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'EVA CALÒR — Gestione rapportini' }],
    type: 'website',
    locale: 'it_IT',
    siteName: 'EVA CALÒR',
  },
  twitter: {
    card: 'summary_large_image',
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: ['/og-image.png'],
  },
  // App interna: non deve finire nei motori di ricerca
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="it" className={cn('font-sans', inter.variable, jakarta.variable)}>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className={cn(inter.className, 'antialiased')}>
        <PWAProvider>
          <OfflineStatusBanner />
          {children}
          <Toaster richColors position="top-center" closeButton />
          <CookieConsent />
        </PWAProvider>
        {process.env.NODE_ENV === 'production' && (
          <Script
            id="register-sw"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator) {
                  window.addEventListener('load', function() {
                    navigator.serviceWorker.register('/sw.js').catch(function(err) {
                      console.warn('ServiceWorker non registrato:', err);
                    });
                  });
                }
              `,
            }}
          />
        )}
      </body>
    </html>
  );
}
