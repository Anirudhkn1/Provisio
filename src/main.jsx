import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowLeft, Camera, Check, Home, MapPin, Minus, Package, Plus, Printer, Repeat2, Send, Sparkles, Trash2, TriangleAlert, Hourglass } from 'lucide-react';
import ClickSpark from './rb/ClickSpark';
import CountUp from './rb/CountUp';
import Dock from './rb/Dock';
import ShinyText from './rb/ShinyText';
import SpotlightCard from './rb/SpotlightCard';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/nunito-sans/latin-400.css';
import '@fontsource/nunito-sans/latin-700.css';
import './rb/Dock.css';
import './rb/ShinyText.css';
import './rb/SpotlightCard.css';
import './styles.css';
import ScanView from './scan';
import AdvisorView, { PROMPTS, useChat } from './advisor';
import Landing from './landing';
import { expiryText, niceDate, rupees, SOURCE, useShop } from './store';

const T = '#b8a0ff';
const SHOP = 'Ramesh Stores';

const Tile = ({ className = '', children }) => <SpotlightCard className={`tile ${className}`} spotlightColor={T} theme="dark">{children}</SpotlightCard>;
const Thumb = ({ p }) => (p.photo ? <img className="thumb" src={p.photo} alt="" /> : <span className="thumb" aria-hidden="true">{p.name.slice(0, 1)}</span>);
const Expiry = ({ p }) => <span className={`tag x-${p.expiryLevel}`}>{expiryText(p)}{p.expirySource === 'guess' ? ' (guess)' : ''}</span>;

function Qty({ p, shop }) {
  const v = shop.qtyOf(p);
  return (
    <div className="qty" role="group" aria-label={`Order quantity for ${p.name}`}>
      <button onClick={() => shop.change(p.id, v - 6)} disabled={v === 0} aria-label={`Order 6 less ${p.name}`}><Minus size={20} /></button>
      <output>{v}</output>
      <button onClick={() => shop.change(p.id, v + 6)} aria-label={`Order 6 more ${p.name}`}><Plus size={20} /></button>
    </div>
  );
}

const SendButton = ({ shop }) => (
  <ClickSpark sparkColor="#fff04d" sparkRadius={34} sparkCount={10}>
    <button className="send" onClick={shop.send} disabled={!shop.total || shop.sent}>
      {shop.sent ? <><Check /> Order marked as sent</> : <><Send size={20} /> Send order · {rupees(shop.total)}</>}
    </button>
  </ClickSpark>
);

function Slip({ shop }) {
  return (
    <div className="slip">
      <h2>PROVISIO</h2>
      <p>Order slip · {SHOP}<br />{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
      <hr />
      {shop.lines.map((p) => (
        <div className="srow" key={p.id}><span>{p.name} {p.size}<small>{shop.qtyOf(p)} × {rupees(p.price)}</small></span><span>{rupees(shop.qtyOf(p) * p.price)}</span></div>
      ))}
      {!shop.lines.length && <p>Nothing to order.</p>}
      <hr />
      <div className="srow total"><span>TOTAL</span><span>{rupees(shop.total)}</span></div>
      <p className="fine">Estimate only. Not a bill or tax invoice.</p>
    </div>
  );
}

function StaleList({ shop, go }) {
  const [done, setDone] = useState({});
  if (!shop.stale.length) return <p>Everything is selling well and in date.</p>;
  return (
    <ul className="stale">
      <AnimatePresence>
        {shop.stale.map((p) => (
          <motion.li key={p.id} layout exit={{ opacity: 0, scale: 0.9 }} className={`x-${p.expiryLevel}-edge`}>
            <div className="who"><Thumb p={p} /><div className="grow"><b>{p.name}</b> <span className="muted">{p.size}</span><div><Expiry p={p} /></div></div></div>
            <p>
              {p.expired ? <><b>Do not sell.</b> Take {p.stock} packs off the shelf.</>
                : p.unsold > 0 ? <><b>About {p.unsold} of {p.stock} packs</b> may not sell in time ({rupees(p.unsold * p.price)}).</>
                  : p.falling || p.slow ? <>{p.stock} packs, {p.falling ? 'sales are falling' : 'selling slowly'}.</>
                  : <><b>Sell these first.</b> {p.stock} packs close to the date.</>}
              <span className="muted"> {p.why}.</span>
            </p>
            {p.expired
              ? <button className="btn danger" onClick={() => shop.remove(p.id)}><Trash2 size={18} /> I removed it</button>
              : done[p.id]
                ? <button className="btn yes" onClick={() => setDone((d) => ({ ...d, [p.id]: '' }))}><Check size={18} /> {done[p.id]} (undo)</button>
                : (
                  <div className="chips">
                    <button className="btn" onClick={() => setDone((d) => ({ ...d, [p.id]: 'On offer' }))}>Mark for discount</button>
                    <button className="btn" onClick={() => go('swap')}><Repeat2 size={18} /> Sell to a shop</button>
                  </div>
                )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function HomeView({ shop, go, chat }) {
  const runOut = shop.items.filter((p) => !p.expired && p.daysStock !== null && p.daysStock <= 2);
  const orderable = shop.items.filter((p) => p.suggest > 0 || shop.qtyOf(p) > 0 || p.isNew);
  const first = shop.warnings[0];
  return (
    <>
      {first && (
        <button className={`alert ${shop.warnings.some((p) => p.expired) ? 'bad' : ''}`} onClick={() => go('stale')}>
          <TriangleAlert />
          <span><b>{shop.warnings.length} items need action for expiry.</b> First: {first.name}, {expiryText(first).toLowerCase()}.</span>
          <u>See them</u>
        </button>
      )}
      <div className="bento">
        <div className="tile yellow wide">
          <ShinyText text="Provisio suggests" color="#1c1d21" shineColor="#8a8000" />
          <strong className="huge">₹<CountUp to={shop.total} separator="," duration={1} /></strong>
          <span>{shop.lines.length} items to order today</span>
          <SendButton shop={shop} />
        </div>
        <Tile><span className="muted">Run out soon</span><strong className="big lav"><CountUp to={runOut.length} /></strong><span>{runOut.map((p) => p.name).join(', ') || 'Nothing'}</span></Tile>
        <button className="tile cambtn" onClick={() => go('scan')}><Camera size={44} /><strong>Add item with camera</strong><span>AI reads the name and date</span></button>

        <Tile className="wide">
          <h2>Order list</h2>
          {orderable.map((p) => (
            <div className="line" key={p.id}>
              <Thumb p={p} />
              <div className="grow"><b>{p.name}</b> <span className="muted">{p.size}</span>
                <div className="muted">{p.stock} in shop{p.expired ? ' (expired)' : ''} · {p.why}</div></div>
              <Qty p={p} shop={shop} />
            </div>
          ))}
        </Tile>
        <Tile className="wide ledger">
          <div className="ledger-head"><h2>Bahi order slip</h2><button className="btn" onClick={() => window.print()} disabled={!shop.lines.length}><Printer size={18} /> Print</button></div>
          <Slip shop={shop} />
        </Tile>

        <AdvisorTile chat={chat} go={go} />

        <Tile className="full">
          <h2><Hourglass size={20} /> Not selling and going stale</h2>
          <p className="muted">Soonest expiry first. These are left out of the suggested order when demand is low.</p>
          <StaleList shop={shop} go={go} />
        </Tile>
      </div>
    </>
  );
}

function StockView({ shop }) {
  return (
    <section>
      <h1>All stock</h1>
      <ul className="plain">
        {shop.items.map((p) => (
          <li key={p.id} className="card row">
            <Thumb p={p} />
            <div className="grow"><b>{p.name}</b> <span className="muted">{p.size}</span>
              <div className="muted">{p.stock} packs{p.price ? ` · ${rupees(p.price)} each` : ''}{p.expiry ? ` · ${niceDate(p.expiry)}` : ''}</div>
              {p.isNew && <div className="muted">{SOURCE[p.expirySource]}</div>}</div>
            <Expiry p={p} />
            <Qty p={p} shop={shop} />
            {p.isNew && <button className="btn" onClick={() => shop.remove(p.id)} aria-label={`Delete ${p.name}`}><Trash2 size={18} /></button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SwapView() {
  const [offered, setOffered] = useState({});
  const shops = [['Sri Ganesh Stores', '0.6 km', '18 × Cold drink 750 ml'], ['Lakshmi Provision', '1.1 km', '8 × Tomato ketchup 500 g'], ['New Bharat Mart', '1.8 km', '10 × Bath soap 100 g']];
  return (
    <section>
      <h1>Sell to a nearby shop</h1>
      <p className="muted">Made-up shops to show the idea. Never offer expired goods.</p>
      <ul className="plain">
        {shops.map(([name, km, need]) => (
          <li key={name} className="card row">
            <MapPin /><div className="grow"><b>{name}</b><div className="muted">{km} · needs {need}</div></div>
            <button className={`btn ${offered[name] ? 'yes' : ''}`} onClick={() => setOffered((o) => ({ ...o, [name]: !o[name] }))}>{offered[name] ? 'Offered (undo)' : 'Offer'}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const TABS = [['home', 'Home', Home], ['advisor', 'Advisor', Sparkles], ['stock', 'Stock', Package], ['scan', 'Add item', Camera], ['stale', 'Expiry', Hourglass], ['swap', 'Sell extra', Repeat2]];

// Address bar routes: "#/" is the website, "#/app" and "#/app/<tab>" are the app.
const readRoute = () => {
  const [, area, tab] = window.location.hash.split('/');
  return area === 'app' ? { view: 'app', tab: TABS.some(([id]) => id === tab) ? tab : 'home' } : { view: 'site' };
};

function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 520);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 520);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return narrow;
}

function AdvisorTile({ chat, go }) {
  return (
    <Tile className="full">
      <h2><Sparkles size={20} /> Ask the Provisio Advisor</h2>
      <p className="muted">A business expert that reads your stock, sales trend, weather and festivals.</p>
      <div className="chips">
        {PROMPTS.map((p) => <button key={p} className="btn chip" onClick={() => { go('advisor'); chat.send(p); }}>{p}</button>)}
      </div>
    </Tile>
  );
}

function AppShell({ tab, shop, chat }) {
  const narrow = useNarrow();
  const go = (t) => { window.location.hash = `#/app${t === 'home' ? '' : `/${t}`}`; window.scrollTo(0, 0); };
  return (
    <>
      <header className="top">
        <a className="brand" href="#/" aria-label="Back to the Provisio website">
          <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#fff04d" /><path d="M20 50V14h14a12 12 0 0 1 0 24H28v12z M28 22v8h6a4 4 0 0 0 0-8z" fill="#1c1d21" fillRule="evenodd" /></svg>
          <span>Provisio</span>
        </a>
        <span className="top-right"><a className="back muted" href="#/"><ArrowLeft size={14} /> Website</a> <span className="shopname">{SHOP}</span></span>
      </header>
      <main>
        {shop.saveFailed && <p className="notice bad">This browser could not save your new items. They will be lost on refresh.</p>}
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {tab === 'home' && <HomeView shop={shop} go={go} chat={chat} />}
            {tab === 'advisor' && <AdvisorView shop={shop} chat={chat} />}
            {tab === 'stock' && <StockView shop={shop} />}
            {tab === 'scan' && <ScanView shop={shop} onSaved={() => go('stock')} />}
            {tab === 'stale' && <section><h1>Not selling and going stale</h1><p className="muted">Soonest expiry first. Always check the date on the pack.</p><StaleList shop={shop} go={go} /></section>}
            {tab === 'swap' && <SwapView />}
          </motion.div>
        </AnimatePresence>
        <p className="muted foot">Demo with made-up sample stock.</p>
      </main>
      <div className="dockwrap">
        <Dock theme="dark" accentColor={T} baseItemSize={narrow ? 52 : 62} magnification={narrow ? 58 : 72} panelHeight={narrow ? 70 : 76} gap={narrow ? 2 : 6}
          badgeColor="#ff7a66"
          items={TABS.map(([id, label, Icon]) => ({
            label, active: tab === id, onClick: () => go(id), badge: id === 'stale' && shop.warnings.length ? shop.warnings.length : undefined,
            icon: <span className={`dockico ${tab === id ? 'on' : ''}`}><Icon size={22} /><small>{label}</small></span>,
          }))} />
      </div>
      {createPortal(<div className="print-only"><Slip shop={shop} /></div>, document.body)}
    </>
  );
}

function Root() {
  const route = useRoute();
  const shop = useShop();
  const chat = useChat(shop);
  return route.view === 'app' ? <AppShell tab={route.tab} shop={shop} chat={chat} /> : <Landing />;
}

createRoot(document.getElementById('root')).render(<MotionConfig reducedMotion="user"><Root /></MotionConfig>);
