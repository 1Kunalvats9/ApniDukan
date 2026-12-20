import jwt from 'jsonwebtoken';
import { connectAuthDatabase, databaseUnavailable } from '../authDatabase';
import User from '../../models/User';

export const json = (body: unknown, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store' },
});

export function withAccount(handler: (request: Request, user: {
  _id: import('mongoose').Types.ObjectId; shopName: string; email: string
}) => Promise<Response>) {
  return async (request: Request) => {
    const denied = () => json({ message: 'Sign in again to access cloud backups.' }, 401);
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    let id;
    try {
      const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      if (typeof claims === 'string' || !claims.exp || typeof claims.id !== 'string' || !/^[a-f0-9]{24}$/i.test(claims.id)) return denied();
      id = claims.id;
    } catch { return denied(); }

    try {
      if (!await connectAuthDatabase()) return databaseUnavailable();
      const user = await User.findById(id).select('shopName email').lean();
      if (!user) return denied();
      return await handler(request, user);
    } catch (err) {
      console.error('Backup service error', err.name);
      return json({ message: 'The backup service is unavailable. Your register is unchanged.' }, 503);
    }
  };
}
