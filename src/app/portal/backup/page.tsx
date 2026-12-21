'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudUpload, Download, RefreshCw } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { nextReceipt } from '@/lib/receipt';
import { useAuth } from '@/context/AuthContext';
import { displayDate, setBackupPrefs, useBackupPrefs } from '@/lib/backup/reminders';
import { activateRestore, readSafety, readSnapshot, registerOwner, safetyHistory } from '@/utils/storage';
import { counterFloor, fingerprint, legacyRegister, lists, parseFile, unseal, validateRegister } from '@/lib/backup/archive';
import { createCopy, download, endpoint, getArchive, request } from '@/lib/backup/client';
import type { RegisterData, SafetyEntry, ShopRecords, Snapshot } from '@/lib/backup/types';
import './backup.css';

type Entry = { _id: string; createdAt: string };
type History = { entries: Entry[]; more: boolean };
type Legacy = Pick<RegisterData, 'products'|'customers'|'sales'> & Partial<Entry>;
type Preview = { source: string; before: RegisterData; hash: string; data: RegisterData; records?: ShopRecords };

export default function Backups() {
  const { products, customers, sales, carts, refreshData, receiptSettings } = useAppContext();
  const { user } = useAuth();
  const localOnly = registerOwner() === 'device';
  const { prefs } = useBackupPrefs();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [includeRecords, setIncludeRecords] = useState(false);
  const [openKey, setOpenKey] = useState('');
  const [file, setFile] = useState<File>();
  const [email, setEmail] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [cursor, setCursor] = useState('');
  const [history, setHistory] = useState<History>({ entries: [], more: false });
  const [olderLists, setOlderLists] = useState<string[]>([]);
  const [local, setLocal] = useState<SafetyEntry[]>([]);
  const [status, setStatus] = useState('Checking cloud storage…');
  const [preview, setPreview] = useState<Preview>();
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const notice = useRef<HTMLDivElement>(null);
  const refresh = useCallback(async (before = '') => {
    if (registerOwner() === 'device') { setStatus('Local register · sign in for cloud backups'); return; }
    try {
      const result = await request<History>(endpoint + (before ? '?before=' + encodeURIComponent(before) : ''));
      setHistory(old => before ? { ...result, entries: [...old.entries, ...result.entries] } : result);
      setStatus('Connected to cloud storage');
    } catch (e) { setStatus(e.message || 'Cloud unavailable'); }
  }, []);
  useEffect(() => {
    refresh();
    safetyHistory().then(setLocal).catch(() => setError('Could not read local recovery history.'));
  }, [refresh]);

  useEffect(() => {
    readSnapshot(carts).then(data=>{
      setOlderLists(lists.filter(key => data.legacy?.[key] && data.legacy[key] !== JSON.stringify(data[key])));
    }).catch(() => setOlderLists([]));
  }, [carts]);

  async function reviewEarlierBrowserData() {
    const current = await readSnapshot(carts);
    const alternate = { ...current };
    for (const key of lists) {
      const raw = current.legacy?.[key];
      if (raw) alternate[key] = JSON.parse(raw);
    }
    await review('Older browser data', validateRegister(alternate));
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      if ((user?._id || 'device') !== registerOwner()) throw new Error('Account changed. Sign in again.');
      await action();
    } catch (e) { setError(e.message || 'Please try again.'); }
    finally {
      setBusy(false);
      requestAnimationFrame(() => notice.current?.scrollIntoView({ block: 'nearest' }));
    }
  }

  async function create(cloud: boolean) {
    if (!confirmed) throw new Error('Confirm the register belongs to your shop.');
    if (repeat !== password) throw new Error('The two passphrases do not match.');
    if (password.trim().length < 12) throw new Error('Use at least 12 characters for the backup passphrase.');
    const owner = registerOwner();
    const data = await readSnapshot(carts);
    const records = cloud || includeRecords ? await request<ShopRecords>(endpoint + '?records') : undefined;
    const createdAt = new Date().toISOString();
    const copy = await createCopy({ version: 2, owner, data, createdAt, records }, password, cloud);
    if (cloud) {
      setBackupPrefs({ verified: Date.now(), snoozed: 0 });
      setMessage('Cloud backup saved. We downloaded and decrypted it to verify your records.');
      await refresh();
    } else {
      download(copy, 'apni-dukaan-' + createdAt.replaceAll(':', '-'));
      setBackupPrefs({ downloaded: Date.now(), snoozed: 0 });
      setMessage('Download requested. Check your Downloads folder and store a copy away from this device.');
    }
    setPassword(''); setRepeat(''); setConfirmed(false);
  }

  async function review(source: string, data: RegisterData | Legacy, records?: ShopRecords) {
    const before = await readSnapshot(carts);
    const incoming = 'counter' in data ? data : legacyRegister(data, before);
    setAccept(false);
    setPreview({ source, before, data: incoming, hash: await fingerprint(before), records });
  }

  async function open(id?: string) {
    if (!openKey) throw new Error('Enter the passphrase used to make this backup.');
    if (!id && !file) throw new Error('Choose a backup file first.');
    const archive = id ? await getArchive(id) : parseFile(await file.text());
    const snapshot: Snapshot = await unseal(archive, openKey);
    if (snapshot.owner !== 'device' && snapshot.owner !== registerOwner()) throw new Error('Sign in to the shop that made this backup.');
    await review(displayDate(snapshot.createdAt), snapshot.data, snapshot.records);
    setOpenKey('');
  }

  async function older(transfer: boolean, before?: string) {
    const result = await request<Legacy>(transfer ? '/api/transfer' : '/api/backup/restore',
      transfer ? {} : { email, password: oldPassword, before });
    setOldPassword('');
    setCursor(result._id || '');
    await review('Legacy copy' + (result.createdAt ? ' · ' + displayDate(result.createdAt) : ''), result);
  }

  async function restore() {
    if (!preview || !accept) throw new Error('Review and confirm this switch.');
    await activateRestore(preview.data, preview.hash, carts);
    setPreview(undefined);
    await refreshData(true);
    setMessage('Register switched. You can return to the previous register under Safety copies.');
    setBackupPrefs({ downloaded: 0, verified: 0, snoozed: 0 });
    setLocal(await safetyHistory());
  }

  return <div className="work-view backups">
    <div className="work-title">
      <div><p>{user?.shopName || 'this register'} · This browser</p><h1>Backups</h1></div>
      <label>Remind me on the dashboard
        <select value={prefs.days} onChange={e => setBackupPrefs({ days: Number(e.target.value), snoozed: 0 })}>
          <option value={1}>Daily</option><option value={7}>Weekly</option><option value={0}>Off</option>
        </select>
      </label>
    </div>
    <div className="backup-notice">
      <div><b>{products.length} products · {customers.length} customers · {sales.length} sales</b>
        <p>{prefs.verified ? 'Cloud copy verified ' + displayDate(prefs.verified) : 'No cloud copy verified on this device yet.'}</p>
        {Boolean(prefs.downloaded) && <p>File requested {displayDate(prefs.downloaded)}</p>}
      </div>
      <div><b>{status}</b><p>Backups run only when you start them.</p></div>
      <button onClick={() => refresh()} disabled={busy}><RefreshCw size={17}/>Refresh</button>
    </div>
    <div ref={notice} className="backup-feedback" aria-live="polite">
      {busy ? <p>Checking your records…</p> : error ? <p role="alert">{error}</p> : message && <p>{message}</p>}
    </div>
    {preview ? <section className="work-panel">
      <h2>Review backup <small>{preview.source}</small></h2>
      <fieldset disabled={busy} className="backup-form">
        <p>Switching opens a separate register and saves a safety copy of this one on your device. The two sets of sales stay separate.</p>
        {preview.source.startsWith('Legacy') && <p>Legacy copies only replace products, customers and sales. Older copies may lack product IDs, costs and customer links.</p>}
        <table><thead><tr><th>Records</th><th>Current</th><th>Backup</th></tr></thead>
          <tbody>{[...lists, 'carts' as const].map(key => <tr key={key}><th>{key}</th><td>{preview.before[key].length}</td><td>{preview.data[key].length}</td></tr>)}</tbody>
        </table>
        <div className="backup-notice">
          <div>Current sales <b>₹{preview.before.sales.reduce((sum, sale)=>sum+sale.total,0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
          <div>Backup sales <b>₹{preview.data.sales.reduce((sum, sale)=>sum+sale.total,0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b></div>
        </div>
        <b>Next bill {nextReceipt(receiptSettings, Math.max(counterFloor(preview.before),counterFloor(preview.data))).number}</b>
        {preview.records && <div><p>{preview.records.parties.length} suppliers and {preview.records.bills.length} supplier bills are archived. Switching leaves live supplier records unchanged.</p>
          <button className="work-link" onClick={() => download(preview.records, 'supplier-records')}>Export supplier records as unencrypted JSON</button></div>}
        <label className="backup-check"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)}/>I confirm these records belong to {user?.shopName || 'this register'} and want to switch this device to the backup.</label>
        <div className="work-buttons"><button className="work-action" onClick={() => run(restore)} disabled={!accept}>Save safety copy and switch</button>
          <button className="work-secondary" onClick={() => { setPreview(undefined); setError(''); }}>Cancel</button></div>
      </fieldset>
    </section> : <fieldset className="work-grid" disabled={busy}>
      <section className="work-panel">
        <h2>Create a backup</h2>
        <div className="backup-form">
          <p>Save products, customers, sales, open carts, expenses, liabilities and the last bill number. Keep your passphrase safe. It cannot be recovered.</p>
          <label>Backup passphrase<input type="password" autoComplete="new-password" placeholder="At least 12 characters" value={password} onChange={e => setPassword(e.target.value)}/></label>
          <label>Confirm passphrase<input type="password" autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)}/></label>
          <label className="backup-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>I’ve checked that this browser’s records belong to {user?.shopName || 'this register'}.</label>
          <label className="backup-check"><input type="checkbox" disabled={localOnly} checked={includeRecords} onChange={e => setIncludeRecords(e.target.checked)}/>Include online suppliers and bills in my file</label>
          <div className="work-buttons">
            <button className="work-action" onClick={() => run(() => create(false))}><Download size={18}/>Save file</button>
            <button className="work-secondary" disabled={localOnly} onClick={() => run(() => create(true))}><CloudUpload size={18}/>Save to cloud</button>
          </div>
          <p>Both copies are encrypted here. Cloud copies include supplier records and bill links, up to 4 MB. Images stay in their existing storage.</p>
        </div>
      </section>
      <div className="backup-group">
        <section className="work-panel">
          <h2>Open a backup</h2>
          <div className="backup-form">
            <p>Enter the original passphrase, then preview a file or cloud copy. Files are opened on this device.</p>
            <label>Original passphrase<input type="password" autoComplete="off" value={openKey} onChange={e => setOpenKey(e.target.value)}/></label>
            <input aria-label="Backup file" type="file" accept=".json,application/json" onChange={e => setFile(e.target.files?.[0])}/>
            <button className="work-secondary" onClick={() => run(() => open())}>Preview file</button>
          </div>
          <h2>Cloud history</h2>
          {!history.entries.length && <p className="work-row">No cloud copies listed.</p>}
          {history.entries.map(item => <div className="work-row" key={item._id}><b>{displayDate(item.createdAt)}</b>
            <button className="work-link" onClick={() => run(() => open(item._id))}>Preview</button>
            <button aria-label={'Download backup from ' + displayDate(item.createdAt)} onClick={() => run(async () => download(await getArchive(item._id), 'apni-dukaan-' + item._id))}><Download size={19}/></button></div>)}
          {history.more && <button className="work-row" onClick={() => refresh(history.entries.at(-1)._id)}>Show older copies</button>}
        </section>
        <section className="work-panel">
          <h2>Safety copies</h2>
          {!local.length && <p className="work-row">Before each switch, your previous register is saved here on this device.</p>}
          {local.map(item => <div className="work-row" key={item.id}><b>{displayDate(item.createdAt)}</b>
            <button className="work-link" onClick={() => run(async () => review('Safety copy · ' + displayDate(item.createdAt), await readSafety(item.id)))}>Preview</button></div>)}
        </section>
        {olderLists.length > 0 && <details className="work-panel">
          <summary>Older data in this browser</summary>
          <div className="backup-form">
            <p>This browser also has older copies of {olderLists.join(', ')}. They are preserved separately in your backup. Review the totals before making any switch.</p>
            <button className="work-secondary" onClick={()=>run(reviewEarlierBrowserData)}>Compare older records</button>
          </div>
        </details>}
        {!localOnly && <details className="work-panel">
          <summary>Recover an older backup</summary>
          <div className="backup-form">
            <label>Original backup email<input type="email" value={email} onChange={e => { setEmail(e.target.value); setCursor(''); }}/></label>
            <label>Original backup password<input type="password" autoComplete="off" value={oldPassword} onChange={e => { setOldPassword(e.target.value); }}/></label>
            <button className="work-secondary" onClick={() => run(() => older(false))}>Preview legacy backup</button>
            {cursor && <button onClick={() => run(() => older(false, cursor))}>Find an earlier copy</button>}
            <button className="work-link" onClick={() => run(() => older(true))}>Preview transfer from linked database</button>
          </div>
        </details>}
      </div>
    </fieldset>}
  </div>;
}
