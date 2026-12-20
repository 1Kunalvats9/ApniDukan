import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/apni-dukaan'

type ConnectionCache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const shared = globalThis as typeof globalThis & { mongoose?: ConnectionCache };
let cached = shared.mongoose;

if (!cached) {
  cached = shared.mongoose = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      return mongoose;
    });
  }

  try {
    cached.conn = await cached.promise;

  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectDB;