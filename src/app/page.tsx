'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Boxes, Check, ChevronRight, CloudUpload, Menu, Minus, Plus, Printer, ReceiptText, ScanBarcode, Store, X } from 'lucide-react';
import Brand from './components/Brand';
import './home.css';

const modes = [
  { title: 'Billing', headline: 'Scan the goods,', italic: 'print the bill.', text: 'From a single packet to a monthly grocery run, make a bill and update stock in one go.' },
  { title: 'Inventory', headline: 'Know your stock,', italic: 'shelf by shelf.', text: 'Find a product by name or barcode, check what’s left and see what needs restocking.' },
];
const sample = [
  { name: 'Toned milk', unit: '500 ml', price: 30, stock: 24, color: '#cfe4ff' },
  { name: 'Tea leaves', unit: '250 g', price: 125, stock: 18, color: '#dce995' },
  { name: 'Atta', unit: '1 kg', price: 54, stock: 12, color: '#ffc6ad' },
];
const questions = [
  ['Where are my sales saved?', 'Sales, products and customer history are saved in this browser. Keep using the same device and browser profile. Save an encrypted backup before switching computers or clearing site data.'],
  ['Can I use a barcode scanner?', 'Yes. Use a scanner that types into the barcode field, or search for an item by name in Sell. You can also print barcode labels from your product list.'],
  ['How do I keep a copy of my records?', 'Open Backups in your shop. Save an encrypted file outside this device or create a cloud copy. Keep your backup passphrase somewhere safe. You’ll need it to open that copy.'],
  ['Can I serve two customers at once?', 'Open another cart in Sell to start a second bill. Switch between carts whenever you need to, and finish open bills before leaving the register.'],
];

function Trail({ stock }: { stock: boolean }) {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotion(!media.matches);
    sync();
    media.addEventListener('change',sync);
    return () => media.removeEventListener('change',sync);
  }, []);
  const words = stock ? 'Milk · 24 packs   /   Tea · 18 packs   /   Atta · 12 bags   /   ' : '2 × Milk ₹30   /   Tea ₹125   /   Atta ₹54   /   ';
  const output = stock ? 'Milk 24 → 22   ·   Tea 18 → 17   ·   Atta 12 → 11   /   ' : 'Bill #1042  ·  Milk ₹60  ·  Tea ₹125  ·  Atta ₹54  ·  Total ₹239   /   ';
  return <div className="receipt-trail" aria-hidden="true">
    <svg viewBox="0 0 1440 450" fill="none" preserveAspectRatio="xMidYMax meet">
      <defs>
        <path id="incoming" d="M-160 94 C-32 15 51 294 241 208 C423 126 276 -51 181 75 C68 225 388 402 720 402"/>
        <path id="outgoing" d="M720 402 C1040 402 1230 277 1610 224"/>
      </defs>
      <use href="#outgoing" stroke="#191919" strokeWidth="30"/>
      <text fill="#191919" opacity="0.26"><textPath href="#incoming" startOffset="-1550" dy="5">
        {motion && <animate attributeName="startOffset" from="-1550" to="0" dur="38s" repeatCount="indefinite"/>}
        <tspan dy="5" textLength="1550" lengthAdjust="spacing">{words.repeat(4)}</tspan><tspan textLength="1550" lengthAdjust="spacing">{words.repeat(4)}</tspan>
      </textPath></text>
      <text fill="#ffffed"><textPath href="#outgoing">
        {motion && <animate attributeName="startOffset" from="-1200" to="0" dur="25s" repeatCount="indefinite"/>}
        <tspan dy="5" textLength="1200" lengthAdjust="spacing">{output.repeat(2)}</tspan><tspan textLength="1200" lengthAdjust="spacing">{output.repeat(2)}</tspan>
      </textPath></text>
    </svg>
    <div className="scan-point"><div className="scan-label"><Check size={15}/>{stock ? 'Stock updated' : 'Bill saved · ₹239'}</div>
      <div className="scan-bars">
        <svg viewBox="0 0 106 52" width="106" height="52" fill="none">
          <path stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" d="M5 16V6h11m74 0h11v10M5 36v10h11m74 0h11V36"/>
          <path stroke="currentColor" strokeWidth="24" strokeDasharray="2 2 1 2 4 1 2 3 1 2 3 1 1 4 3 2 4 2 1 1 2 2 1 2 4 1 2 3 2 2 1 2 3 1 3 2 1 2 3 1 2 2" d="M13 26H93"/>
          <path className="laser" d="M8 26H98" stroke="#ce4320" strokeWidth="3" strokeLinecap="round"/>
        </svg>
      </div>
    </div>
  </div>
}

function SampleSale() {
  const [qty, setQty] = useState([2,1,1]);
  const total = qty.reduce((sum,n,i)=>sum+n*sample[i].price,0);
  const change = (index: number, step: number) => setQty(prev => prev.map((n,i) => i===index ? n+step : n));
  return <section id="counter" className="home-section counter">
    <div className="home-label">Try the counter</div>
    <h2>One sale, <em>two updates.</em></h2>
    <p>Change the quantities on this sample bill. Watch the shelf count change with them.</p>
    <div className="sample-shop">
      <div className="sample-items">
        <div className="sample-title"><Store/>Meera General Store</div>
        {sample.map((item,i)=><div className="sample-row" key={item.name}>
          <span className="pack" style={{background:item.color}}>{item.name[0]}</span>
          <div>{item.name}<small>{item.unit} · ₹{item.price}</small></div>
          <div className="quantity">
            <button aria-label={'Remove one '+item.name} disabled={!qty[i]} onClick={()=>change(i,-1)}><Minus size={16}/></button>
            <span>{qty[i]}</span>
            <button aria-label={'Add one '+item.name} disabled={qty[i]===item.stock} onClick={()=>change(i,1)}><Plus size={16}/></button>
          </div>
        </div>)}
        <div className="sample-total" aria-live="polite">Total <span>₹{total.toLocaleString('en-IN')}</span></div>
      </div>
      <div className="sample-stock">
        <div className="sample-title"><Boxes/>Stock after this sale</div>
        {sample.map((item,i)=><div key={item.name}>
          <div className="sample-total">{item.name}<span>{item.stock-qty[i]} left</span></div>
          <div className="shelf"><div style={{width:100*(item.stock-qty[i])/item.stock+'%',background:item.color}}/></div>
        </div>)}
        <button className="sample-reset" onClick={()=>setQty([2,1,1])}>Reset sample bill</button>
      </div>
    </div>
  </section>
}

export default function Home() {
  const [mode, setMode] = useState(0);
  const [menu, setMenu] = useState(false);
  const [signedIn,setSignedIn] = useState(false);
  const [savedRegister, setSavedRegister] = useState(false);
  useEffect(()=>{
    if (localStorage.getItem('token') || sessionStorage.getItem('ad:local-register')) {
      setSignedIn(true);
    } else if (!localStorage.getItem('ad:signed-out')) {
      import('@/utils/storage').then(mod => mod.hasLegacyRegister()).then(setSavedRegister).catch(()=>{});
    }
  },[]);
  const content=modes[mode];
  const dest=(signedIn || savedRegister)?'/portal/dashboard':'/signup';
  const label=signedIn?'Open my shop':savedRegister?'Open register':'Create a shop';
  return <main className="home">
    <a href="#protection" className="announcement">Keep a copy of your shop records <span>See how <ChevronRight size={15}/></span></a>
    <nav className="home-nav" aria-label="Main">
      <Link href="/"><Brand/></Link>
      <div className="mode-switch">{modes.map((m,i)=><button key={m.title} aria-pressed={i===mode} onClick={()=>setMode(i)}>{m.title}</button>)}</div>
      <div className="home-links" data-open={menu} onClick={()=>setMenu(false)}>
        <a href="#counter">Demo</a><a href="#answers">FAQs</a>
        <Link href={signedIn?'/portal/backup':'/login'}>{signedIn?'Backups':'Sign in'}</Link>
      </div>
      <Link href={dest} className="home-cta"><Store size={18}/>{label}</Link>
      <button className="home-menu" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
    </nav>
    <section className="hero">
      <Trail stock={mode===1}/>
      <div className="hero-copy" key={mode}>
        <div className="home-label">Apni Dukaan {content.title}</div>
        <h1>{content.headline}<br/><em>{content.italic}</em></h1>
        <p>{content.text}</p>
        <Link href={dest} className="home-cta"><Store size={20}/>{label}<ArrowRight size={18}/></Link>
        <div className="hero-note">For shops of all sizes. Runs in your browser.</div>
      </div>
    </section>
    <div className="home-band">
      <div className="home-label">At your counter</div>
      <div className="capabilities">{([[ScanBarcode,'Barcode scanning'],[ReceiptText,'Multiple carts'],[Boxes,'Stock alerts'],[Printer,'Receipt printing'],[CloudUpload,'Encrypted backups']] as const).map(([Icon,name])=><span key={String(name)}><Icon/>{String(name)}</span>)}</div>
      <SampleSale/>
    </div>
    <section id="protection" className="home-section protection">
      <div className="home-label">Register backups</div>
      <h2>Your sales history,<br/><em>ready to take with you.</em></h2>
      <p>Keep an encrypted copy of this browser’s sales, stock and customer records. Review the numbers before restoring a copy.</p>
      <Link href={signedIn?'/portal/backup':'/login'} className="home-cta">{signedIn?'Open backups':'Sign in to back up'} <ArrowRight size={18}/></Link>
    </section>
    <section id="answers" className="home-section answers">
      <h2>Good <em>questions.</em></h2>
      {questions.map(([title,answer])=><details key={title}><summary>{title}<Plus size={22}/></summary><p>{answer}</p></details>)}
    </section>
    <footer className="home-footer"><Brand/><a href="#counter">Try the counter</a><Link href={dest}>{label} <ArrowRight size={18}/></Link></footer>
  </main>
}
