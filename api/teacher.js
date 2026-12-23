import { createRealtime, rawSql } from '@neon/realtime/server';
import { sql, ensure, json, isTeacher, sendPush, vapidPublicKey, str, isGrade } from './_lib.js';

// Teacher tools: who joined each lesson, practice from mistakes, notifications and the live event feed.
const RT_URL = process.env.NEON_REALTIME_URL, RT_SECRET = process.env.NEON_REALTIME_SECRET;
const dbName = () => {
  try { return new URL(process.env.DATABASE_URL || '').pathname.slice(1) || 'neondb'; } catch { return 'neondb'; }
};
const realtime = RT_URL && RT_SECRET ? createRealtime({ secret: RT_SECRET, db: dbName() }) : null;
const feedQuery = () => rawSql('SELECT id, kind, item_id, title, student, detail, at FROM events ORDER BY id DESC LIMIT 25');

export async function GET(req) {
  const u = new URL(req.url), action = u.searchParams.get('action');
  if (action === 'vapid') return json({ key: vapidPublicKey() });
  if (!isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  try {
    await ensure();
    if (action === 'sessions') {
      const item = u.searchParams.get('item') || '';
      const rows = item
        ? await sql`SELECT * FROM sessions WHERE item_id = ${item} ORDER BY last_seen DESC`
        : await sql`SELECT id, item_id, name, cls, seconds, score, last_seen, finished_at, jsonb_array_length(answers) AS n FROM sessions ORDER BY last_seen DESC LIMIT 300`;
      return json({ sessions: rows.map((r) => ({ ...r, started_at: Number(r.started_at || 0), last_seen: Number(r.last_seen), finished_at: r.finished_at ? Number(r.finished_at) : null, practice_at: r.practice_at ? Number(r.practice_at) : null })) });
    }
    if (action === 'events') {
      const after = Number(u.searchParams.get('after') || 0);
      const rows = await sql`SELECT id, kind, item_id, title, student, detail, at FROM events WHERE id > ${after} ORDER BY id DESC LIMIT 25`;
      return json({ events: rows.map((r) => ({ ...r, id: Number(r.id), at: Number(r.at) })), live: !!realtime });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

export async function POST(req) {
  if (!isTeacher(req)) return json({ error: 'Wrong teacher code' }, 401);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  try {
    await ensure();
    if (b.action === 'practice') {
      const acts = Array.isArray(b.activities) ? b.activities.slice(0, 20) : [];
      if (JSON.stringify(acts).length > 100000) return json({ error: 'Too large' }, 400);
      const rows = await sql`UPDATE sessions SET practice = ${JSON.stringify(acts)}::jsonb, practice_at = ${Date.now()} WHERE id = ${str(b.sid, 60)} RETURNING id`;
      return rows.length ? json({ ok: true }) : json({ error: 'Session not found' }, 404);
    }
    if (b.action === 'subscribe') {
      const s = b.sub;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys) return json({ error: 'Invalid subscription' }, 400);
      await sql`INSERT INTO push_subs (endpoint, sub, created_at) VALUES (${s.endpoint}, ${JSON.stringify(s)}::jsonb, ${Date.now()})
        ON CONFLICT (endpoint) DO UPDATE SET sub = EXCLUDED.sub`;
      return json({ ok: true });
    }
    if (b.action === 'unsubscribe') {
      await sql`DELETE FROM push_subs WHERE endpoint = ${str(b.endpoint, 1000)}`;
      return json({ ok: true });
    }
    if (b.action === 'addGrade' || b.action === 'removeGrade') {
      const g = Number(b.g);
      if (!isGrade(g)) return json({ error: 'Grade must be a number from 1 to 12' }, 400);
      if (b.action === 'addGrade') await sql`INSERT INTO grades (g, created_at) VALUES (${g}, ${Date.now()}) ON CONFLICT (g) DO NOTHING`;
      else {
        const used = await sql`SELECT count(*)::int AS n FROM items WHERE grade = ${g}`;
        if (used[0].n > 0) return json({ error: 'This grade still has material', used: used[0].n }, 409);
        await sql`DELETE FROM grades WHERE g = ${g}`;
      }
      const grades = (await sql`SELECT g FROM grades ORDER BY g`).map((r) => r.g);
      return json({ grades });
    }
    if (b.action === 'testpush') {
      const n = await sendPush({ title: 'Mr Ibrahim Ali', body: b.body ? str(b.body, 120) : 'Notifications are working ✔', tag: 'test', url: '/#teacher' });
      return json({ sent: n });
    }
    if (b.action === 'live') {
      if (!realtime) return json({ error: 'Realtime is not enabled' }, 503);
      const sealed = await realtime.seal({ query: feedQuery() });
      return json({ url: RT_URL, sealed });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
