import { sql, ensure, json, notify, str } from './_lib.js';

// Student side of a lesson: join with a name, send each answer, keep time, finish.
const sid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ok = (v, re) => typeof v === 'string' && re.test(v);
const view = (r) => ({
  id: r.id, name: r.name, cls: r.cls, seconds: r.seconds, score: r.score, answers: r.answers || [],
  practice: r.practice || [], practice_at: r.practice_at ? Number(r.practice_at) : null, finished_at: r.finished_at ? Number(r.finished_at) : null,
});

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  try {
    await ensure();
    const now = Date.now();
    if (b.action === 'gamejoin') {
      // Grade 8 interactive revision opened from its shared link
      const name = str(b.name, 60).trim(), cls = str(b.cls, 20).trim();
      if (!name) return json({ error: 'Invalid join' }, 400);
      await notify('join', { id: 'g8game', title: 'Grade 8 interactive revision' }, name + (cls ? ` (${cls})` : ''), 'started the interactive revision');
      return json({ ok: true });
    }
    if (b.action === 'join') {
      const name = str(b.name, 60).trim(), cls = str(b.cls, 20).trim(), device = str(b.device, 64), part = str(b.part, 30).replace(/[^A-Za-z ]/g, '');
      if (!name || !ok(b.item, /^[A-Za-z0-9-]{1,60}$/) || !ok(device, /^[A-Za-z0-9-]{8,64}$/)) return json({ error: 'Invalid join' }, 400);
      const items = await sql`SELECT id, title FROM items WHERE id = ${b.item}`;
      if (!items.length) return json({ error: 'Lesson not found' }, 404);
      const old = await sql`SELECT * FROM sessions WHERE item_id = ${b.item} AND device = ${device} AND lower(name) = lower(${name})`;
      if (old.length) {
        const away = now - Number(old[0].last_seen) > 10 * 60 * 1000;
        const rows = await sql`UPDATE sessions SET last_seen = ${now}, cls = ${cls || old[0].cls} WHERE id = ${old[0].id} RETURNING *`;
        if (away || part) await notify('join', items[0], name + (cls ? ` (${cls})` : ''), part ? `opened ${part}` : 'came back to the lesson');
        return json({ session: view(rows[0]) });
      }
      const rows = await sql`INSERT INTO sessions (id, item_id, name, cls, device, started_at, last_seen)
        VALUES (${sid()}, ${b.item}, ${name}, ${cls}, ${device}, ${now}, ${now}) RETURNING *`;
      await notify('join', items[0], name + (cls ? ` (${cls})` : ''), part ? `joined · ${part}` : 'joined the lesson');
      return json({ session: view(rows[0]) }, 201);
    }
    if (!ok(b.sid, /^s[a-z0-9]{6,40}$/)) return json({ error: 'Invalid session' }, 400);
    if (b.action === 'answer') {
      const a = {
        aid: str(b.aid, 20), q: str(b.q, 300), kind: str(b.kind, 10), topic: str(b.topic, 30), given: str(b.given, 200),
        correct: str(b.correct, 200), ok: !!b.ok, pts: Math.max(0, Math.min(10, Number(b.pts) || 0)), practice: !!b.practice, at: now,
      };
      const rows = await sql`UPDATE sessions SET answers = answers || ${JSON.stringify([a])}::jsonb, score = score + ${a.pts}, last_seen = ${now}
        WHERE id = ${b.sid} AND jsonb_array_length(answers) < 400 RETURNING id, score`;
      if (!rows.length) return json({ error: 'Session not found' }, 404);
      return json({ score: rows[0].score });
    }
    if (b.action === 'beat') {
      const add = Math.max(0, Math.min(60, Math.round(Number(b.add) || 0)));
      await sql`UPDATE sessions SET seconds = seconds + ${add}, last_seen = ${now} WHERE id = ${b.sid}`;
      return json({ ok: true });
    }
    if (b.action === 'finish') {
      const rows = b.practice
        ? await sql`UPDATE sessions SET finished_at = ${now}, last_seen = ${now}, practice = '[]'::jsonb WHERE id = ${b.sid} RETURNING *`
        : await sql`UPDATE sessions SET finished_at = ${now}, last_seen = ${now} WHERE id = ${b.sid} RETURNING *`;
      if (!rows.length) return json({ error: 'Session not found' }, 404);
      const s = rows[0];
      const items = await sql`SELECT id, title FROM items WHERE id = ${s.item_id}`;
      const ans = (s.answers || []).filter((a) => !!a.practice === !!b.practice);
      const wrong = ans.filter((a) => !a.ok).length;
      await notify('finish', items[0], s.name + (s.cls ? ` (${s.cls})` : ''),
        `${b.practice ? 'Extra practice' : 'Activities'}: ${s.score} pts, ${ans.length - wrong}/${ans.length} correct, ${Math.round(s.seconds / 60)} min`);
      return json({ session: view(s) });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
