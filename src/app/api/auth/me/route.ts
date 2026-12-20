// app/api/auth/me/route.js
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import connectDb from '../../../../lib/connectDb';
import User from '../../../../models/User';

const JWT_SECRET = process.env.JWT_SECRET;

export async function GET(request: Request) {

  await connectDb();

  try {
    const authHeader = request.headers.get('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {

      return NextResponse.json({ message: 'No token provided' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

    } catch (error) {
      console.error('[API /auth/me] JWT verification failed:', error.message);
      return NextResponse.json({ message: 'Invalid or expired token' }, { status: 401 });
    }

    // --- FIX 1: Change decoded.userId to decoded.id ---
    // The JWT token payload has 'id', not 'userId'
    if (typeof decoded === 'string' || !decoded.id) {
        console.error('[API /auth/me] Decoded token payload missing "id" property.');
        return NextResponse.json({ message: 'Invalid token payload' }, { status: 400});
    }

    const user = await User.findById(decoded.id).select('-password');

    if (!user) {

      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    const userObject = user.toObject();

    // --- FIX 2: Wrap userObject in a 'user' property for consistency ---
    return NextResponse.json({ user: userObject }, { status: 200 });

  } catch (error) {
    console.error('Error in /api/auth/me (caught in try-catch):', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}