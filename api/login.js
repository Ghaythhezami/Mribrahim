import { json, codeMatches } from './_lib.js';

export async function POST(req) {
  let code = '';
  try {
    code = (await req.json()).code;
  } catch {}
  return codeMatches(code) ? json({ ok: true }) : json({ error: 'Wrong teacher code' }, 401);
}
