import type { Metadata, Viewport } from 'next';
import { Montserrat, Plus_Jakarta_Sans } from 'next/font/google';
import { headers } from 'next/headers';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

// Fonts are downloaded at build time and served from this site, so the CSP's
// font-src 'self' allows them.
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
// The brand's typefaces: Montserrat ExtraBold for headings, Plus Jakarta Sans for text.
const display = Montserrat({ subsets: ['latin'], display: 'swap', variable: '--font-display', weight: ['700', '800'] });

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export const metadata: Metadata = {
  title: 'Next Level Devotional',
  description: 'A daily devotion to read, watch or hear: a scripture, practical next steps, a prayer and a confession.',
  icons: { icon: '/brand/nld-icon-mark.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading request headers renders every page per request, which is what
  // lets Next.js stamp each response's scripts with that request's CSP nonce.
  const requestHeaders = headers();
  // The admin follows the device's light or dark setting, and staff can pick
  // one. The public site stays light.
  const admin = (requestHeaders.get('host') ?? '').startsWith('admin.');
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          storageKey="nld-admin-theme"
          forcedTheme={admin ? undefined : 'light'}
          nonce={requestHeaders.get('x-nonce') ?? undefined}
        >
          {children}
          <Toaster richColors closeButton position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
