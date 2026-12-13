// Fixed-window rate limiting stored in D1, so limits hold across all Worker instances.
import { HttpError } from '../http.js';

export async function rateLimit(db, key, limit, windowSec, message) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSec);
  const row = await db.prepare(`INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
      window_start = excluded.window_start
    RETURNING count`).bind(key, windowStart).first();
  if (row.count > limit) throw new HttpError(429, message);
}

export const cleanupRateLimits = (db) =>
  db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(Math.floor(Date.now() / 1000) - 3600).run();
