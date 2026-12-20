import { connectAuthDatabase } from '../../../lib/authDatabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = (ok: boolean) => Response.json({ database: ok ? 'available' : 'unavailable' },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
  try {
    const db = await connectAuthDatabase();
    if (!db) return status(false);
    const { ok } = await db.connection.db.command({ ping: 1 }, { timeoutMS: 4000 });
    return status(ok === 1);
  } catch { return status(false); }
}
