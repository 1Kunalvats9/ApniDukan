// Manual bills and attachments remain available. No OCR service is contacted.
export function POST() {
  return Response.json({ message: 'Automatic invoice processing is disabled.' }, { status: 410 });
}
