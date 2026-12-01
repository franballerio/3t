import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { ThemeProvider } from '@/components/theme-provider';
import './globals.css';

export const metadata: Metadata = {
  title: '3T Hockey — Tesorería y Caja Simple para Planteles Deportivos',
  description:
    'Plataforma web y bot de WhatsApp con OCR para administrar cuotas, morosidad y caja simple de planteles de hockey.',
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('3t-theme');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#F4F6F8] text-[#0F172A] antialiased transition-colors dark:bg-[#0C1116] dark:text-[#F1F5F9]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
