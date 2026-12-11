// Basic protection so a public deployment cannot be used to drain the Gemini key:
// POST only, JSON only, same-origin browsers only, and a small per-visitor rate limit.
// The rate limit lives in memory, so on serverless it is best-effort (per warm instance).
const hits = new Map();

export function guard(req, res, { name, limit, windowMs = 60_000 }) {
  const fail = (status, error) => { res.status(status).json({ error }); return false; };

  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return fail(405, 'Use POST.'); }
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return fail(415, 'Send JSON.');

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  let originHost = '';
  try { originHost = new URL(req.headers.origin).host; } catch { /* no or bad Origin header */ }
  if (!host || originHost !== host) return fail(403, 'Not allowed.');

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const id = `${name}:${ip}`, now = Date.now();
  const recent = (hits.get(id) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) return fail(429, 'Too many requests. Wait a minute and try again.');
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);

  if (!req.body || typeof req.body !== 'object') return fail(400, 'Bad request.');
  return true;
}
