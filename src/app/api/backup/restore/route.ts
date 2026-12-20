import bcrypt from 'bcryptjs';
import BackupInventory from '../../../../models/BackupInventory';
import { withAccount, json } from '../../../../lib/backup/account';

// Read-only compatibility path. Legacy exports had their own email and password.
export const POST = withAccount(async request => {
  const body = await request.json().catch((): null => null);
  const { email, password, before } = body ?? {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password ||
    (before && (typeof before !== 'string' || !/^[a-f0-9]{24}$/i.test(before)))) {
    return json({ message: 'Enter the original backup credentials.' }, 400);
  }
  const cursor = BackupInventory.find({ email, ...(before && { _id: { $lt: before } }) })
    .sort({ _id: -1 }).limit(10).lean().cursor();
  for await (const backup of cursor) {
    if (await bcrypt.compare(password, backup.password)) {
      const { products, customers, sales, createdAt, _id } = backup;
      return json({ products, customers, sales, createdAt, _id });
    }
  }
  return json({ message: 'No matching legacy backup found. Check the original email and password.' }, 404);
});
