'use client';
import { useEffect, useState } from 'react';
import { registerOwner } from '@/utils/storage';

export type Preferences = {
  days: number; verified?: number; downloaded?: number; snoozed?: number;
};

const getKey = () => 'ad:backups:' + registerOwner();
const changed = 'dukaan:backups';
function read(): Preferences {
  try { return { days: 1, ...JSON.parse(localStorage.getItem(getKey()) || '{}') }; }
  catch { return { days: 1 }; }
}
export function setBackupPrefs(update: Partial<Preferences>) {
  localStorage.setItem(getKey(), JSON.stringify({ ...read(), ...update }));
  window.dispatchEvent(new Event(changed));
}
export function useBackupPrefs() {
  const [prefs, set] = useState(read);
  useEffect(()=>{
    const refresh=()=>set(read());
    window.addEventListener(changed,refresh);
    window.addEventListener('storage',refresh);
    const timer=setInterval(refresh,60000);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener(changed,refresh);
      window.removeEventListener('storage',refresh);
    };
  },[]);
  const now=Date.now();
  const last=Math.max(prefs.verified || 0,prefs.downloaded || 0);
  const due=prefs.days>0 && now >= (prefs.snoozed || 0) && now-last >= prefs.days*86400000;
  return {prefs,due};
}

export const displayDate = (value: number|string) => new Date(value).toLocaleString('en-IN',{
  day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',
});
