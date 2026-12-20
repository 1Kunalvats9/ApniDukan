import jwt from 'jsonwebtoken';
import { connectAuthDatabase, databaseUnavailable } from '../../../../lib/authDatabase';
import User from '../../../../models/User';

export async function POST(request: Request) {
  const body = await request.json().catch((): null => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const { newPassword, confirmPassword } = body ?? {};

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ message: 'Enter a valid email address.' }, { status: 400 });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return Response.json({ message: 'Use at least 6 characters.' }, { status: 400 });
  }
  if (newPassword !== confirmPassword) {
    return Response.json({ message: 'Passwords do not match.' }, { status: 400 });
  }

  const denied = () => Response.json({
    message: 'Use a signed-in browser for this account or ask your administrator for a fresh reset link.',
  }, { status: 403 });

  try {
    const db = await connectAuthDatabase();
    if (!db) return databaseUnavailable();
    const localDev = process.env.NODE_ENV === 'development' &&
      ['localhost', '127.0.0.1', '::1'].includes(db.connection.host);
    const secret = process.env.JWT_SECRET;
    const filter: { email:string; _id?:string } = { email };
    if (!localDev) {
      if (!secret) return denied();
      if (!body.recoveryToken) {
        const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
        try {
          const session = jwt.verify(token, secret, { algorithms: ['HS256'] });
          if (typeof session === 'string' || typeof session.id !== 'string' || !session.exp) return denied();
          filter._id = session.id;
        } catch {
          return denied();
        }
      }
    }

    const user = await User.findOne(filter);
    if (!user) return denied();
    if (!localDev && body.recoveryToken) {
      try {
        const claims = jwt.verify(body.recoveryToken, secret + ':' + user.password, {
          algorithms: ['HS256'], subject: String(user._id), maxAge: '15m',
        });
        if (typeof claims === 'string' || claims.purpose !== 'password-reset') return denied();
      } catch {
        return denied();
      }
    }

    // Reject concurrent submissions if the password changed after the read.
    user.$where = { password: user.password };
    user.password = newPassword;
    user.updatedAt = new Date();
    await user.save(); // The User pre-save hook hashes the password.
    return Response.json({ success: true });
  } catch (error) {
    if (error.name === 'DocumentNotFoundError') return denied();
    return Response.json({ message: 'Could not reset your password. Please try again.' }, { status: 500 });
  }
}
