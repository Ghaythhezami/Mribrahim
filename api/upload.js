import { handleUpload } from '@vercel/blob/client';
import { json, isTeacher } from './_lib.js';

// Issues short-lived upload tokens so the teacher's browser can send photos and PDFs
// straight to Vercel Blob (no 4.5 MB function body limit).
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }
  if (body?.type === 'blob.generate-client-token' && !isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/*', 'application/pdf'],
        maximumSizeInBytes: 50 * 1024 * 1024,
        addRandomSuffix: true,
      }),
      onUploadCompleted: async () => {},
    });
    return json(result);
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
