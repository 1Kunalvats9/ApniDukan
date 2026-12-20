// Old clients must refresh before sending another partial, unauthenticated backup.
export function POST() {
  return Response.json({ message: 'Reload the app to create an encrypted backup.' }, { status: 410 });
}
