import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';
import { PhotoBackground } from '@/components/PhotoBackground';
import { Navbar } from '@/components/Navbar';
import { PageTransition } from '@/components/PageTransition';
import { Footer } from '@/components/Footer';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Campus Residence Portal | Hostel Allotment & Roommate Matching',
  description:
    'Official university hostel allotment portal. Apply for room allocations, rank hostel preferences, find compatible roommates, and download verified allotment confirmation slips.',
};

const THEME_INIT_SCRIPT = `(function(){try{var k='campus_theme';var s=localStorage.getItem(k)||localStorage.getItem('aurora_theme');if(s==='light'||s==='dark'){document.documentElement.dataset.theme=s;}else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches){document.documentElement.dataset.theme='light';}else{document.documentElement.dataset.theme='dark';}}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background text-text font-sans antialiased selection:bg-cyan/30 selection:text-text relative flex flex-col">
        <PhotoBackground />
        <Providers>
          <Navbar />
          <div className="flex-1">
            <PageTransition>{children}</PageTransition>
          </div>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
