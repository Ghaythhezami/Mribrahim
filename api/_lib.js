import * as webpush from 'web-push';
import { neon } from '@neondatabase/serverless';
import { timingSafeEqual } from 'node:crypto';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const sql = url ? neon(url) : null;

// Grades live in the grades table (the teacher can add more); any grade from 1 to 12 is valid.
export const isGrade = (g) => Number.isInteger(g) && g >= 1 && g <= 12;
export const SEMS = [1, 2];
export const CATS = ['exams', 'revisions', 'lessons'];

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const teacherCode = () => String(process.env.TEACHER_CODE || '2010');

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
    await sql`ALTER TABLE items ADD COLUMN IF NOT EXISTS activities JSONB NOT NULL DEFAULT '[]'::jsonb`;
    await sql`ALTER TABLE items ADD COLUMN IF NOT EXISTS source_text TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE items ADD COLUMN IF NOT EXISTS lang TEXT NOT NULL DEFAULT 'en'`;
    await sql`ALTER TABLE items ADD COLUMN IF NOT EXISTS docs JSONB NOT NULL DEFAULT '{}'::jsonb`;
    await sql`CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      name TEXT NOT NULL,
      cls TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL,
      started_at BIGINT NOT NULL,
      last_seen BIGINT NOT NULL,
      seconds INT NOT NULL DEFAULT 0,
      score INT NOT NULL DEFAULT 0,
      answers JSONB NOT NULL DEFAULT '[]'::jsonb,
      finished_at BIGINT,
      practice JSONB NOT NULL DEFAULT '[]'::jsonb,
      practice_at BIGINT
    )`;
    await sql`CREATE INDEX IF NOT EXISTS sessions_item ON sessions (item_id)`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS sessions_student ON sessions (item_id, device, lower(name))`;
    await sql`CREATE TABLE IF NOT EXISTS events (
      id BIGSERIAL PRIMARY KEY,
      kind TEXT NOT NULL,
      item_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      student TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      at BIGINT NOT NULL
    )`;
    await sql`CREATE TABLE IF NOT EXISTS grades (g INT PRIMARY KEY, created_at BIGINT NOT NULL)`;
    await sql`INSERT INTO grades (g, created_at) SELECT x, 0 FROM unnest(ARRAY[4,5,6,8]) AS x WHERE NOT EXISTS (SELECT 1 FROM grades)`;
    await sql`CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY,
      sub JSONB NOT NULL,
      created_at BIGINT NOT NULL
    )`;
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

// Records an event (shown live in the teacher panel) and sends a push notification to the teacher's devices.
const VAPID = { pub: process.env.VAPID_PUBLIC_KEY, priv: process.env.VAPID_PRIVATE_KEY, subject: process.env.VAPID_SUBJECT || 'mailto:teacher@example.com' };
if (VAPID.pub && VAPID.priv) webpush.setVapidDetails(VAPID.subject, VAPID.pub, VAPID.priv);
export const vapidPublicKey = () => VAPID.pub || '';

export async function sendPush(payload) {
  if (!VAPID.pub || !VAPID.priv) return 0;
  const subs = await sql`SELECT endpoint, sub FROM push_subs`;
  let sent = 0;
  await Promise.all(
    subs.map(async (r) => {
      try {
        await webpush.sendNotification(r.sub, JSON.stringify(payload), { TTL: 3600 });
        sent++;
      } catch (e) {
        console.error('push failed', String(r.endpoint).slice(0, 40), e && e.statusCode, e && e.body);
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await sql`DELETE FROM push_subs WHERE endpoint = ${r.endpoint}`;
      }
    })
  );
  return sent;
}

export async function notify(kind, item, student, detail) {
  const title = item?.title || '';
  await sql`INSERT INTO events (kind, item_id, title, student, detail, at) VALUES (${kind}, ${item?.id || ''}, ${title}, ${student}, ${detail}, ${Date.now()})`;
  await sql`DELETE FROM events WHERE id < (SELECT COALESCE(MAX(id), 0) - 500 FROM events)`;
  const head = kind === 'join' ? `${student} joined` : kind === 'finish' ? `${student} finished` : student;
  await sendPush({ title: `${head} · ${title}`, body: detail, tag: `${kind}-${item?.id}-${student}`, url: `/#students-${item?.id || ''}` }).catch(() => 0);
}

export const str = (v, n) => String(v ?? '').slice(0, n);
