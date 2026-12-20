'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { Product } from '@/lib/backup/types';
import { getUnitById, getUnitsByType } from '@/utils/units';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (quantity:number,unit:string) => void;
  product: Product | null;
  currentQuantity?: number;
  currentUnit?: string;
  editing?: boolean;
}

const options: Record<string,number[]> = {
  kg:[0.01,0.025,0.05,0.1,0.25,0.5,0.75,1,1.5,2,2.5,3,5,10,25],
  g:[10,25,50,100,250,500,750,1000],
  l:[0.05,0.1,0.25,0.5,0.75,1,1.5,2,5,10],
  ml:[50,100,250,500,750,1000],
  m:[0.1,0.25,0.5,0.75,1,2,5,10],
  cm:[10,25,50,75,100,200],
};

export default function QuantitySelectorModal({isOpen,onClose,onConfirm,product,currentQuantity=1,currentUnit='pc',editing}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [input,setInput] = useState(String(currentQuantity));
  const [unit,setUnit] = useState(currentUnit);
  useEffect(()=>{
    if (!isOpen || !product) return;
    setInput(String(currentQuantity));
    setUnit(currentUnit);
    const popup = dialog.current;
    popup?.showModal();
    return ()=>popup?.close();
  },[isOpen,currentQuantity,currentUnit,product]);
  if (!isOpen || !product) return null;
  const stockUnit = product.unit || 'pc';
  const base = getUnitById(stockUnit);
  const selected = getUnitById(unit);
  const units = base ? getUnitsByType(base.type) : [];
  const multiplier = (selected?.baseMultiplier || 1) / (base?.baseMultiplier || 1);
  const quantity = Number((Number(input) * multiplier).toFixed(6));
  const valid = quantity > 0 && quantity <= product.quantity && (base?.type !== 'piece' || Number.isInteger(quantity));
  const step = ['kg','m','l'].includes(unit) ? 0.25 : 1;
  function changeUnit(id: string) {
    const nextMultiplier = getUnitById(id)?.baseMultiplier || 1;
    setInput(String(Number((quantity * (base?.baseMultiplier || 1) / nextMultiplier).toFixed(6))));
    setUnit(id);
  }
  return <dialog ref={dialog} className="quantity-dialog" aria-label="Choose quantity" onCancel={onClose}>
    <form className="shop-form" onSubmit={e=>{
      e.preventDefault();
      if (valid) { onConfirm(quantity,stockUnit); onClose(); }
    }}>
      <div className="work-title"><h2>{product.name}</h2><button type="button" aria-label="Close quantity editor" onClick={onClose}><X size={22}/></button></div>
      <p>{product.quantity} {stockUnit} in stock · ₹{product.discountedPrice} per {stockUnit}</p>
      <div className="quantity-input">
        <button type="button" aria-label="Subtract" onClick={()=>setInput(String(Math.max(0,Number(input)-step)))}><Minus size={18}/></button>
        <input className="input" aria-label="Quantity" type="number" min="0" step="any" inputMode="decimal" required value={input} onChange={e=>setInput(e.target.value)}/>
        <button type="button" aria-label="Add" onClick={()=>setInput(String(Number(input)+step))}><Plus size={18}/></button>
        <select aria-label="Unit" className="input" value={unit} onChange={e=>changeUnit(e.target.value)}>
          {units.length ? units.map(u=><option value={u.id} key={u.id}>{u.symbol}</option>) : <option value={stockUnit}>{stockUnit}</option>}
        </select>
      </div>
      <div className="work-buttons">
        {(options[unit] || [1,2,3,4,5,6,10,12,24]).map(n=><button className="work-secondary" type="button" key={n} disabled={n*multiplier > product.quantity}
          aria-pressed={Number(input)===n} onClick={()=>setInput(String(n))}>{n} {unit}</button>)}
      </div>
      <p role="status">{valid ? quantity + ' ' + stockUnit + ' · ₹' + (quantity*product.discountedPrice).toFixed(2) : quantity > product.quantity ? 'Quantity exceeds available stock.' : 'Enter a valid quantity in the selling unit.'}</p>
      <button className="work-action" type="submit" disabled={!valid}>{editing ? 'Update quantity' : 'Add to cart'}</button>
    </form>
  </dialog>;
}
