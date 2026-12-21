'use client';

import Link from 'next/link';
import { receiptNumber } from '@/lib/receipt';
import { ArrowRight, CloudUpload, Plus, Printer, ShoppingCart, ChartNoAxesColumn, ReceiptText, Package, Clock3 } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { useBackupPrefs, setBackupPrefs, displayDate } from '@/lib/backup/reminders';

const money = new Intl.NumberFormat('en-IN',{ style:'currency',currency:'INR',maximumFractionDigits:2 });
const count = new Intl.NumberFormat('en-IN');
const actions = [['add-product','Add product',Plus],['print-barcode','Print labels',Printer],['analytics','View reports',ChartNoAxesColumn]] as const;

export default function Dashboard() {
  const { analytics, products, sales, customers, nextBill } = useAppContext();
  const { prefs, due } = useBackupPrefs();
  const now = new Date();
  const today = sales.filter(s=>new Date(s.date).toDateString()===now.toDateString());
  const recent = [...sales].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,5);
  const low = products.filter(p=>p.quantity<5).sort((a,b)=>a.quantity-b.quantity);
  const stats = [
    ['Sales today', money.format(analytics.todaysIncome), count.format(today.length)+' bills today'],
    ['All sales', money.format(analytics.totalSales), count.format(sales.length)+' bills in total'],
    ['Stock value', money.format(analytics.inventoryWorth), 'At selling price'],
    ['Products', count.format(products.length), count.format(low.length)+' below 5 units'],
  ];

  return <div className="work-view">
    <div className="work-title">
      <div><p>{now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
        <h1>Shop overview</h1></div>
      <Link className="work-action" href="/portal/sell"><ShoppingCart size={20}/>New sale <span>{nextBill}</span></Link>
    </div>

    <dl className="work-metrics">{stats.map(([label,value,caption])=>
      <div key={label}><dt>{label}</dt><dd>{value}</dd><dd>{caption}</dd></div>
    )}</dl>

    <div className="shortcut-row">{actions.map(([path,label,Icon])=>
      <Link key={path} href={'/portal/'+path}><Icon size={19}/>{label}</Link>)}</div>

    <div className="backup-notice" data-due={due}>
      <CloudUpload size={24}/>
      <div><b>{due?'Time to back up this register':'Register backups'}</b>
        <p>{prefs.verified && prefs.verified >= (prefs.downloaded || 0)?'Cloud copy verified '+displayDate(prefs.verified):prefs.downloaded?'File download requested '+displayDate(prefs.downloaded):'Sales and inventory are stored in this browser. Keep a copy outside this device.'}</p>
      </div>
      {due && <button onClick={()=>setBackupPrefs({snoozed:Date.now()+3600000})}><Clock3 size={16}/>In an hour</button>}
      <Link href="/portal/backup">{due?'Back up now':'Manage'} <ArrowRight size={17}/></Link>
    </div>

    <div className="work-grid">
      <section className="work-panel">
        <h2>Recent sales <Link href="/portal/customers">Customers <ArrowRight size={16}/></Link></h2>
        {!recent.length && <div className="work-empty"><ReceiptText size={30}/><b>No sales yet</b><p>Finished bills will appear here.</p><Link href="/portal/sell">Start a bill <ArrowRight size={16}/></Link></div>}
        {recent.map((sale,index)=><div key={sale.id || index} className="work-row">
          <div><b>{sale.billNumber?'Bill '+receiptNumber(sale):'Sale'}</b>
            <p>{sale.customerPhone || customers.find(c=>c.id===sale.customerId)?.phoneNumber || 'Walk-in'} · {displayDate(sale.date)}</p></div>
          <strong>{money.format(sale.total)}</strong>
        </div>)}
      </section>
      <section className="work-panel">
        <h2>Stock alerts <Link href="/portal/inventory">Inventory <ArrowRight size={16}/></Link></h2>
        {!low.length && <div className="work-empty"><Package size={30}/><b>{products.length?'No low stock':'No products yet'}</b>
          <p>Items with fewer than five units appear here.</p><Link href="/portal/add-product">Add a product <ArrowRight size={16}/></Link></div>}
        {low.slice(0,5).map(p=><Link key={p.id} className="work-row" href={'/portal/inventory?q='+encodeURIComponent(p.barcode||p.name)}>
          <div><b>{p.name}</b><p>{p.barcode}</p></div>
          <strong className={p.quantity<=0?'stock-zero':'stock-low'}>{p.quantity<=0?'Out of stock':p.quantity+' '+p.unit+' left'}</strong>
        </Link>)}
      </section>
    </div>
  </div>;
}
