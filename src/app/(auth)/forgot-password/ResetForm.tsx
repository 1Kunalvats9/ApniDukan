'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lock, Mail, Store } from 'lucide-react';

const fields = [
  { name: 'email', label: 'Email address', icon: Mail },
  { name: 'newPassword', label: 'New password', icon: Lock },
  { name: 'confirmPassword', label: 'Confirm new password', icon: Lock },
];

export default function ResetForm() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.newPassword !== data.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const recoveryToken = window.location.hash.slice(1);
      const session = localStorage.getItem('token');
      const headers: Record<string,string> = { 'Content-Type': 'application/json' };
      if (recoveryToken) data.recoveryToken = recoveryToken;
      else if (session) headers.Authorization = `Bearer ${session}`;
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
      });
      if (response.ok) {
        if (recoveryToken) window.history.replaceState(null, '', window.location.pathname);
        setComplete(true);
      } else {
        const result = await response.json().catch(() => ({}));
        setError(result.message || 'The reset service is unavailable. Please try again later.');
      }
    } catch {
      setError('Could not reach the reset service. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Store className="mx-auto h-12 w-12 text-indigo-600" aria-hidden="true" />
        <h1 className="mt-6 text-center text-3xl font-bold text-slate-900">
          {complete ? 'Password updated' : 'Reset your password'}
        </h1>
        <div className="mt-8 rounded-lg bg-white px-4 py-8 shadow sm:px-10">
          {complete ? (
            <p role="status" className="text-center text-slate-700">
              You can now sign in with your new password.
            </p>
          ) : (
            <form className="space-y-6" onSubmit={handleSubmit}>
              {process.env.NODE_ENV === 'production' && (
                <p className="text-sm text-slate-600">
                  Use a browser where you’re signed in to this account. If you’re signed out,
                  ask your administrator for a one-time reset link and open it to use this form.
                </p>
              )}
              {fields.map(({ name, label, icon: Icon }) => (
                <div key={name}>
                  <label htmlFor={name} className="block text-sm font-medium text-slate-700">{label}</label>
                  <div className="mt-1 relative">
                    <Icon aria-hidden="true" className="absolute left-3 top-2 h-5 w-5 text-slate-400" />
                    <input
                      id={name}
                      name={name}
                      type={name === 'email' ? 'email' : 'password'}
                      autoComplete={name === 'email' ? 'email' : 'new-password'}
                      minLength={name === 'email' ? undefined : 6}
                      required
                      disabled={loading}
                      className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-md shadow-sm text-slate-900 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    />
                  </div>
                  {name === 'newPassword' && <p className="mt-1 text-sm text-slate-500">Use at least 6 characters.</p>}
                </div>
              ))}
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <button disabled={loading} className="w-full cursor-pointer rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
                {loading ? 'Resetting…' : 'Reset password'}
              </button>
            </form>
          )}
          <Link href="/login" className="mt-6 block text-center text-sm font-medium text-indigo-600 hover:text-indigo-500">
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
