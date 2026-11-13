import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/lib/store';
import SWRegister from '@/components/SWRegister';

export const metadata: Metadata = {
  title: 'Mess Mate', description: 'Away, RSVP and calorie log for the mess',
  manifest: '/manifest.webmanifest', appleWebApp: { capable: true, title: 'Mess Mate', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#1F6F54', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body><AppProvider>{children}</AppProvider><SWRegister /></body>
    </html>
  );
}
