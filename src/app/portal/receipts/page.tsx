'use client';

import { useEffect, useState } from 'react';
import { v4 as uuid } from 'uuid';
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Plus, Printer, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import type { Sale } from '@/lib/backup/types';
import {
  nextReceipt, printReceipt, receiptMarkup, slipCSS, type ReceiptSection, type ReceiptSettings,
} from '@/lib/receipt';
import './receipts.css';

const tabs = ['Shop details', 'Numbering', 'Layout'] as const;
const columns = [
  ['phone', 'Customer phone'], ['time', 'Time of sale'], ['mrp', 'MRP column'],
  ['hsn', 'HSN/SAC codes'], ['savings', 'Savings when discounted'],
] as const;
const paperSizes = [58, 80] as const;
const sectionTypes = ['Registration number', 'Payment details', 'Return policy', 'Custom text'];

function sampleSale(date: string, settings: ReceiptSettings, counter: number): Sale {
  const { sequence, number } = nextReceipt(settings, counter);
  return {
    id: 'preview', date, customerId: '', billNumber: sequence, receiptNumber: number,
    items: [
      { name: 'Toned milk · 500 ml', quantity: 12, cartQuantity: 2, unit: 'pc', originalPrice: 32, discountedPrice: 30, hsnSacCode: '0401' },
      { name: 'Tea leaves · 250 g', quantity: 8, cartQuantity: 1, unit: 'pc', originalPrice: 135, discountedPrice: 125, hsnSacCode: '0902' },
    ],
    total: 185,
  };
}

export default function Receipts() {
  const { receiptSettings, saveReceiptSettings, counter } = useAppContext();
  const [draft, setDraft] = useState(receiptSettings);
  const [start, setStart] = useState(String(Math.max(counter + 1, receiptSettings.start)));
  const [tab, setTab] = useState<typeof tabs[number]>('Shop details');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [date] = useState(() => new Date().toISOString());
  const validStart = /^\d{1,12}$/.test(start) && Number(start) > counter;
  const settings = { ...draft, start: validStart ? Number(start) : counter + 1 };
  const sample = sampleSale(date, settings, counter);
  const dirty = JSON.stringify(draft) !== JSON.stringify(receiptSettings) ||
    start !== String(Math.max(counter + 1, receiptSettings.start));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);

  function change(update: Partial<ReceiptSettings>) {
    setStatus('');
    setError('');
    setDraft(previous => ({ ...previous, ...update }));
  }
  function updateSection(id: string, update: Partial<ReceiptSection>) {
    change({ sections: draft.sections.map(s => s.id === id ? { ...s, ...update } : s) });
  }
  function moveSection(id: string, direction: number) {
    const sections = [...draft.sections];
    const index = sections.findIndex(s=>s.id===id);
    const to = index + direction;
    if (to < 0 || to >= sections.length) return;
    [sections[index],sections[to]] = [sections[to],sections[index]];
    change({sections});
  }
  function addSection(type: string) {
    const id = uuid();
    const position = type === 'Registration number' ? 'header' : 'footer';
    change({ sections: [...draft.sections, {
      id, position, label: type === 'Custom text' ? '' : type, text: '', visible: true,
    }] });
    requestAnimationFrame(()=>document.getElementById('label-'+id)?.focus());
  }
  function revert() {
    change(receiptSettings);
    setStart(String(Math.max(counter + 1, receiptSettings.start)));
  }
  function save() {
    if (!draft.name.trim()) {
      setTab('Shop details');
      document.getElementById('receipt-design')?.scrollIntoView();
      setError('Enter the shop name to print on the receipt.');
      return;
    }
    if (!validStart || !/^[A-Za-z0-9/-]*$/.test(draft.prefix)) {
      setTab('Numbering');
      document.getElementById('receipt-design')?.scrollIntoView();
      setError('Check your prefix and next bill number.');
      return;
    }
    try {
      const clean = { ...settings, name: settings.name.trim(), title: settings.title.trim() || 'Sales receipt',
        gstin: settings.gstin.trim(), sections: settings.sections.filter(s=>s.label.trim() || s.text.trim()) };
      saveReceiptSettings(clean);
      setDraft(clean);
      setStart(String(clean.start));
      setError('');
      setStatus('Receipt design saved on this register.');
    } catch (e) { setError(e.message || 'Unable to save this design. Check browser storage.'); }
  }

  return <div id="receipt-design" className="work-view receipt-editor">
    <div className="work-title">
      <div><p>Shop settings</p><h1>Receipt design</h1></div>
      <div className="work-buttons">
        <a className="preview-jump work-link" href="#receipt-preview"><Eye size={17}/>Preview</a>
        <button className="work-secondary" onClick={revert} disabled={!dirty}><RotateCcw size={17}/>Discard changes</button>
        <button className="work-action" onClick={save}><Save size={17}/>Save design</button>
      </div>
    </div>
    {(error || status) && <div className="backup-notice" role={error ? 'alert' : 'status'}>
      {!error && <Check size={19}/>}{error || status}
    </div>}
    <div className="design-grid">
      <div className="design-tools">
        <section className="work-panel">
          <div className="design-tabs" aria-label="Receipt controls">
            {tabs.map(label=><button key={label} aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}
          </div>
          {tab === 'Shop details' && <div className="shop-form">
            <label>Shop name<input className="input" value={draft.name} maxLength={90} placeholder="Your shop’s display name" onChange={e=>change({name:e.target.value})}/></label>
            <label>Address<textarea className="input" rows={2} value={draft.location} maxLength={240} placeholder="Street, city and PIN code" onChange={e=>change({location:e.target.value})}/></label>
            <div className="design-pair">
              <label>Contact number<input className="input" type="tel" value={draft.contact} maxLength={50} onChange={e=>change({contact:e.target.value})}/></label>
              <label>GSTIN<input className="input" autoCapitalize="characters" value={draft.gstin} maxLength={15} placeholder="Optional" onChange={e=>change({gstin:e.target.value.toUpperCase()})}/></label>
            </div>
            <label>Other registration details<textarea className="input" rows={2} value={draft.registration} maxLength={400}
              placeholder="FSSAI, Udyam or another licence number" onChange={e=>change({registration:e.target.value})}/></label>
            <label>Receipt title<input className="input" maxLength={65} value={draft.title} placeholder="Sales receipt" onChange={e=>change({title:e.target.value})}/></label>
            <label>Closing message<textarea className="input" rows={2} maxLength={300} value={draft.footer} onChange={e=>change({footer:e.target.value})}/></label>
            <p>Leave optional fields empty to hide them. GSTIN and registration details print as text. This editor does not calculate tax.</p>
          </div>}
          {tab === 'Numbering' && <div className="shop-form">
            <div className="number-preview">
              <div><small>Next receipt</small><b>{sample.receiptNumber}</b></div>
              <div><small>Then</small><b>{nextReceipt(settings,sample.billNumber).number}</b></div>
            </div>
            <label>Prefix<input className="input" maxLength={20} value={draft.prefix} placeholder="e.g. STORE-"
              onChange={e=>change({prefix:e.target.value.toUpperCase()})}/>
              <small>Use letters, numbers, hyphens or slashes. Leave blank for digits only.</small>
            </label>
            <div className="design-pair">
              <label>Next number<input type="text" inputMode="numeric" className="input" maxLength={12} value={start} aria-invalid={!validStart}
                onChange={e=>{setStart(e.target.value);setError('');setStatus('');}}/></label>
              <label>Minimum digits<select className="input" value={draft.digits} onChange={e=>change({digits:Number(e.target.value)})}>
                {[1,2,3,4,5,6,7,8].map(n=><option value={n} key={n}>{n} · {String(1).padStart(n,'0')}</option>)}
              </select></label>
            </div>
            {!validStart && <p role="alert">Choose a whole number from {counter+1} to 999999999999.</p>}
            <p>The last number recorded here is {counter}. The counter advances only when a sale is saved. Set a higher number to continue a previous series.</p>
            <p>Number changes apply to new sales. Reprints use the original number with the current design.</p>
            <p>Use a different prefix for each offline register if you run multiple counters.</p>
          </div>}
          {tab === 'Layout' && <div className="shop-form layout-controls">
            <h2>Show on receipt</h2>
            {columns.map(([key,label])=><label key={key} className="design-switch">
              {label}<input type="checkbox" role="switch" checked={draft.show[key]} onChange={e=>change({show:{...draft.show,[key]:e.target.checked}})}/>
            </label>)}
            <p>Item names, quantities, prices, date and total stay visible.</p>
          </div>}
        </section>
        <section className="work-panel">
          <h2>Custom sections <small>{draft.sections.length} added</small></h2>
          <div className="shop-form">
            {draft.sections.map((section,i) => <div key={section.id} className="custom-block">
              <div className="block-tools">
                <b>Section {i+1}</b>
                <button title="Move up" aria-label="Move section up" disabled={!i} onClick={()=>moveSection(section.id,-1)}><ArrowUp size={17}/></button>
                <button title="Move down" aria-label="Move section down" disabled={i===draft.sections.length-1} onClick={()=>moveSection(section.id,1)}><ArrowDown size={17}/></button>
                <button title={section.visible?'Hide section':'Show section'} aria-label={section.visible?'Hide section':'Show section'}
                  onClick={()=>updateSection(section.id,{visible:!section.visible})}>{section.visible?<Eye size={17}/>:<EyeOff size={17}/>}</button>
                <button title="Remove section" aria-label="Remove section" onClick={()=>change({sections:draft.sections.filter(s=>s.id!==section.id)})}><Trash2 size={17}/></button>
              </div>
              <label>Heading<input id={'label-'+section.id} className="input" maxLength={64} value={section.label} onChange={e=>updateSection(section.id,{label:e.target.value})}/></label>
              <label>Text or number<textarea className="input" rows={2} maxLength={500} value={section.text} onChange={e=>updateSection(section.id,{text:e.target.value})}/></label>
              <label>Position<select className="input" value={section.position} onChange={e=>updateSection(section.id,{position:e.target.value as ReceiptSection['position']})}>
                <option value="header">Under shop details</option><option value="footer">Below total</option>
              </select></label>
            </div>)}
            <p>Add a heading, a number or a few lines of text.</p>
            <div className="work-buttons">{sectionTypes.map(type=><button key={type} className="work-secondary" onClick={()=>addSection(type)}><Plus size={16}/>{type}</button>)}</div>
          </div>
        </section>
        <div className="design-save"><p>{dirty?'Unsaved changes':'Saved settings apply to this browser.'}</p>
          <button className="work-action" onClick={save}><Save size={17}/>Save design</button>
        </div>
        {error && <p role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
      </div>
      <section className="design-preview" aria-label="Receipt preview" id="receipt-preview">
        <div className="preview-head">
          <h2>Live preview</h2>
          <div className="paper-sizes">{paperSizes.map(size=><button key={size} aria-pressed={draft.paper===size}
            onClick={()=>change({paper:size})}>{size} mm</button>)}</div>
        </div>
        <div className="paper-tray">
          <style>{slipCSS}</style>
          <div className="preview-sheet" dangerouslySetInnerHTML={{__html:receiptMarkup(sample,'98••• ••210',settings)}}/>
        </div>
        <button className="work-secondary" onClick={()=>{
          if (!printReceipt(sample,'98••• ••210',undefined,settings,true)) setError('Allow pop-ups to print the sample.');
        }}><Printer size={18}/>Print sample</button>
        <a className="preview-jump work-link" href="#receipt-design"><ArrowUp size={16}/>Edit design</a>
        <p>This sample uses example items and a masked customer number. Printing it won’t record a sale.</p>
      </section>
    </div>
  </div>;
}
