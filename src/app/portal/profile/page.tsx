'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Printer } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useAppContext } from '@/context/AppContext';
import { registerOwner } from '@/utils/storage';

import { readReceiptSettings } from '@/lib/receipt';

export default function Profile() {
  const { user } = useAuth();
  const { counter } = useAppContext();
  const [state, setState] = useState('');
  const details = readReceiptSettings();
  return <div className="work-view">
    <div className="work-title"><div><p>{user?.shopName || 'Local register'}</p><h1>Shop settings</h1></div></div>
    <div className="work-grid">
      <section className="work-panel">
        <h2>Printed receipts <Printer size={20}/></h2>
        <form className="shop-form" onChange={()=>setState('')} onSubmit={e=>{
          e.preventDefault();
          try {
            localStorage.setItem('ad:receipt:' + registerOwner(), JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
            setState('Receipt details saved on this device.');
          } catch { setState('Could not save receipt details. Check available storage.'); }
        }}>
          <label>Shop name<input name="name" className="input" required maxLength={90} defaultValue={details.name ?? user?.shopName}/></label>
          <label>Address<input name="location" className="input" maxLength={160} defaultValue={details.location ?? user?.location}/></label>
          <label>Contact number<input name="contact" className="input" type="tel" maxLength={32} defaultValue={details.contact ?? user?.phoneNumber}/></label>
          <label>Registration details<textarea name="registration" className="input" maxLength={200} placeholder="GSTIN or other details, if applicable" defaultValue={details.registration}/></label>
          <label>Closing line<input name="footer" className="input" maxLength={120} defaultValue={details.footer ?? 'Thank you for shopping with us!'}/></label>
          <p>Changes apply to receipts printed on this browser. Previous sales stay unchanged.</p>
          <button className="work-action">Save receipt details</button>
          {state && <p role="status">{state}</p>}
        </form>
      </section>
      <div className="grid gap-5">
        <section className="work-panel">
          <h2>Shop account</h2>
          <div className="work-row"><div><b>{user?.ownerName || 'Local register'}</b><p>{user?.email || 'No account connected'}</p></div></div>
          <Link className="work-row" href={user ? '/forgot-password' : '/login'}>{user ? 'Change password' : 'Sign in'}<ArrowRight size={18}/></Link>
        </section>
        <section className="work-panel">
          <h2>Register storage</h2>
          <div className="work-row"><div><b>Next bill #{counter + 1}</b><p>Your products and sales are saved in this browser. Keep a separate copy before moving to another device.</p></div></div>
          <Link className="work-row" href="/portal/backup">Backups and reminders<ArrowRight size={18}/></Link>
        </section>
      </div>
    </div>
  </div>;
}
