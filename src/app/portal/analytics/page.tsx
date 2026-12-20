'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';

const money = new Intl.NumberFormat('en-IN',{ style:'currency', currency:'INR' });
const periods = ['Today', 'This week', 'This month', 'This year'];

export default function Analytics() {
  const { products, sales, analytics } = useAppContext();
  const [period, setPeriod] = useState(2);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 1) start.setDate(start.getDate() - start.getDay());
  if (period === 2) start.setDate(1);
  if (period === 3) start.setMonth(0,1);
  const filtered = sales.filter(s => Date.parse(s.date) >= start.getTime() && Date.parse(s.date) <= now.getTime());
  const total = filtered.reduce((sum,s) => sum + s.total,0);
  const items = new Map<string,{name:string; unit:string; quantity:number; revenue:number}>();
  for (const sale of filtered) {
    for (const item of sale.items) {
      const unit = item.unit || 'pc';
      const key = (item.id || item.barcode || item.name) + '/' + unit;
      const line = items.get(key) || {name:item.name, unit, quantity:0, revenue:0};
      line.quantity += item.cartQuantity;
      line.revenue += item.cartQuantity * item.discountedPrice;
      items.set(key,line);
    }
  }
  const leaders = [...items.entries()].sort((a,b) => b[1].revenue - a[1].revenue).slice(0,8);
  const empty = products.filter(p=>p.quantity<=0).length;
  const low = products.filter(p=>p.quantity>0 && p.quantity<5).length;
  const levels = [['In stock',products.length-empty-low,'#345e50'],['Low stock',low,'#c19041'],['Out of stock',empty,'#ad5340']] as const;
  const stats = [
    ['Sales', money.format(total),periods[period]],['Bills',filtered.length.toLocaleString('en-IN'),'Completed checkouts'],
    ['Average bill',money.format(filtered.length ? total / filtered.length : 0),'Per checkout'],
    ['Stock value',money.format(analytics.inventoryWorth),products.length + ' products now'],
  ];
  return <div className="work-view">
    <div className="work-title"><div><p>{start.toLocaleDateString('en-IN')} – {now.toLocaleDateString('en-IN')}</p><h1>Analytics</h1></div>
      <div className="time-range">{periods.map((label,i)=><button key={label} onClick={()=>setPeriod(i)} aria-pressed={i===period}>{label}</button>)}</div>
    </div>
    <dl className="work-metrics">{stats.map(([title,value,note])=><div key={title}><dt>{title}</dt><dd>{value}</dd><dd>{note}</dd></div>)}</dl>
    <div className="work-grid">
      <section className="work-panel">
        <h2>Top sellers <small>{periods[period]}</small></h2>
        {leaders.length ? leaders.map(([key,item])=><div className="work-row" key={key}>
          <div><b>{item.name}</b><p>{item.quantity.toLocaleString('en-IN')} {item.unit} sold</p></div>
          <strong>{money.format(item.revenue)}</strong>
        </div>) : <div className="work-empty"><b>No sales in this period</b><p>Choose a different period or complete a sale.</p><Link href="/portal/sell">New sale <ArrowRight size={17}/></Link></div>}
      </section>
      <div className="grid gap-5">
        <section className="work-panel">
          <h2>Current inventory <Link href="/portal/inventory">Inventory <ArrowRight size={17}/></Link></h2>
          <div className="distribution" aria-hidden>{levels.map(([label,n,color])=><span key={label} style={{width:100*n/(products.length||1)+'%',background:color}}/>)}</div>
          {levels.map(([label,n,color])=><div key={label} className="work-row"><span><i style={{background:color}}/>{label}</span><b>{n}</b></div>)}
        </section>
        <section className="work-panel"><h2>Sales summary</h2>
          <div className="work-row">Today<b>{money.format(analytics.todaysIncome)}</b></div>
          <div className="work-row">All-time revenue<b>{money.format(analytics.totalSales)}</b></div>
          <div className="work-row">All-time bills<b>{analytics.totalCheckouts.toLocaleString('en-IN')}</b></div>
        </section>
      </div>
    </div>
  </div>;
}
