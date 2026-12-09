// Goes inside the existing marksix-traffic Worker so the database stays private.
export async function legacyTrafficSummary(db, period, now = Date.now()) {
  if (!['today', 'day', 'week'].includes(period)) throw new RangeError('Invalid traffic period');
  const day = 86400000;
  const offset = 8 * 3600000;
  const start = period === 'today'
    ? Math.floor((now + offset) / day) * day - offset
    : now - (period === 'week' ? 7 : 1) * day;
  const [traffic, duration] = await db.batch([
    db.prepare('SELECT COUNT(*) AS views, COUNT(DISTINCT ip_hash) AS ips FROM events WHERE at BETWEEN ? AND ?').bind(start, now),
    db.prepare('SELECT AVG(active_ms) AS average, COUNT(*) AS samples FROM visit_details WHERE entered_at BETWEEN ? AND ?').bind(start, now)
  ]);
  return {
    period,
    start,
    end: now,
    pageviews: traffic.results[0].views,
    uniqueIps: traffic.results[0].ips,
    averageActiveMs: duration.results[0].average,
    durationSamples: duration.results[0].samples
  };
}
