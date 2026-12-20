import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import type { Cart, RegisterData, Snapshot } from '../src/lib/backup/types';
import { counterFloor, fingerprint, legacyRegister, seal, unseal, validateRegister } from '../src/lib/backup/archive';

const store = new Map<string, string>();
const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  removeItem: (key: string) => store.delete(key),
};
let register: typeof import('../src/utils/storage');
let db: LocalForage;
const product = { name: 'Tea', quantity: 8, costPrice: 75, discountedPrice: 125, unit: 'pc', hsnSacCode: '0902' };
const customer = { id:'c', phoneNumber:'0123456789' };
const sale = { id:'s', customerId:'c', items:[{ ...product, cartQuantity: 2 }], billNumber: 121, date: '2026-01-30', total:250 };
const carts: Cart[] = [{ id:'cart-1', name:'Cart 1', isActive:true, customerPhone:'', items:[{ ...product, cartQuantity: 1 }] }];
const passphrase = 'fixture passphrase';

before(async () => {
  Object.assign(globalThis, { window:globalThis, self:globalThis, localStorage:storage });
  register = await import('../src/utils/storage');
  db = (await import('localforage')).default;
  await db.ready();
  assert.equal(db.driver(),db.INDEXEDDB);
});

beforeEach(async () => {
  store.clear();
  await db.clear();
  storage.setItem('user', JSON.stringify({ _id:'a' }));
  storage.setItem('token', 'never-export-this');
  storage.setItem('expenses_data', JSON.stringify([{ description:'Rent', amount:5000 }]));
  storage.setItem('liabilities_data', JSON.stringify([{ description:'Supplier', amount:2000 }]));
  await db.setItem('products',[product]);
  await db.setItem('customers',[customer]);
  await db.setItem('sales',[sale]);
  await db.setItem('current_bill_number', 99);
});

async function snapshot() {
  await register.loadRegister();
  return register.readSnapshot(carts);
}

test('opening a pre-upgrade register is read only and the receipt counter never goes backwards', async () => {
  const before = [...store];
  const loaded = await register.loadRegister();
  assert.equal(loaded.counter,121);
  assert.equal(await db.getItem('current_bill_number'),99);
  assert.deepEqual(await db.getItem('products'),[product]);
  assert.deepEqual([...store],before);
  assert.equal(loaded.expenses[0].amount,5000);
  assert.equal(loaded.liabilities[0].amount,2000);
});

test('legacy-only, empty IndexedDB and conflicting stores are recoverable without merging', async () => {
  const old = JSON.stringify([{ ...product, quantity: 12 }]);
  storage.setItem('products',old);
  assert.equal((await snapshot()).legacy.products,old);
  assert.deepEqual((await snapshot()).products,[product]);
  await db.setItem('products',[]);
  assert.equal((await snapshot()).products[0].quantity,12);
  await db.removeItem('products');
  assert.equal((await snapshot()).products[0].quantity,12);
  await register.saveProducts([]);
  assert.equal((await snapshot()).products.length,0);
  assert.equal(storage.getItem('products'),old);
});

test('encrypted file round trip covers open carts, accounting, supplier records and no sign-in secrets', async () => {
  const data = await snapshot();
  const copy: Snapshot = { version:2, owner:'a', createdAt:new Date().toISOString(), data,
    records:{ owner:'a', parties:[{ name:'Supplier' }], bills:[{ billNumber: '123' }] } };
  assert.ok(!JSON.stringify(copy).includes('never-export-this'));
  const file = await seal(copy,passphrase);
  assert.ok(!JSON.stringify(file).includes(customer.phoneNumber));
  assert.deepEqual(await unseal(file,passphrase),copy);
  await assert.rejects(unseal(file,'wrong passphrase'), /verified/);
  const first = file.ciphertext[0] === 'Q' ? 'R' : 'Q';
  await assert.rejects(unseal({ ...file, ciphertext:first + file.ciphertext.slice(1) },passphrase), /verified/);
  assert.throws(() => validateRegister({ ...data, sales:[{ ...sale, items:null }] }));
});

test('restore twice, edit the restored shop, and undo without touching the original', async () => {
  const before = await snapshot();
  const incoming: RegisterData = { ...before, sales:[], products:[{ ...product, quantity:1 }], counter:40 };
  await register.activateRestore(incoming,await fingerprint(before),carts);
  const after = await snapshot();
  assert.equal(after.counter,121);
  assert.equal(after.products[0].quantity,1);
  await register.saveProducts([{ ...product, quantity: 3 }]);
  const edited = await snapshot();
  await register.activateRestore(incoming,await fingerprint(edited),carts);
  assert.deepEqual(await snapshot(),after);
  const history = await register.safetyHistory();
  assert.equal(history.length,2);
  assert.deepEqual(await register.readSafety(history[0].id),edited);
  assert.deepEqual(await register.readSafety(history[1].id),before);
  await register.activateRestore(await register.readSafety(history[1].id),await fingerprint(after),carts);
  assert.deepEqual((await snapshot()).sales,before.sales);
  assert.deepEqual(await db.getItem('products'),[product]);
  assert.equal(await db.getItem('current_bill_number'),99);
  storage.setItem('user',JSON.stringify({ _id:'b' }));
  await assert.rejects(register.readSafety(history[0].id));
  await assert.rejects(register.saveProducts([]), /another tab/);
});

test('quota failure during staging leaves active data and history unchanged', async () => {
  const before = await snapshot();
  const original = db.setItem;
  db.setItem = (key, value) => {
    if (key.startsWith('workspace:')) throw new Error('quota exceeded');
    return original.call(db,key,value);
  };
  try {
    await assert.rejects(register.activateRestore({ ...before, sales:[] },await fingerprint(before),carts),/quota/);
  } finally { db.setItem = original; }
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await register.safetyHistory(),[]);
});

test('stale restores and writes fail closed', async () => {
  const before = await snapshot();
  const hash = await fingerprint(before);
  await assert.rejects(register.activateRestore(before,hash,[]),/changed/);
  await db.setItem('products',[{ ...product, quantity:6 }]);
  await assert.rejects(register.activateRestore(before,hash,carts),/another tab/);
  await assert.rejects(register.saveProducts([]),/another tab/);
  assert.equal((await snapshot()).products[0].quantity,6);
  storage.setItem('expenses_data','corrupt');
  await assert.rejects(register.loadRegister());
  assert.equal(storage.getItem('expenses_data'),'corrupt');
});

test('checkout commits stock, customers, sales and receipt number once', async () => {
  const before = await snapshot();
  const next = counterFloor(before)+1;
  const commit = () => register.saveCheckout([{ ...product, quantity:7 }], [customer], [sale,{ ...sale,id:'new',billNumber:next }], next);
  const results = await Promise.allSettled([commit(),commit()]);
  assert.equal(results.filter(result => result.status==='fulfilled').length,1);
  const after = await snapshot();
  assert.equal(after.counter,122);
  assert.equal(after.sales.length,2);
  assert.equal(after.products[0].quantity,7);
  assert.deepEqual(after.customers,[customer]);
});

test('legacy backup only supplies its three lists', async () => {
  const before = await snapshot();
  const result = legacyRegister({ products:[product], sales:[], customers:[] },before);
  assert.ok(result.products[0].id);
  assert.deepEqual(result.expenses,before.expenses);
  assert.deepEqual(result.liabilities,before.liabilities);
  assert.equal(result.counter,before.counter);
});
