import { Geist, EB_Garamond } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';
import { AuthProvider } from '../context/AuthContext';

const sans = Geist({ variable: '--dukaan-sans', subsets: ['latin'] });
const display = EB_Garamond({ variable: '--dukaan-display', subsets: ['latin'], style: ['normal', 'italic'], weight: '400' });

export const metadata = {
  title: 'Apni Dukaan | Billing & inventory',
  description: 'Scan products, print bills and keep track of stock at your shop.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en">
    <body className={`${sans.variable} ${display.variable}`}>
      <AuthProvider>{children}</AuthProvider>
    </body>
  </html>;
}
