'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ReceiptText, Settings, LayoutDashboard, Package, PlusCircle, Users, ShoppingCart, Printer, ChartNoAxesColumn, LogOut, DatabaseBackup, FileText, BookOpen, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import Brand from '../Brand';

export const links = [
  ['dashboard', 'Overview', LayoutDashboard],
  ['sell', 'Sell', ShoppingCart],
  ['inventory', 'Inventory', Package],
  ['add-product', 'Add product', PlusCircle],
  ['print-barcode', 'Print barcodes', Printer],
  ['customers', 'Customers', Users],
  ['parties', 'Supplier bills', FileText],
  ['analytics', 'Analytics', ChartNoAxesColumn],
  ['accounting', 'Accounting', BookOpen],
  ['backup', 'Backups', DatabaseBackup],
  ['receipts', 'Receipt design', ReceiptText],
  ['profile', 'Shop settings', Settings],
] as const;

export default function Sidebar({open,close}:{open:boolean;close:()=>void}) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const menu = nav.current;
    const active = menu?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!menu || !active) {
      menu?.style.removeProperty('--rail-position');
      return;
    }
    // Use the real link position so section gaps and wrapped labels are included.
    const align = () => {
      const center = active.offsetTop + active.offsetHeight / 2;
      menu.style.setProperty('--rail-position', (center - 12) + 'px');
    };
    align();
    const observer = new ResizeObserver(align);
    for (const link of menu.children) observer.observe(link);
    return () => observer.disconnect();
  }, [path]);

  const { logout } = useAuth();
  return <>
    <button className="rail-scrim" data-open={open} onClick={close} aria-label="Close menu" tabIndex={-1}/>
    <aside className="shop-rail" data-open={open} id="shop-nav">
      <div className="rail-head"><Link href="/portal/dashboard" onClick={close}><Brand/></Link><button onClick={close} aria-label="Close menu"><X/></button></div>
      <nav ref={nav} aria-label="Shop navigation">
        {links.map(([key,label,Icon])=>
          <Link key={key} href={'/portal/'+key} aria-current={path==='/portal/'+key?'page':undefined} onClick={close}>
            <Icon size={20} strokeWidth={1.8}/>{label}
          </Link>)}
      </nav>
      <button className="signout" onClick={()=>{logout();window.location.replace('/')}}><LogOut size={19}/>Sign out</button>
    </aside>
  </>;
}
