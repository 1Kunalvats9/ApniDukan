import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

const [address, site] = process.argv.slice(2);
const { MONGODB_URI, JWT_SECRET } = process.env;
if (!address || !site || !MONGODB_URI || !JWT_SECRET) {
  throw new Error('Set MONGODB_URI and JWT_SECRET, then run node scripts/password-link.mjs user@example.com https://your-site');
}
const url = new URL('/forgot-password', site);
if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use the trusted HTTPS production origin.');

try {
  await mongoose.connect(MONGODB_URI);
  const user = await mongoose.connection.collection('users').findOne(
    { email: address.trim().toLowerCase() },
    { projection: { password: 1 } }
  );
  if (!user?.password) throw new Error('Account not found.');
  // The current password hash binds the link to a single password version.
  url.hash = jwt.sign({ purpose: 'password-reset', sub: String(user._id) },
    JWT_SECRET + ':' + user.password, { algorithm: 'HS256', expiresIn: '15m' });
  console.log(url.href);
} finally {
  await mongoose.disconnect();
}
