import { upload } from '@vercel/blob/client';

// Used by the teacher panel: window.blobUpload(file, teacherCode, onProgress)
window.blobUpload = (file, code, onUploadProgress) => {
  const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80) || 'file';
  return upload('materials/' + safe, file, {
    access: 'public',
    handleUploadUrl: '/api/upload',
    headers: { 'x-teacher-code': code },
    contentType: file.type,
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress,
  });
};
