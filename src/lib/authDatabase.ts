import connectDb from './connectDb';

export async function connectAuthDatabase() {
  try {
    return await connectDb();
  } catch (error) {
    // Driver errors can contain the connection URI. Only log the error code.
    console.error('Account database unavailable', error.code ?? error.name);
    return null;
  }
}

export function databaseUnavailable() {
  return Response.json({
    message: 'The account database is temporarily unavailable. Please try again later.',
  }, { status: 503 });
}
