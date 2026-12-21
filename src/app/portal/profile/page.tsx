'use client';

import Link from 'next/link';
import { ArrowRight, Printer } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useAppContext } from '@/context/AppContext';

export default function Profile() {
  const { user } = useAuth();
  const { receiptSettings, nextBill } = useAppContext();
  return <div className="work-view">
    <div className="work-title"><div><p>{user?.shopName || 'Local register'}</p><h1>Shop settings</h1></div></div>
    <div className="work-grid">
      <section className="work-panel">
        <h2>Printed receipts <Printer size={20}/></h2>
        <div className="work-row"><div><b>{receiptSettings.name || 'Choose a shop name'}</b>
          <p>{receiptSettings.title} · {receiptSettings.paper} mm paper</p>
          <p>{receiptSettings.gstin && 'GSTIN ' + receiptSettings.gstin}</p></div></div>
        <Link className="work-row" href="/portal/receipts">Customize receipts <ArrowRight size={18}/></Link>
      </section>
      <div className="grid gap-5">
        <section className="work-panel">
          <h2>Shop account</h2>
          <div className="work-row"><div><b>{user?.ownerName || 'Local register'}</b><p>{user?.email || 'No account connected'}</p></div></div>
          <Link className="work-row" href={user ? '/forgot-password' : '/login'}>{user ? 'Change password' : 'Sign in'}<ArrowRight size={18}/></Link>
        </section>
        <section className="work-panel">
          <h2>Register storage</h2>
          <div className="work-row"><div><b>Next bill {nextBill}</b><p>Your products and sales are saved in this browser. Keep a separate copy before moving to another device.</p></div></div>
          <Link className="work-row" href="/portal/backup">Backups and reminders<ArrowRight size={18}/></Link>
        </section>
      </div>
    </div>
  </div>;
}
