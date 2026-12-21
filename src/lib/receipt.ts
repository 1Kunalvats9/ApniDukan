import { registerOwner } from '@/utils/storage';
import { escapeHtml as html } from '@/utils/escapeHtml';
import type { Sale } from './backup/types';

export interface ReceiptSection {
  id: string;
  label: string;
  text: string;
  position: 'header' | 'footer';
  visible: boolean;
}
export interface ReceiptSettings {
  name: string;
  location: string;
  contact: string;
  gstin: string;
  registration: string;
  title: string;
  footer: string;
  prefix: string;
  digits: number;
  start: number;
  paper: 58 | 80;
  show: { phone: boolean; time: boolean; mrp: boolean; hsn: boolean; savings: boolean };
  sections: ReceiptSection[];
}

export const receiptKey = () => 'ad:receipt:' + registerOwner();

export function receiptDefaults(shop: { shopName?: string; location?: string; phoneNumber?: string } = {}): ReceiptSettings {
  return {
    name: shop.shopName || '', location: shop.location || '', contact: shop.phoneNumber || '',
    gstin: '', registration: '', title: 'Sales receipt', footer: 'Thank you for shopping with us!',
    prefix: 'BILL-', digits: 4, start: 1, paper: 80,
    show: { phone: true, time: true, mrp: true, hsn: false, savings: true },
    sections: [],
  };
}

// Keep the original per-account key and the fields saved by Shop settings.
export function readReceiptSettings(): ReceiptSettings {
  try {
    const shop = JSON.parse(localStorage.getItem('user') || 'null');
    const defaults = receiptDefaults(shop?._id === registerOwner() ? shop : {});
    const saved = JSON.parse(localStorage.getItem(receiptKey()) || '{}');
    const result = { ...defaults, ...saved, show: { ...defaults.show, ...saved.show } };
    if (!Number.isSafeInteger(result.start) || result.start < 1) result.start = 1;
    if (!Number.isInteger(result.digits) || result.digits < 1 || result.digits > 8) result.digits = 4;
    if (!Array.isArray(result.sections)) result.sections = [];
    return result;
  } catch { return receiptDefaults(); }
}

export function nextReceipt(settings: ReceiptSettings, counter: number) {
  const sequence = Math.max(counter + 1, settings.start);
  const number = settings.prefix + String(sequence).padStart(settings.digits, '0');
  return { sequence, number };
}

export function receiptNumber(sale: Sale) {
  return typeof sale.receiptNumber === 'string' && sale.receiptNumber ? sale.receiptNumber : (sale.billNumber ? String(sale.billNumber) : '');
}

// The preview and the print document use the same markup and type sizes.
// All variable text is escaped. No custom text is used as CSS or HTML attributes.
export const slipCSS = `
.dukaan-slip{box-sizing:border-box;background:white;color:#111;font:12px/1.38 "Courier New",monospace;letter-spacing:0;overflow-wrap:anywhere;text-align:center;width:80mm;max-width:100%;padding:3mm}
.dukaan-slip.narrow{width:58mm;padding:2mm;font-size:11px}
.dukaan-slip .slip-text{white-space:pre-line;margin:2px 0}
.dukaan-slip .slip-name{font:700 1.55em/1.15 Arial,sans-serif;margin-bottom:5px}
.dukaan-slip .slip-title{font-size:1.14em;font-weight:bold;margin-top:9px}
.dukaan-slip .slip-number{font-weight:700}
.dukaan-slip .slip-meta{margin:6px 0}
.dukaan-slip .slip-row{display:flex;justify-content:space-between;gap:5px;text-align:left;align-items:baseline}
.dukaan-slip .slip-row>span:last-child{text-align:right}
.dukaan-slip .slip-rule{border-top:1px dashed #444;margin:8px 0}
.dukaan-slip .slip-prices{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:4px;text-align:right}
.dukaan-slip .slip-prices span:first-child{text-align:left}
.dukaan-slip .slip-item{text-align:left;font-weight:700;margin-top:7px}
.dukaan-slip .slip-hsn{text-align:left;font-size:.95em}
.dukaan-slip .slip-total{font-weight:bold;font-size:1.23em}
.dukaan-slip .slip-custom{margin:6px 0}
.dukaan-slip .slip-sample{border:1px solid;margin:0 0 8px;font-weight:bold;padding:3px}
`;

export function receiptMarkup(sale: Sale, phone: string, settings: ReceiptSettings, sample = false) {
  const { name, location, contact, gstin, registration, title, show, sections, footer } = settings;
  const number = receiptNumber(sale);
  const date = new Date(sale.date);
  const amount = (price: number) => Number(price).toFixed(2);
  const rule = '<div class="slip-rule"></div>';
  const text = (value: string) => value ? `<div class="slip-text">${html(value)}</div>` : '';
  const extras = (position: ReceiptSection['position']) => sections
    .filter(s => s.visible && s.position === position)
    .map(s => `<div class="slip-custom"><strong>${html(s.label)}</strong>${text(s.text)}</div>`).join('');
  const savings = sale.items.reduce((sum, item) =>
    sum + Math.max(0, (item.originalPrice ?? item.discountedPrice) - item.discountedPrice) * item.cartQuantity, 0);
  const lines = sale.items.map(item => `
    <div class="slip-item">${html(item.name)}</div>
    ${show.hsn && item.hsnSacCode ? `<div class="slip-hsn">HSN/SAC ${html(item.hsnSacCode)}</div>` : ''}
    <div class="slip-prices">
      <span>${html(item.cartQuantity)} ${html(item.unit)}</span>
      ${show.mrp ? `<span>${amount(item.originalPrice ?? item.discountedPrice)}</span>` : ''}
      <span>${amount(item.discountedPrice)}</span>
      <span>${amount(item.cartQuantity * item.discountedPrice)}</span>
    </div>`).join('');
  return `<div class="dukaan-slip${settings.paper === 58 ? ' narrow' : ''}">
    ${sample ? '<div class="slip-sample">SAMPLE · NOT A SALE</div>' : ''}
    ${name ? `<div class="slip-name">${html(name)}</div>` : ''}
    ${text(location)}${text(contact)}${gstin ? text('GSTIN ' + gstin) : ''}${text(registration)}${extras('header')}
    <div class="slip-title">${html(title || 'Sales receipt')}</div>
    ${number ? `<div class="slip-number">${html(number)}</div>` : ''}
    <div class="slip-meta">${date.toLocaleDateString('en-IN')}${show.time ? ' · ' + date.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : ''}
    ${show.phone && phone ? text('Customer ' + phone) : ''}</div>
    ${rule}<div class="slip-prices"><span>Qty</span>${show.mrp ? '<span>MRP</span>' : ''}<span>Rate</span><span>Amount</span></div>
    ${lines}${rule}
    <div class="slip-row slip-total"><span>Total</span><span>₹${amount(sale.total)}</span></div>
    ${show.savings && savings > 0 ? `<div class="slip-row"><span>You saved</span><span>₹${amount(savings)}</span></div>` : ''}
    ${rule}${extras('footer')}${text(footer)}
  </div>`;
}

export function printReceipt(sale: Sale, phone: string, target = window.open('', '_blank', 'width=450,height=700'),
  settings = readReceiptSettings(), sample = false) {
  if (!target || target.closed) return false;
  target.document.open();
  target.document.write(`<!doctype html><html><head><meta charset="utf-8">
    <title>${sample ? 'Sample' : 'Receipt'} ${html(receiptNumber(sale))}</title>
    <style>@page{margin:0}body{margin:0}.dukaan-slip{margin:auto}${slipCSS}</style></head>
    <body>${receiptMarkup(sale, phone, settings, sample)}</body></html>`);
  target.document.close();
  target.focus();
  target.print();
  return true;
}
