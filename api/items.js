import { del } from '@vercel/blob';
import { sql, ensure, json, isTeacher, cleanFiles, GRADES, SEMS, CATS } from './_lib.js';

const shape = (r) => ({
  id: r.id,
  grade: r.grade,
  sem: r.sem,
  cat: r.cat,
  title: r.title,
  notes: r.notes,
  files: r.files || [],
  at: Number(r.created_at),
});

export async function GET() {
  try {
    await ensure();
    const rows = await sql`SELECT * FROM items ORDER BY created_at DESC`;
    return json({ items: rows.map(shape) });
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
  if (!GRADES.includes(grade) || !SEMS.includes(sem) || !CATS.includes(cat)) return { error: 'Choose a grade, semester and section' };
  if (!title) return { error: 'Please add a title' };
  if (!files) return { error: 'One of the files is not allowed' };
  if (!notes.trim() && !files.length) return { error: 'Add notes or at least one file' };
  return { grade, sem, cat, title, notes, files };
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
    const id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const rows = await sql`INSERT INTO items (id, grade, sem, cat, title, notes, files, created_at)
      VALUES (${id}, ${v.grade}, ${v.sem}, ${v.cat}, ${v.title}, ${v.notes}, ${JSON.stringify(v.files)}::jsonb, ${Date.now()})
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
      notes = ${v.notes}, files = ${JSON.stringify(v.files)}::jsonb WHERE id = ${id} RETURNING *`;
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
    if (!rows.length) return json({ error: 'Not found' }, 404);
    const urls = (rows[0].files || []).map((f) => f.url).filter((u) => /^https:\/\//.test(u));
    if (urls.length) await del(urls).catch(() => {});
    return json({ ok: true });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
