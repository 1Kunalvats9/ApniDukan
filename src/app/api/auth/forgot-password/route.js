import connectDb from '../../../../lib/connectDb';
import User from '../../../../models/User';

export async function POST(request) {
  // Email alone does not prove account ownership. Keep this local to development.
  if (process.env.NODE_ENV !== 'development') {
    return new Response(null, { status: 404 });
  }

  const body = await request.json().catch(() => null);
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

  try {
    const db = await connectDb();
    if (!['localhost', '127.0.0.1', '::1'].includes(db.connection.host)) {
      return Response.json({ message: 'Password reset requires a local development database.' }, { status: 403 });
    }
    const user = await User.findOne({ email });
    if (!user) {
      return Response.json({ message: 'No account found for this email.' }, { status: 404 });
    }

    user.password = newPassword;
    user.updatedAt = new Date();
    await user.save(); // The User pre-save hook hashes the password.
    return Response.json({ success: true });
  } catch {
    return Response.json({ message: 'Could not reset your password. Please try again.' }, { status: 500 });
  }
}
