'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppProvider } from '../../context/AppContext';
import Layout from '../components/layout/Layout';
import { hasLegacyRegister } from '@/utils/storage';

export default function PortalLayout({ children }: React.PropsWithChildren) {
  const router = useRouter();
  const [mode, setMode] = useState<'opening'|'legacy'|'ready'|'error'>('opening');
  useEffect(() => {
    let active = true;
    async function open() {
      try {
        if (localStorage.getItem('token') || sessionStorage.getItem('ad:local-register')) {
          setMode('ready');
          return;
        }
        // The previous portal permitted offline devices with no account.
        // Do not create a new user, migrate the keys, or upload those devices.
        const legacy = !localStorage.getItem('ad:signed-out') && await hasLegacyRegister();
        if (!active) return;
        if (legacy) setMode('legacy');
        else router.replace('/login');
      } catch { if (active) setMode('error'); }
    }
    open();
    return () => { active = false; };
  }, [router]);
  if (mode === 'ready') return <AppProvider><Layout>{children}</Layout></AppProvider>;
  if (mode === 'opening') return <p role="status" className="p-8">Opening your register…</p>;
  return <main className="mx-auto max-w-lg p-8 space-y-5">
    <h1>{mode === 'error' ? 'Storage unavailable' : 'Register found on this device'}</h1>
    {mode === 'error' ? <><p>Keep your browser data intact. Allow storage for this site and try again.</p>
      <button className="btn btn-primary" onClick={() => location.reload()}>Retry</button></> :
      <><p>Older versions saved products and sales in this browser. Continue here only if this is your register. Records stay on this device.</p>
      <button className="btn btn-primary" onClick={() => {
        sessionStorage.setItem('ad:local-register', '1');
        setMode('ready');
      }}>Continue with saved register</button></>}
    <Link className="block underline" href="/login">Sign in to a shop</Link>
  </main>;
}
