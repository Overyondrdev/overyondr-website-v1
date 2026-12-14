// The Yondr home's tour progress (handbook 13 "Tours"): which version of the home tour each person has seen, by login,
// in the small D1 `yondr-home` (binding HOME_DB). Only the email key, the tour id, a version number and two times.
//   GET  /api/tour?tour=home -> { tour, seen_version, completed_at }   (null when never seen)
//   POST /api/tour { tour, seen_version, done }                      (needs X-Yondr-Home: 1 and our own Origin)
// The schema is applied once per isolate (CREATE TABLE IF NOT EXISTS: additive only). Without the binding the API
// answers 503 and the page falls back to localStorage (yondr-tour.js).
export const TOUR_PATH = '/api/tour';
const TOUR_ID = /^[a-z][a-z0-9-]{0,39}$/;
export const TOUR_SCHEMA = `CREATE TABLE IF NOT EXISTS tour_progress (
  email TEXT NOT NULL, tour_id TEXT NOT NULL, seen_version INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (email, tour_id))`;

const ready = new WeakMap(); // per database binding: the schema is applied once per isolate
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function tourRoute(request, env, email) {
  const db = env.HOME_DB;
  if (!db) return json({ error: 'Tour progress is not set up here.' }, 503);
  if (!ready.has(db)) ready.set(db, db.prepare(TOUR_SCHEMA).run().catch((e) => { ready.delete(db); throw e; }));
  await ready.get(db);
  const who = String(email || '').trim().toLowerCase();
  const url = new URL(request.url);
  if (request.method === 'GET') {
    const tour = url.searchParams.get('tour') || '';
    if (!TOUR_ID.test(tour)) return json({ error: 'Unknown tour.' }, 400);
    const row = await db.prepare('SELECT seen_version, completed_at FROM tour_progress WHERE email = ? AND tour_id = ?').bind(who, tour).first();
    return json({ tour, seen_version: row ? row.seen_version : null, completed_at: row ? row.completed_at : null });
  }
  if (request.method === 'POST') {
    if (request.headers.get('X-Yondr-Home') !== '1' || request.headers.get('Origin') !== url.origin) return json({ error: 'Refused (CSRF).' }, 403);
    let b;
    try { b = await request.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
    const tour = String((b && b.tour) || '');
    const v = b && b.seen_version;
    if (!TOUR_ID.test(tour) || !Number.isInteger(v) || v < 0 || v > 10000) return json({ error: 'Send { tour, seen_version }.' }, 400);
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO tour_progress (email, tour_id, seen_version, completed_at, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (email, tour_id) DO UPDATE SET seen_version = MAX(seen_version, excluded.seen_version),
      completed_at = COALESCE(excluded.completed_at, completed_at), updated_at = excluded.updated_at`)
      .bind(who, tour, v, b.done ? now : null, now).run();
    return json({ ok: true });
  }
  return json({ error: 'Method not allowed.' }, 405);
}
