import { registerOwner } from '@/utils/storage';

export function readReceiptSettings() {
  try {
    return JSON.parse(localStorage.getItem('ad:receipt:' + registerOwner()) || '{}') as {
      name?:string; contact?:string; location?:string; registration?:string; footer?:string;
    };
  } catch { return {}; }
}

import { escapeHtml } from '@/utils/escapeHtml';
import type { Sale } from './backup/types';

export function printReceipt(sale: Sale, phone: string, target = window.open('', '_blank', 'width=450,height=700')) {
  if (!target || target.closed) return false;
  const settings = readReceiptSettings();
  const shop = JSON.parse(localStorage.getItem('user') || '{}');
  const info = [settings.location ?? shop.location, settings.contact ?? shop.phoneNumber, settings.registration]
    .filter(Boolean).map(line => '<p>' + escapeHtml(line) + '</p>').join('');
  const savings = sale.items.reduce((sum, item) =>
    sum + Math.max(0, (item.originalPrice ?? item.discountedPrice) - item.discountedPrice) * item.cartQuantity, 0);
  const amount = (price: number) => Number(price).toFixed(2);
  const lines = sale.items.map(item => '<tr><td>' + escapeHtml(item.name) + '</td><td>' +
    escapeHtml(item.cartQuantity) + ' ' + escapeHtml(item.unit || '') + '</td><td>' +
    amount(item.originalPrice ?? item.discountedPrice) + '</td><td>' + amount(item.discountedPrice) +
    '</td><td>' + amount(item.cartQuantity * item.discountedPrice) + '</td></tr>').join('');
  target.document.open();
  target.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${escapeHtml(sale.billNumber || '')}</title>
    <style>@page{margin:3mm}body{font:12px/1.4 monospace;color:black;width:100%;max-width:76mm;margin:auto;overflow-wrap:anywhere}
    h1,p,footer{text-align:center;margin:4px 0;white-space:pre-line}h1{font-size:18px}table{width:100%;font-size:11px;border-collapse:collapse}
    td,th{text-align:right;padding:3px 1px;vertical-align:top}td:first-child,th:first-child{text-align:left;width:26%}
    section,th{border-block:1px dashed;padding-block:6px;margin:10px 0}section{text-align:right}b{font-size:15px}</style></head>
    <body><h1>${escapeHtml(settings.name || shop.shopName || 'Apni Dukaan')}</h1>${info}
    <p>Sales receipt ${sale.billNumber ? '#' + escapeHtml(sale.billNumber) : ''}</p>
    <p>${new Date(sale.date).toLocaleString('en-IN')} · ${escapeHtml(phone || 'Walk-in')}</p>
    <table><thead><tr><th>Item</th><th>Qty</th><th>MRP</th><th>Rate</th><th>Total</th></tr></thead><tbody>${lines}</tbody></table>
    <section><b>Total ₹${amount(sale.total)}</b>${savings > 0 ? '<br>Saved ₹' + amount(savings) : ''}</section>
    <footer>${escapeHtml(settings.footer ?? 'Thank you for shopping with us!')}</footer></body></html>`);
  target.document.close();
  target.focus();
  target.print();
  return true;
}
