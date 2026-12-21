'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, Search, X, ArrowUpRight } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { receiptNumber } from '@/lib/receipt';
import { useAuth } from '@/context/AuthContext';
import RegisterConnection from './RegisterConnection';

export default function Header({open,show}:{open:boolean;show:()=>void}) {
  const { searchProducts, customers, sales } = useAppContext();
  const { user } = useAuth();
  const [query,setQuery] = useState('');
  const term = query.trim();
  const products = term ? searchProducts(term,6) : [];
  const contacts = term ? customers.filter(c=>c.phoneNumber?.includes(term)).slice(0,4) : [];
  const bills = term ? sales.filter(s=>s.billNumber && (String(s.billNumber) === term.replace(/^#/, '') || receiptNumber(s).toUpperCase() === term.toUpperCase())).slice(-3) : [];
  return <header className="shop-header">
    <button className="mobile-toggle" aria-label="Shop menu" aria-controls="shop-nav" aria-expanded={open} onClick={show}><Menu/></button>
    <div className="shop-search" onKeyDown={e=>{if(e.key==='Escape')setQuery('')}}
      onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setQuery('')}}>
      <Search size={19}/>
      <input type="text" value={query} placeholder="Product, barcode, phone or bill #" aria-label="Search products, customers or bills" onChange={e=>setQuery(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.parentElement?.querySelector('a')?.click()}}/>
      {query && <button aria-label="Clear search" onClick={()=>setQuery('')}><X size={18}/></button>}
      {term && <div className="found-items" onClick={()=>setQuery('')}>
        {!products.length && !contacts.length && !bills.length && <p>No matching records</p>}
        {products.map(p=><Link key={p.id} href={'/portal/inventory?q='+encodeURIComponent(p.barcode || p.name)}>
          <div>{p.name}<small>{p.barcode} · {p.quantity} {p.unit} in stock</small></div>
          <b>₹{p.discountedPrice}</b>
        </Link>)}
        {contacts.map(c=><Link key={c.id || c.phoneNumber} href={'/portal/customers?phone='+encodeURIComponent(c.phoneNumber)}>
          <div>{c.phoneNumber}<small>Customer history</small></div><ArrowUpRight size={18}/>
        </Link>)}
        {bills.map(s=><Link key={s.id} href={'/portal/customers?bill='+s.billNumber}>
          <div>Bill {receiptNumber(s)}<small>{new Date(s.date).toLocaleDateString('en-IN')}</small></div><b>₹{s.total.toLocaleString('en-IN')}</b>
        </Link>)}
      </div>}
    </div>
    <RegisterConnection/>
    <Link aria-label="Shop profile" href="/portal/profile" className="shop-id"><span>{user?.shopName || 'My shop'}</span><strong>{(user?.shopName || 'AD').slice(0,2).toUpperCase()}</strong></Link>
  </header>;
}
