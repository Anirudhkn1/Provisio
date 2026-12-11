import { useEffect, useState } from 'react';

// Dates
const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (n, from = new Date()) => { const d = midnight(from); d.setDate(d.getDate() + n); return iso(d); };
export const daysTo = (s) => Math.round((parse(s) - midnight()) / 86400000);
export const niceDate = (s) => parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

// Made-up sample stock. Expiry is counted from today so the demo always shows warnings.
const sample = [
  ['atta', 'Wheat atta', '5 kg', 6, 4, 245, 90, 'Sales rose 3 weeks in a row', [18, 20, 19, 22, 24, 27, 28, 30]],
  ['dal', 'Toor dal', '1 kg', 5, 3, 162, 150, 'Month start: families buy monthly stock', [15, 14, 22, 16, 15, 14, 21, 23]],
  ['oil', 'Sunflower oil', '1 L', 9, 5, 138, 200, 'Festival next week', [24, 26, 25, 27, 26, 30, 33, 36]],
  ['milk', 'Milk', '500 ml', 14, 22, 27, 1, 'Steady daily sale', [150, 155, 149, 158, 152, 156, 154, 155]],
  ['sugar', 'Sugar', '1 kg', 18, 4, 46, 300, 'Festival sweets expected', [22, 21, 24, 23, 22, 26, 29, 31]],
  ['biscuit', 'Glucose biscuits', 'packet', 40, 12, 10, 45, 'School reopened', [60, 62, 58, 61, 70, 82, 85, 84]],
  ['soap', 'Bath soap', '100 g', 34, 3, 32, 400, 'No change', [20, 22, 19, 21, 20, 22, 21, 20]],
  ['cola', 'Cold drink', '750 ml', 48, 1, 40, 25, 'Cooler weather: selling slowly', [38, 34, 30, 24, 18, 12, 9, 7]],
  ['bread', 'Bread', '400 g', 8, 2, 40, 2, 'Fewer morning buyers', [26, 24, 22, 20, 18, 16, 15, 14]],
  ['ketchup', 'Tomato ketchup', '500 g', 14, 0.3, 95, 20, 'Hardly selling', [6, 5, 4, 3, 3, 2, 2, 2]],
  ['namkeen', 'Namkeen mix', '200 g', 7, 0.5, 55, -2, 'Customers moved to another brand', [12, 10, 8, 6, 5, 4, 4, 3]],
].map(([id, name, size, stock, perDay, price, shelf, why, history]) => ({ id, name, size, stock, perDay, price, expiry: addDays(shelf), expirySource: 'pack', why, history }));

// Adds the numbers every screen needs.
export function enrich(p) {
  const left = p.expiry ? daysTo(p.expiry) : null;
  const expired = left !== null && left < 0;
  const usable = expired ? 0 : p.stock;
  const daysStock = p.perDay > 0 ? Math.floor(usable / p.perDay) : null;
  const unsold = left === null ? 0 : expired ? p.stock : p.perDay > 0 ? Math.max(0, p.stock - Math.floor(p.perDay * left)) : 0;
  const h = p.history;
  const falling = !!h && h.slice(-3).reduce((a, b) => a + b) < 0.75 * h.slice(0, 3).reduce((a, b) => a + b);
  const slow = daysStock !== null && daysStock > 20;
  const cover = p.id === 'milk' ? 2 : 10; // milk is delivered daily and spoils
  const suggest = p.perDay > 0 && !falling && !slow ? Math.max(0, Math.ceil((p.perDay * cover - usable) / 6) * 6) : 0;
  const expiryLevel = left === null ? 'none' : expired ? 'expired' : left <= 7 ? 'week' : left <= 30 ? 'month' : 'fine';
  return { ...p, left, expired, daysStock, unsold, falling, slow, suggest, expiryLevel };
}

export function expiryText(p) {
  if (p.left === null) return 'No date';
  if (p.expired) return p.left === -1 ? 'Expired yesterday' : `Expired ${-p.left} days ago`;
  if (p.left === 0) return 'Expires today';
  if (p.left === 1) return 'Expires tomorrow';
  return `Expires in ${p.left} days`;
}

// Works out the expiry date from what the AI read. Printed dates win over guesses.
export function expiryFromScan(r) {
  let worked = '';
  if (r.mfg_date && r.best_before_months) {
    const d = parse(r.mfg_date), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + r.best_before_months);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    worked = iso(d);
  }
  // A date equal to our own sum was calculated, not printed, so label it honestly.
  if (r.expiry_date && r.expiry_date !== worked) return { expiry: r.expiry_date, expirySource: 'pack' };
  if (worked) return { expiry: worked, expirySource: 'worked' };
  if (r.typical_shelf_life_days) return { expiry: addDays(r.typical_shelf_life_days, r.mfg_date ? parse(r.mfg_date) : new Date()), expirySource: 'guess' };
  return { expiry: '', expirySource: 'none' };
}
export const SOURCE = {
  pack: 'Date read from the pack',
  worked: 'Worked out from the made-on date on the pack',
  guess: 'AI guess, not printed. Check the pack.',
  you: 'Date typed by you',
  none: 'No date yet',
};

const KEY = 'provisio-added-v1';
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };

export function useShop() {
  const [added, setAdded] = useState(load);
  const [removed, setRemoved] = useState([]);
  const [qty, setQty] = useState({});
  const [sent, setSent] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(added)); setSaveFailed(false); } catch { setSaveFailed(true); }
  }, [added]);

  const items = [...added, ...sample].filter((p) => !removed.includes(p.id)).map(enrich);
  const qtyOf = (p) => qty[p.id] ?? p.suggest;
  const change = (id, v) => { setSent(false); setQty((q) => ({ ...q, [id]: Math.max(0, v) })); };
  const lines = items.filter((p) => qtyOf(p) > 0);
  const total = lines.reduce((s, p) => s + qtyOf(p) * p.price, 0);
  const warnings = items.filter((p) => p.expiryLevel === 'expired' || p.expiryLevel === 'week' || (p.expiryLevel === 'month' && p.unsold > 0)).sort((a, b) => a.left - b.left);
  const stale = items.filter((p) => p.falling || p.slow || p.unsold > 0 || p.expired || p.expiryLevel === 'week').sort((a, b) => (a.left ?? 9999) - (b.left ?? 9999));

  return {
    items, qtyOf, change, lines, total, sent, send: () => setSent(true), warnings, stale, saveFailed,
    add: (p) => { setSent(false); setAdded((a) => [{ ...p, id: `new-${Date.now()}`, isNew: true }, ...a]); },
    remove: (id) => { setAdded((a) => a.filter((p) => p.id !== id)); setRemoved((r) => [...r, id]); },
  };
}
