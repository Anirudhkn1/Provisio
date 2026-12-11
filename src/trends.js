import { niceDate } from './store';

// How much weekly sales moved: last 3 weeks against the first 3 weeks of the history.
export function weekChange(p) {
  const h = p.history;
  if (!h || h.length < 6) return null;
  const first = h.slice(0, 3).reduce((a, b) => a + b, 0), last = h.slice(-3).reduce((a, b) => a + b, 0);
  return first > 0 ? Math.round((last / first - 1) * 100) : null;
}

export function movers(items) {
  const scored = items.map((p) => ({ p, pct: weekChange(p) })).filter((x) => x.pct !== null && !x.p.expired);
  return {
    rising: scored.filter((x) => x.pct >= 10).sort((a, b) => b.pct - a.pct).slice(0, 3),
    falling: scored.filter((x) => x.pct <= -10).sort((a, b) => a.pct - b.pct).slice(0, 3),
  };
}

// Plain-text snapshot of the shop that is sent to the advisor (the server never stores it).
export function shopSummary(items, qtyOf) {
  return items.map((p) => {
    const pct = weekChange(p);
    return [
      `- ${p.name} (${p.size})`,
      `in shop: ${p.stock} packs`,
      `sells about ${p.perDay} a day`,
      p.price ? `price Rs ${p.price}` : null,
      p.expiry ? (p.expired ? `EXPIRED ${-p.left} days ago` : `expires ${niceDate(p.expiry)} (in ${p.left} days)${p.expirySource === 'guess' ? ', date is only a guess' : ''}`) : 'no expiry date',
      p.history ? `weekly sales: ${p.history.join(', ')}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}` : null,
      p.why ? `note: ${p.why}` : null,
      `planned order: ${qtyOf(p)} packs`,
    ].filter(Boolean).join('; ');
  }).join('\n');
}
