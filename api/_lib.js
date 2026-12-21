import { neon } from '@neondatabase/serverless';
import { timingSafeEqual } from 'node:crypto';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const sql = url ? neon(url) : null;

export const GRADES = [4, 5, 6, 8];
export const SEMS = [1, 2];
export const CATS = ['exams', 'revisions', 'lessons'];

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const teacherCode = () => String(process.env.TEACHER_CODE || '2026');

export function codeMatches(code) {
  const a = Buffer.from(String(code || ''));
  const b = Buffer.from(teacherCode());
  return a.length === b.length && timingSafeEqual(a, b);
}

export const isTeacher = (req) => codeMatches(req.headers.get('x-teacher-code'));

// Creates the table on first use and adds the Grade 8 revision sheet once.
let ready = null;
export function ensure() {
  if (!sql) throw new Error('DATABASE_URL is not set. Connect a Neon database to this Vercel project.');
  ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      grade INT NOT NULL,
      sem INT NOT NULL,
      cat TEXT NOT NULL,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      files JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at BIGINT NOT NULL
    )`;
    await sql`CREATE INDEX IF NOT EXISTS items_place ON items (grade, sem, cat)`;
    const files = JSON.stringify([
      { url: '/files/Grade8-Final-Revision-S1.pdf', name: 'Grade 8 Final Revision S1.pdf', type: 'application/pdf' },
    ]);
    await sql`INSERT INTO items (id, grade, sem, cat, title, notes, files, created_at)
      VALUES ('g8s1revsheet', 8, 1, 'revisions', 'Final revision sheet',
        'Grade 8 · Semester 1 final revision: 115 questions (multiple choice, matching, true or false and short answers). Download the sheet, or practise it online in the interactive revision platform.',
        ${files}::jsonb, ${Date.now()})
      ON CONFLICT (id) DO NOTHING`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;
export function cleanFiles(files) {
  if (!Array.isArray(files) || files.length > 30) return null;
  const out = [];
  for (const f of files) {
    if (!f || typeof f !== 'object') return null;
    const u = String(f.url || '');
    let ok = u.startsWith('/files/');
    if (!ok) {
      try {
        const p = new URL(u);
        ok = p.protocol === 'https:' && BLOB_HOST.test(p.hostname);
      } catch {
        ok = false;
      }
    }
    const type = String(f.type || '');
    if (!ok || !(type.startsWith('image/') || type === 'application/pdf')) return null;
    out.push({ url: u, name: String(f.name || 'File').slice(0, 200), type });
  }
  return out;
}
