// Real "surrounding" signals for the advisor: local weather and the Indian holiday/festival calendar.
// Both sources are free and need no API key. Every function fails soft and returns null.
const cache = new Map();

async function memo(key, ttlMs, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  let value = null;
  try { value = await fn(); } catch { /* source down: fail soft */ }
  if (value) cache.set(key, { at: Date.now(), value });
  return value;
}

const get = (url, as = 'json') =>
  fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return as === 'json' ? r.json() : r.text(); });

export const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const label = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const addDaysISO = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// 7-day forecast for the shop's town (Open-Meteo).
export async function weatherFor(area) {
  const town = String(area || '').split(',')[0].trim();
  if (!town) return null;
  return memo(`wx:${town.toLowerCase()}`, 30 * 60_000, async () => {
    const geo = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(town)}&count=1&countryCode=IN&language=en&format=json`);
    const g = geo.results?.[0];
    if (!g) return null;
    const f = await get(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`);
    const d = f.daily;
    if (!d?.time?.length) return null;
    const lines = d.time.map((t, i) => `${label(t)}: ${Math.round(d.temperature_2m_min[i])}-${Math.round(d.temperature_2m_max[i])} °C, rain ${d.precipitation_sum[i]} mm`);
    const wet = d.precipitation_sum.filter((m) => m >= 2).length;
    const avgMax = Math.round(d.temperature_2m_max.reduce((a, b) => a + b, 0) / d.temperature_2m_max.length);
    return `Forecast for ${g.name}, ${g.admin1 || 'India'} (average high ${avgMax} °C, ${wet} rainy day${wet === 1 ? '' : 's'} out of 7):\n${lines.join('\n')}`;
  });
}

// Festivals and public holidays in the next few weeks (Google's public India holiday calendar).
const ICS = 'https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics';

export async function holidaysFrom(today, days = 45) {
  const events = await memo('ics', 12 * 3600_000, async () => {
    const text = (await get(ICS, 'text')).replace(/\r?\n[ \t]/g, '');
    const out = [];
    for (const block of text.split('BEGIN:VEVENT').slice(1)) {
      const date = /DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/.exec(block);
      const name = /SUMMARY:(.*)/.exec(block);
      if (date && name) out.push({ date: `${date[1]}-${date[2]}-${date[3]}`, name: name[1].replace(/\\,/g, ',').trim() });
    }
    return out.length ? out : null;
  });
  if (!events) return null;
  const end = addDaysISO(today, days);
  const seen = new Set();
  const list = events
    .filter((e) => e.date >= today && e.date <= end && !seen.has(e.date + e.name) && seen.add(e.date + e.name))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 14)
    .map((e) => `${label(e.date)} (in ${Math.round((Date.parse(e.date) - Date.parse(today)) / 86400000)} days): ${e.name}`);
  return list.length ? list.join('\n') : 'No national holidays or major festivals in the next 45 days.';
}
