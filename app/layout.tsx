import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sharmas Kundenportal',
  description: 'Digitale Kundenregistrierung von Gastronomiebedarf Sharmas GbR',
  icons: { icon: '/sharmas-logo.jpg' }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
