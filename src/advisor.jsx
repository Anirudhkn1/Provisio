import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CloudSun, ExternalLink, Globe, LoaderCircle, MapPin, CalendarDays, Send, Sparkles, TrendingDown, TrendingUp, Undo2 } from 'lucide-react';
import { movers, shopSummary } from './trends';

const AREA_KEY = 'provisio-area-v1';
const DEFAULT_AREA = 'Bengaluru, Karnataka';
const loadArea = () => { try { return localStorage.getItem(AREA_KEY) || DEFAULT_AREA; } catch { return DEFAULT_AREA; } };

export const PROMPTS = [
  'What should I order this week?',
  'How will weather and festivals change my sales?',
  'Which items should I discount before they expire?',
  'Make a plan for the next 14 days',
];

const WELCOME = {
  role: 'model',
  text: 'Hello! I am your Provisio Advisor. I look at your stock, your sales trend, the weather and the festival calendar for your area, then help you decide what to order and what to clear. Ask me anything about running your shop.',
  welcome: true,
};

// Keeps the conversation above the tabs, so it survives switching screens.
export function useChat(shop) {
  const [area, setAreaState] = useState(loadArea);
  const [msgs, setMsgs] = useState([WELCOME]);
  const [busy, setBusy] = useState(false);
  const live = useRef({ shop, msgs, area, busy });
  live.current = { shop, msgs, area, busy };

  const setArea = (v) => { setAreaState(v); try { localStorage.setItem(AREA_KEY, v); } catch { /* storage full or blocked */ } };

  const send = useCallback(async (raw) => {
    const text = String(raw).trim().slice(0, 500);
    const { shop: s, msgs: history, area: where, busy: working } = live.current;
    if (!text || working) return;
    setMsgs([...history, { role: 'user', text }]);
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [...history, { role: 'user', text }].filter((m) => !m.welcome && !m.error).slice(-10).map((m) => ({ role: m.role, text: m.text })),
          shop: shopSummary(s.items, s.qtyOf),
          products: s.items.map((p) => p.name),
          area: where,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'The advisor is not available right now.');
      setMsgs((m) => [...m, { role: 'model', text: data.reply, actions: (data.actions || []).map((a) => ({ ...a, applied: false })), sources: data.sources, signals: data.signals }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'model', text: e.message === 'Failed to fetch' ? 'Cannot reach the server. Check your internet connection.' : e.message, error: true }]);
    } finally { setBusy(false); }
  }, []);

  // Apply or undo one suggested order change on the shop's order list.
  const toggleAction = (msgIndex, actionIndex) => {
    const { shop: s, msgs: all } = live.current;
    const a = all[msgIndex]?.actions?.[actionIndex];
    const item = a && s.items.find((p) => p.name === a.product);
    if (!item) return;
    s.change(item.id, s.qtyOf(item) + (a.applied ? -a.change : a.change));
    setMsgs((m) => m.map((x, i) => (i !== msgIndex ? x : { ...x, actions: x.actions.map((y, j) => (j === actionIndex ? { ...y, applied: !y.applied } : y)) })));
  };

  return { area, setArea, msgs, busy, send, toggleAction };
}

// Tiny, safe formatter: paragraphs, "- " bullets and **bold**. Everything is rendered as plain React text.
function Rich({ text }) {
  const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((t, i) => (t.startsWith('**') && t.endsWith('**') && t.length > 4 ? <b key={i}>{t.slice(2, -2)}</b> : t));
  const blocks = [];
  for (const line of text.split('\n')) {
    const bullet = /^\s*[-*•]\s+(.*)/.exec(line);
    const last = blocks[blocks.length - 1];
    if (bullet) { if (last?.type === 'ul') last.items.push(bullet[1]); else blocks.push({ type: 'ul', items: [bullet[1]] }); }
    else if (line.trim()) blocks.push({ type: 'p', text: line.trim() });
  }
  return blocks.map((b, i) => (b.type === 'ul'
    ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>
    : <p key={i}>{inline(b.text)}</p>));
}

export function Spark({ data, color = 'currentColor' }) {
  const max = Math.max(...data), min = Math.min(...data), span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 60},${22 - ((v - min) / span) * 20 - 1}`).join(' ');
  return <svg className="spark" viewBox="0 0 60 22" width="60" height="22" aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Movers({ items }) {
  const { rising, falling } = movers(items);
  if (!rising.length && !falling.length) return null;
  const row = ({ p, pct }, up) => (
    <li key={p.id}>
      <span className="grow"><b>{p.name}</b></span>
      <Spark data={p.history} color={up ? '#fff04d' : '#ff7a66'} />
      <span className={`pct ${up ? 'up' : 'down'}`}>{pct > 0 ? '+' : ''}{pct}%</span>
    </li>
  );
  return (
    <div className="movers">
      <div className="card"><h2><TrendingUp size={18} className="lav" /> Selling more</h2><ul>{rising.map((x) => row(x, true))}{!rising.length && <li className="muted">Nothing rising</li>}</ul></div>
      <div className="card"><h2><TrendingDown size={18} className="lav" /> Selling less</h2><ul>{falling.map((x) => row(x, false))}{!falling.length && <li className="muted">Nothing falling</li>}</ul></div>
    </div>
  );
}

const Signals = ({ s }) => (
  <div className="signals" aria-label="What the advisor looked at">
    <span className="tag"><MapPin size={13} /> Your stock and sales</span>
    <span className={`tag ${s.weather ? 'on' : ''}`}><CloudSun size={13} /> Weather {s.weather ? '' : 'unavailable'}</span>
    <span className={`tag ${s.calendar ? 'on' : ''}`}><CalendarDays size={13} /> Festivals {s.calendar ? '' : 'unavailable'}</span>
    <span className={`tag ${s.web ? 'on' : ''}`}><Globe size={13} /> {s.web ? 'Live web search' : 'Web search off'}</span>
  </div>
);

function Message({ m, index, chat, shop }) {
  const mine = m.role === 'user';
  return (
    <motion.li className={`msg ${mine ? 'me' : 'bot'} ${m.error ? 'err' : ''}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
      {!mine && <span className="avatar" aria-hidden="true"><Sparkles size={16} /></span>}
      <div className="bubble">
        <Rich text={m.text} />
        {m.actions?.length > 0 && (
          <div className="actions">
            {m.actions.map((a, j) => {
              const item = shop.items.find((p) => p.name === a.product);
              return (
                <div className="action" key={j}>
                  <div className="grow"><b>{a.product}</b>: {a.change > 0 ? `order ${a.change} more` : `order ${-a.change} less`}{a.reason && <div className="muted">{a.reason}</div>}</div>
                  <button className={`btn ${a.applied ? 'yes' : ''}`} disabled={!item} onClick={() => chat.toggleAction(index, j)}>
                    {a.applied ? <><Check size={16} /> Added <Undo2 size={14} /></> : 'Add to order'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {m.sources?.length > 0 && (
          <div className="sources">{m.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="tag"><ExternalLink size={12} /> {s.title}</a>)}</div>
        )}
        {m.signals && <Signals s={m.signals} />}
      </div>
    </motion.li>
  );
}

export default function AdvisorView({ shop, chat }) {
  const [draft, setDraft] = useState('');
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [chat.msgs.length, chat.busy]);

  const submit = (e) => { e.preventDefault(); chat.send(draft); setDraft(''); };
  return (
    <section className="advisor">
      <div className="adv-head">
        <div>
          <h1><Sparkles className="lav" size={26} /> Provisio Advisor</h1>
          <p className="muted">Your business expert. It reads your stock, your sales trend, the weather and the festival calendar.</p>
        </div>
        <label className="area"><span className="muted"><MapPin size={14} /> Your town</span>
          <input value={chat.area} onChange={(e) => chat.setArea(e.target.value.slice(0, 80))} placeholder="e.g. Mysuru, Karnataka" aria-label="Your town, used for the weather forecast" />
        </label>
      </div>

      <Movers items={shop.items} />

      <ul className="chat" aria-live="polite">
        {chat.msgs.map((m, i) => <Message key={i} m={m} index={i} chat={chat} shop={shop} />)}
        {chat.busy && <li className="msg bot"><span className="avatar" aria-hidden="true"><Sparkles size={16} /></span><div className="bubble typing"><LoaderCircle className="spin" size={18} /> Checking your stock, weather and festivals…</div></li>}
        <li ref={endRef} aria-hidden="true" />
      </ul>

      <div className="chips prompts">
        {PROMPTS.map((p) => <button key={p} className="btn chip" disabled={chat.busy} onClick={() => chat.send(p)}>{p}</button>)}
      </div>
      <form className="composer" onSubmit={submit}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder="Ask about orders, festivals, discounts, pricing…" aria-label="Ask the advisor" />
        <button className="btn yes" disabled={chat.busy || !draft.trim()} aria-label="Send"><Send size={18} /> <span className="hide-sm">Send</span></button>
      </form>
      <p className="muted foot">AI advice from made-up demo data. Check important decisions yourself.</p>
    </section>
  );
}
