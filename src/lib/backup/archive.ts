import type { RegisterData, Snapshot, Envelope } from './types';
// Only register data goes into this envelope. Never serialize the browser's entire storage.
export const lists = ['products', 'customers', 'sales', 'parties', 'expenses', 'liabilities'] as const;
const encoder = new TextEncoder();
const format = 'apni-dukaan/register-v2';

function check(ok: unknown, message = 'This backup is incomplete or has an unsupported format.') {
  if (!ok) throw new Error(message);
}

function encode(bytes: Uint8Array) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
const decode = (text: string) => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));

export function validateRegister(data: RegisterData) {
  const record = (x: unknown) => x && typeof x === 'object' && !Array.isArray(x);
  check(record(data));
  for (const key of lists) check(Array.isArray(data[key]) && data[key].every(record));
  check(Number.isSafeInteger(data.counter) && data.counter >= 0);
  check(data.products.every(p => Number.isFinite(p.discountedPrice)));
  check(data.products.every(p => typeof p.name === 'string' && Number.isFinite(p.quantity)));
  check(data.sales.every(s => Array.isArray(s.items) && s.items.every(record) && Number.isFinite(s.total)));
  check(data.customers.every(c => typeof c.phoneNumber === 'string'));
  check(data.expenses.concat(data.liabilities).every(e => Number.isFinite(e.amount)));
  check(Array.isArray(data.carts) && data.carts.every(c => record(c) && typeof c.id === 'string'
    && Array.isArray(c.items) && c.items.every(record)));
  return data;
}

// V1 backups did not contain the full register. Retain the other local records and
// never guess a missing customer relationship or reuse a printed receipt number.
export function legacyRegister(partial: Pick<RegisterData,'products'|'customers'|'sales'>, current: RegisterData) {
  check((['products', 'sales', 'customers'] as const).every(k => Array.isArray(partial[k])));
  const withId = <T extends {id?:string; _id?:string}>(row: T) => ({ ...row, id: row.id || row._id || crypto.randomUUID() });
  const data = {
    ...current,
    products: partial.products.map(withId),
    customers: partial.customers.map(withId),
    sales: partial.sales.map(withId),
  };
  return validateRegister(data);
}

export function counterFloor(data: RegisterData) {
  return data.sales.reduce((n, sale) => {
    const bill = Number(sale.billNumber);
    return Number.isSafeInteger(bill) ? Math.max(n, bill) : n;
  }, data.counter);
}

export async function fingerprint(value: unknown) {
  return encode(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(value)))));
}

async function keyFor(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export function validEnvelope(file: Partial<Envelope>): file is Envelope {
  return file?.format === format && typeof file.salt === 'string' && file.salt.length === 24
    && typeof file.iv === 'string' && file.iv.length === 16
    && typeof file.ciphertext === 'string' && file.ciphertext.length > 24
    && Object.keys(file).length === 4;
}

export async function seal(snapshot: Snapshot, passphrase: string): Promise<Envelope> {
  check(crypto.subtle, 'Use HTTPS or localhost to encrypt backups.');
  validateRegister(snapshot.data);
  check(passphrase?.trim().length >= 12, 'Use at least 12 characters for the backup passphrase.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(passphrase, salt);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(format) },
    key, encoder.encode(JSON.stringify(snapshot)));
  return { format, salt: encode(salt), iv: encode(iv), ciphertext: encode(new Uint8Array(encrypted)) };
}

export async function unseal(file: Envelope, passphrase: string): Promise<Snapshot> {
  check(crypto.subtle, 'Use HTTPS or localhost to open backups.');
  check(validEnvelope(file));
  let snapshot;
  try {
    const key = await keyFor(passphrase, decode(file.salt));
    const plain = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: decode(file.iv), additionalData: encoder.encode(format),
    }, key, decode(file.ciphertext));
    snapshot = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error('Check the passphrase and file. The backup could not be verified.');
  }
  check(snapshot?.version === 2 && Number.isFinite(Date.parse(snapshot.createdAt)));
  check(typeof snapshot.owner === 'string');
  if (snapshot.records) check(snapshot.records.owner === snapshot.owner &&
    Array.isArray(snapshot.records.parties) && Array.isArray(snapshot.records.bills));
  validateRegister(snapshot.data);
  return snapshot;
}

export function parseFile(text: string): Envelope {
  try { return JSON.parse(text); }
  catch { throw new Error('Select a valid Apni Dukaan backup file.'); }
}
