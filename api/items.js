import { del } from '@vercel/blob';
import { sql, ensure, json, isTeacher, cleanFiles, isGrade, SEMS, CATS } from './_lib.js';

const shape = (r) => ({
  id: r.id,
  grade: r.grade,
  sem: r.sem,
  cat: r.cat,
  title: r.title,
  notes: r.notes,
  files: r.files || [],
  activities: r.activities || [],
  lang: r.lang || 'en',
  docs: r.docs ? { keypoints: r.docs.keypoints || null } : {},
  at: Number(r.created_at),
});

export async function GET(req) {
  try {
    await ensure();
    const teacher = req && isTeacher(req);
    if (!teacher) {
      // Students only reach one lesson, through the join link the teacher shares.
      const id = new URL(req.url).searchParams.get('id') || '';
      if (!id) return json({ error: 'Access code required' }, 401);
      const one = await sql`SELECT * FROM items WHERE id = ${id}`;
      return json({ items: one.map(shape) });
    }
    const rows = await sql`SELECT * FROM items ORDER BY created_at DESC`;
    const grades = (await sql`SELECT g FROM grades ORDER BY g`).map((r) => r.g);
    return json({ grades, items: rows.map((r) => ({ ...shape(r), source_text: r.source_text, docs: r.docs || {} })) });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

// Checks and cleans a lesson/exam sent by the teacher panel.
function readItem(b) {
  const grade = Number(b.grade), sem = Number(b.sem), cat = String(b.cat || '');
  const title = String(b.title || '').trim().slice(0, 120);
  const notes = String(b.notes || '').slice(0, 20000);
  const files = cleanFiles(b.files || []);
  if (!isGrade(grade) || !SEMS.includes(sem) || !CATS.includes(cat)) return { error: 'Choose a grade, semester and section' };
  if (!title) return { error: 'Please add a title' };
  if (!files) return { error: 'One of the files is not allowed' };
  if (!notes.trim() && !files.length) return { error: 'Add notes or at least one file' };
  const activities = Array.isArray(b.activities) ? b.activities.slice(0, 250) : [];
  if (JSON.stringify(activities).length > 900000) return { error: 'Too many activities' };
  const source_text = String(b.source_text || '').slice(0, 100000);
  const lang = b.lang === 'ar' ? 'ar' : 'en';
  const docs = b.docs && typeof b.docs === 'object' ? b.docs : {};
  if (JSON.stringify(docs).length > 400000) return { error: 'Lesson text is too long' };
  return { grade, sem, cat, title, notes, files, activities, source_text, lang, docs };
}

async function body(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export async function POST(req) {
  if (!isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  const b = await body(req);
  if (!b) return json({ error: 'Invalid request' }, 400);
  const v = readItem(b);
  if (v.error) return json({ error: v.error }, 400);
  try {
    await ensure();
    await sql`INSERT INTO grades (g, created_at) VALUES (${v.grade}, ${Date.now()}) ON CONFLICT (g) DO NOTHING`;
    const id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const rows = await sql`INSERT INTO items (id, grade, sem, cat, title, notes, files, activities, source_text, lang, docs, created_at)
      VALUES (${id}, ${v.grade}, ${v.sem}, ${v.cat}, ${v.title}, ${v.notes}, ${JSON.stringify(v.files)}::jsonb,
        ${JSON.stringify(v.activities)}::jsonb, ${v.source_text}, ${v.lang}, ${JSON.stringify(v.docs)}::jsonb, ${Date.now()})
      RETURNING *`;
    return json({ item: shape(rows[0]) }, 201);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

// Edits an item. Files left out of the new list are deleted from Blob storage.
export async function PUT(req) {
  if (!isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[A-Za-z0-9-]{1,60}$/.test(id)) return json({ error: 'Invalid id' }, 400);
  const b = await body(req);
  if (!b) return json({ error: 'Invalid request' }, 400);
  const v = readItem(b);
  if (v.error) return json({ error: v.error }, 400);
  try {
    await ensure();
    const old = await sql`SELECT files FROM items WHERE id = ${id}`;
    if (!old.length) return json({ error: 'Not found' }, 404);
    const rows = await sql`UPDATE items SET grade = ${v.grade}, sem = ${v.sem}, cat = ${v.cat}, title = ${v.title},
      notes = ${v.notes}, files = ${JSON.stringify(v.files)}::jsonb, activities = ${JSON.stringify(v.activities)}::jsonb,
      source_text = ${v.source_text}, lang = ${v.lang}, docs = ${JSON.stringify(v.docs)}::jsonb WHERE id = ${id} RETURNING *`;
    const keep = new Set(v.files.map((f) => f.url));
    const gone = (old[0].files || []).map((f) => f.url).filter((u) => /^https:\/\//.test(u) && !keep.has(u));
    if (gone.length) await del(gone).catch(() => {});
    return json({ item: shape(rows[0]) });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

export async function DELETE(req) {
  if (!isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[A-Za-z0-9-]{1,60}$/.test(id)) return json({ error: 'Invalid id' }, 400);
  try {
    await ensure();
    const rows = await sql`DELETE FROM items WHERE id = ${id} RETURNING files`;
    await sql`DELETE FROM sessions WHERE item_id = ${id}`;
    if (!rows.length) return json({ error: 'Not found' }, 404);
    const urls = (rows[0].files || []).map((f) => f.url).filter((u) => /^https:\/\//.test(u));
    if (urls.length) await del(urls).catch(() => {});
    return json({ ok: true });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
