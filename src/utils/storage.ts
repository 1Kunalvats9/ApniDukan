import type { RegisterData, SafetyEntry, Cart } from '../lib/backup/types';
type Pointer = { id:string; history:SafetyEntry[] };
import localforage from 'localforage';
import { counterFloor, fingerprint, lists, validateRegister } from '../lib/backup/archive';

// Keep the original database, store and driver order. Opening the app never
// deletes localStorage keys or rewrites old products.
if (typeof window !== 'undefined') {
  localforage.config({
    name: 'apni-dukaan', storeName: 'inventory',
    driver: [localforage.INDEXEDDB, localforage.WEBSQL, localforage.LOCALSTORAGE],
  });
}

const legacy: Record<string,string> = { expenses: 'expenses_data', liabilities: 'liabilities_data' };
const keyFor = (name: string) => name === 'counter' ? 'current_bill_number' : name;
const lockName = 'apni-dukaan:register';
let queue: Promise<unknown> = Promise.resolve();

async function exclusive<T>(work: () => Promise<T>): Promise<T> {
  if (globalThis.navigator?.locks) return await navigator.locks.request(lockName, work);
  const pending = queue.then(work);
  queue = pending.catch(() => {});
  return pending;
}

function sessionStorageAvailable() { return typeof sessionStorage !== 'undefined'; }

export function registerOwner(): string {
  if (sessionStorageAvailable() && sessionStorage.getItem('ad:local-register')) return 'device';
  return JSON.parse(localStorage.getItem('user') || 'null')?._id || 'device';
}

const pointerKey = (owner: string) => 'recovery:' + owner;
const workspaceKey = (id: string) => 'workspace:' + id;
const safetyKey = (owner: string, id: string) => 'safety:' + owner + ':' + id;

async function readOriginal() {
  const data: RegisterData = { products: [], sales: [], customers: [], expenses: [], liabilities: [], parties: [], counter: 0, carts: [], legacy: {} };
  const [storedLists, receipt] = await Promise.all([
    Promise.all(lists.map(name => legacy[name] ? null : localforage.getItem<unknown[]>(name))),
    localforage.getItem<number>('current_bill_number'),
  ]);
  for (const [index,name] of lists.entries()) {
    const old = localStorage.getItem(legacy[name] || name);
    const stored = storedLists[index];
    if (old !== null && stored !== null && stored.length) data.legacy[name] = old;
    // A divergent old restore is retained for export, never merged automatically.
    const useOld = old !== null && (!stored || !stored.length);
    data[name] = useOld ? JSON.parse(old) : stored ?? [];
    if (!Array.isArray(data[name])) throw new Error('Cannot read ' + name + '. No data was replaced.');
  }
  data.counter = receipt ?? 0;
  return data;
}

async function current(owner: string) {
  const pointer = await localforage.getItem<Pointer>(pointerKey(owner));
  if (!pointer) return { id: null, data: await readOriginal() };
  const data = await localforage.getItem<RegisterData>(workspaceKey(pointer.id));
  if (!data) throw new Error('The restored register is unavailable. Reload before continuing.');
  return { id: pointer.id, data };
}

// This tab can only write to the revision it actually read. A restore or
// another tab's edits must not be overwritten by an older React state.
let loaded: { owner: string; id: string | null; hash: string } | null;
function revision(data: RegisterData) {
  const { carts, legacy, ...fields } = data;
  const persisted = { ...fields, legacy: lists.map(key => legacy?.[key]) };
  return crypto.subtle ? fingerprint(persisted) : JSON.stringify(persisted);
}

export const loadRegister = () => exclusive(async () => {
  const owner = registerOwner();
  const { id, data } = await current(owner);
  loaded = { owner, id, hash: await revision(data) };
  return { ...data, counter: counterFloor(data), workspace: id || 'original', owner };
});

async function checkedRegister() {
  const owner = registerOwner();
  const { id, data } = await current(owner);
  if (!loaded || loaded.owner !== owner || loaded.id !== id || loaded.hash !== await revision(data)) {
    throw new Error('This register changed in another tab. Reload to see the latest data.');
  }
  return { owner, id, data };
}

export const readSnapshot = (carts: Cart[]) => exclusive(async () => {
  const { data } = await checkedRegister();
  return validateRegister({ ...data, carts });
});

export const getCurrentBillNumber = async () => counterFloor((await current(registerOwner())).data);

async function writeOriginal(changes: Partial<RegisterData>) {
  const keys = Object.keys(changes) as (keyof RegisterData)[];
  if (keys.length === 1) {
    const key = keys[0];
    if (legacy[key]) localStorage.setItem(legacy[key], JSON.stringify(changes[key]));
    else await localforage.setItem(keyFor(key), changes[key]);
    return;
  }

  // LocalForage doesn't expose multi-key transactions. Use the same IndexedDB
  // store for checkout so the sale, stock and receipt number commit together.
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('apni-dukaan');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('inventory', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error('Checkout was interrupted.'));
      try {
        for (const key of keys) tx.objectStore('inventory').put(changes[key], keyFor(key));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally { db.close(); }
}

async function save(changes: Partial<RegisterData>) {
  const source = loaded;
  return exclusive(async () => {
    if (!source || source !== loaded) throw new Error('This register changed. Reload before saving.');
    const { owner, id, data } = await checkedRegister();
    const next = { ...data, ...changes };
    let workspace = id;
    // When a write first creates a LocalForage list, keep the old raw list in
    // the revision too. No original localStorage value is removed.
    if (!id) {
      for (const name of lists) {
        if (!legacy[name] && changes[name]?.length) {
          const old = localStorage.getItem(name);
          if (old !== null) next.legacy[name] = old;
        }
      }
    }
    const hash = await revision(next);
    if (registerOwner() !== owner) throw new Error('Account changed. Reload before saving.');
    if (id) {
      await localforage.setItem(workspaceKey(id), next);
    } else if ((Object.keys(changes).length > 1 && localforage.driver() !== localforage.INDEXEDDB)
      || (changes.products?.length === 0 && localStorage.getItem('products') !== null)) {
      // Stage fallback checkouts and intentional empty lists without reviving old localStorage rows.
      const target = crypto.randomUUID();
      workspace = target;
      await writeVerified(workspaceKey(target), next);
      await localforage.setItem(pointerKey(owner), { id: target, history: [] });
    } else {
      await writeOriginal(changes);
    }
    // The transaction has committed. Use its exact values in the UI instead
    // of reading every sale and product a second time after each write.
    loaded = { owner, id: workspace, hash };
    return { ...next, counter: counterFloor(next), workspace: workspace || 'original', owner };
  });
}

export const saveProducts = (products: RegisterData['products']) => save({ products });
export const saveExpenses = (expenses: RegisterData['expenses']) => save({ expenses });
export const saveLiabilities = (liabilities: RegisterData['liabilities']) => save({ liabilities });
export const saveCheckout = (products: RegisterData['products'], customers: RegisterData['customers'], sales: RegisterData['sales'], counter: number) => save({ products, customers, sales, counter });

async function writeVerified(key: string, data: RegisterData) {
  const expected = await fingerprint(data);
  await localforage.setItem(key, data);
  if (await fingerprint(await localforage.getItem(key)) !== expected) {
    throw new Error('Storage verification failed. The active register is unchanged.');
  }
}

export async function safetyHistory() {
  return (await localforage.getItem<Pointer>(pointerKey(registerOwner())))?.history ?? [];
}

export async function readSafety(id: string) {
  const entry = (await safetyHistory()).find(item => item.id === id);
  if (!entry) throw new Error('This safety copy is unavailable.');
  const saved = await localforage.getItem<RegisterData>(safetyKey(registerOwner(), id));
  if (!saved || await fingerprint(saved) !== entry.hash) throw new Error('Could not verify the safety copy.');
  return validateRegister(saved);
}

export function activateRestore(incoming: RegisterData, preview: string, carts: Cart[]) {
  return exclusive(async () => {
    const { owner, data } = await checkedRegister();
    const previous = validateRegister({ ...data, carts });
    if (await fingerprint(previous) !== preview) throw new Error('Your register changed. Review the backup again.');
    const target = validateRegister({ ...incoming, counter: Math.max(counterFloor(previous), counterFloor(incoming)) });
    const id = crypto.randomUUID();
    const history = await safetyHistory();
    await writeVerified(safetyKey(owner, id), previous);
    await writeVerified(workspaceKey(id), target);
    // This single write is the commit point. All prior data remains untouched.
    if (registerOwner() !== owner) throw new Error('Account changed. Reload the page.');
    await localforage.setItem(pointerKey(owner), {
      id, history: [{ id, createdAt: new Date().toISOString(), hash: preview }, ...history],
    });
    loaded = null;
  });
}

export async function hasLegacyRegister() {
  const { data, id } = await current('device');
  return Boolean(id) || data.counter > 0 || lists.some(key => data[key].length > 0);
}
