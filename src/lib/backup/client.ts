import { fingerprint, seal, unseal } from './archive';
import type { Envelope, Snapshot } from './types';
import { registerOwner } from '../../utils/storage';

export const endpoint = '/api/backup/snapshots';

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const owner = registerOwner();
  const response = await fetch(url, {
    cache: 'no-store',
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + localStorage.getItem('token'),
      'Content-Type': 'application/json',
      'X-Shop-Id': owner,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch((): null => null);
  if (!response.ok || !result) throw new Error(result?.message || (response.status === 413
    ? 'Cloud backups are limited to 4 MB. Download an encrypted file instead.'
    : 'This service is unavailable. You can still save a local backup.'));
  if (owner !== registerOwner() || (result.owner && owner !== result.owner))
    throw new Error('Your account changed. Reload before continuing.');
  return result;
}

export const getArchive = (id: string) => request<Envelope>(endpoint + '?id=' + encodeURIComponent(id));

export async function createCopy(snapshot: Snapshot, passphrase: string, cloud: boolean) {
  if (snapshot.owner !== registerOwner()) throw new Error('Your account changed. Reload before continuing.');
  const file = await seal(snapshot, passphrase);
  let saved = file;
  if (cloud) {
    if (snapshot.owner !== registerOwner()) throw new Error('Account changed. Reload the register.');
    const { id } = await request<{ id: string }>(endpoint, file);
    saved = await getArchive(id);
  }
  const checked = await unseal(saved, passphrase);
  if (await fingerprint(snapshot) !== await fingerprint(checked))
    throw new Error('Could not verify this backup. Please create another copy.');
  return saved;
}

export function download(data: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
