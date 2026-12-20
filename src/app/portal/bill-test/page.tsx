'use client';

import { useEffect, useState } from 'react';
import { getCurrentBillNumber } from '../../../utils/storage';

// Inspect the existing counter without advancing or resetting it.
export default function BillTestPage() {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    getCurrentBillNumber().then(setCurrent);
  }, []);

  return (
    <section className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">Bill numbering</h1>
      <p>Current bill number: {current ?? '…'}</p>
      <p>Next bill number: {current === null ? '…' : current + 1}</p>
    </section>
  );
}
