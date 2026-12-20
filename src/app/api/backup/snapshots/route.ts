import { json, withAccount } from '../../../../lib/backup/account';
import { validEnvelope } from '../../../../lib/backup/archive';
import RegisterBackup from '../../../../models/RegisterBackup';
import Party from '../../../../models/Party';
import Bill from '../../../../models/Bill';

const isId = (id: string) => /^[a-f0-9]{24}$/i.test(id);
const limit = 4_000_000;
export const GET = withAccount(async (request, user) => {
  const params = new URL(request.url).searchParams;
  const owner = user._id;
  if (params.has('records')) {
    const filter = { userId: String(owner) };
    const [parties, bills] = await Promise.all([Party.find(filter).lean(), Bill.find(filter).lean()]);
    return json({ owner, parties, bills });
  }
  if (params.has('id')) {
    const id = params.get('id');
    if (!isId(id)) return json({ message: 'Invalid backup ID.' }, 400);
    const result = await RegisterBackup.findOne({ owner, _id: id }).lean();
    return result ? json(JSON.parse(result.archive)) : json({ message: 'Backup not found.' }, 404);
  }
  const before = params.get('before');
  if (before && !isId(before)) return json({ message: 'Invalid cursor.' }, 400);
  const entries = await RegisterBackup.find({ owner, ...(before && { _id: { $lt: before } }) })
    .select('_id createdAt').sort({ _id: -1 }).limit(11).lean();
  return json({ owner, shopName: user.shopName, email: user.email, entries: entries.slice(0, 10), more: entries.length > 10 });
});

export const POST = withAccount(async (request, user) => {
  if (request.headers.get('x-shop-id') !== String(user._id)) return json({ message: 'Account changed. Reload first.' }, 403);
  const tooLarge = () => json({ message: 'This backup exceeds the 4 MB cloud limit. Download an encrypted file instead.' }, 413);
  if (Number(request.headers.get('content-length')) > limit) return tooLarge();
  const archive = await request.text();
  if (Buffer.byteLength(archive) > limit) return tooLarge();
  let file;
  try { file = JSON.parse(archive); } catch { return json({ message: 'Invalid file.' }, 400); }
  if (!validEnvelope(file)) return json({ message: 'Expected an encrypted register backup.' }, 400);
  const entry = await RegisterBackup.create({ owner: user._id, archive });
  return json({ id: entry._id, createdAt: entry.createdAt }, 201);
});
