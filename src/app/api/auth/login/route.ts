import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { connectAuthDatabase, databaseUnavailable } from '../../../../lib/authDatabase';
import User from '../../../../models/User';     // Adjust path if necessary

export async function POST(request: Request) {

  try {
    const { email, password } = await request.json();
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return NextResponse.json({ message: 'Email and password are required' }, { status: 400 });
    }

    if (!process.env.JWT_SECRET) {
      return NextResponse.json({ message: 'Account access is not configured. Contact your administrator.' }, { status: 503 });
    }
    if (!await connectAuthDatabase()) return databaseUnavailable();

    // Find the user by email, explicitly selecting the password field
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');

    if (!user) {

      return NextResponse.json(
        { message: 'Invalid email or password' }, // Generic message for security
        { status: 401 }
      );
    }

    // Compare the provided password with the hashed password in the database
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {

      return NextResponse.json(
        { message: 'Invalid email or password' }, // Generic message for security
        { status: 401 }
      );
    }

    // If we reach here, credentials are valid
    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userResponseData = {
      _id: user._id,
      shopName: user.shopName,
      ownerName: user.ownerName,
      email: user.email,
      location: user.location,
      category: user.category,
      phoneNumber: user.phoneNumber,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    const response = NextResponse.json(
      { message: 'Login successful', token, user: userResponseData },
      { status: 200 }
    );

    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24, // 1 day in seconds (your JWT is 7d, consider matching this)
      path: '/',
    });

    return response;

  } catch (error) {
    console.error('API Login Error (caught in try-catch block):', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Method Not Allowed' }, { status: 405 });
}