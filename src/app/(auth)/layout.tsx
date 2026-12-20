import type { ReactNode } from 'react';
import Link from 'next/link';
import Brand from '../components/Brand';
import './auth.css';

export default function AccountLayout({children}:{children:ReactNode}) {
  return <div className="account-shell"><Link href="/" className="account-home"><Brand/></Link>{children}</div>
}
