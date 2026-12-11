import { motion } from 'framer-motion';
import { ArrowRight, Camera, CloudSun, Hourglass, Package, Repeat2, Sparkles, TrendingUp } from 'lucide-react';
import ShinyText from './rb/ShinyText';
import SpotlightCard from './rb/SpotlightCard';
import { Spark } from './advisor';

const T = '#b8a0ff';
const fade = (i = 0) => ({ initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.45, delay: i * 0.06 } });
const Logo = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#fff04d" /><path d="M20 50V14h14a12 12 0 0 1 0 24H28v12z M28 22v8h6a4 4 0 0 0 0-8z" fill="#1c1d21" fillRule="evenodd" /></svg>
);

const FEATURES = [
  [TrendingUp, 'Know what to order', 'Provisio reads how fast each item sells and builds a ready order list. You change the numbers with one tap and send.'],
  [Hourglass, 'Stop waste from expiry', 'See what is close to its date, what may not sell in time, and what to sell first, discount, or pass on.'],
  [Camera, 'Add items with a photo', 'Take a photo of the pack. AI reads the name, size and printed date. You check it and save.'],
  [Sparkles, 'An advisor that knows retail', 'Ask in plain words. It answers from your own sales, then adds weather and festival timing for your town.'],
  [CloudSun, 'Plan around weather and festivals', 'Heat, rain, and the festival calendar move demand. The advisor tells you what that means for your shelves.'],
  [Repeat2, 'Pass extra stock on', 'A preview of selling slow stock to nearby shops that need it, so less goes to waste.'],
];

const STEPS = [
  ['Add your stock', 'Type it in or take a photo of each pack.'],
  ['See the plan', 'Provisio shows what to order, what to clear, and what is changing.'],
  ['Ask and decide', 'Talk to the advisor, add its suggestions to your order, and send.'],
];

export default function Landing() {
  const open = (tab = '') => { window.location.hash = `#/app${tab ? `/${tab}` : ''}`; window.scrollTo(0, 0); };
  return (
    <div className="site">
      <header className="top">
        <a className="brand" href="#/" aria-label="Provisio home"><Logo /> <span>Provisio</span></a>
        <nav className="site-nav" aria-label="Main">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <button className="btn yes" onClick={() => open()}>Open the app <ArrowRight size={16} /></button>
        </nav>
      </header>

      <main className="site-main">
        <section className="hero">
          <motion.div className="hero-copy" {...fade()}>
            <ShinyText text="Demand help for kirana shops" color="#b3b5bf" shineColor="#fff04d" />
            <h1>Know what to order <span className="hl">before the shelf is empty.</span></h1>
            <p className="lead">Provisio watches your sales, your expiry dates, the weather and the festival calendar, then tells you what to order and what to clear. Simple words. No spreadsheets.</p>
            <div className="chips">
              <button className="btn yes big-btn" onClick={() => open()}>Try the demo <ArrowRight size={18} /></button>
              <button className="btn big-btn" onClick={() => open('advisor')}><Sparkles size={18} /> Ask the advisor</button>
            </div>
            <p className="muted">The demo uses made-up sample stock for a shop called Ramesh Stores.</p>
          </motion.div>

          <motion.div className="hero-card" {...fade(2)} aria-hidden="true">
            <div className="mock yellow">
              <span>Provisio suggests</span>
              <strong>₹ 4,820</strong>
              <span>9 items to order today</span>
            </div>
            <div className="mock">
              <span className="muted">Selling more</span>
              <div className="mock-row"><b>Sunflower oil</b><Spark data={[24, 26, 25, 27, 26, 30, 33, 36]} color="#fff04d" /><span className="pct up">+32%</span></div>
              <div className="mock-row"><b>Sugar</b><Spark data={[22, 21, 24, 23, 22, 26, 29, 31]} color="#fff04d" /><span className="pct up">+28%</span></div>
            </div>
            <div className="mock">
              <span className="muted">Advisor</span>
              <p>“Festival coming up and sugar is already rising. Order 12 more packs now.”</p>
            </div>
            <span className="muted mock-note">Sample preview</span>
          </motion.div>
        </section>

        <section id="features" className="band">
          <motion.h2 className="band-title" {...fade()}>Everything a busy shopkeeper needs, nothing they do not</motion.h2>
          <div className="feat-grid">
            {FEATURES.map(([Icon, title, text], i) => (
              <motion.div key={title} {...fade(i)}>
                <SpotlightCard className="feat" spotlightColor={T} theme="dark">
                  <Icon size={28} className="lav" />
                  <h3>{title}</h3>
                  <p className="muted">{text}</p>
                </SpotlightCard>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="how" className="band">
          <motion.h2 className="band-title" {...fade()}>How it works</motion.h2>
          <ol className="steps">
            {STEPS.map(([title, text], i) => (
              <motion.li key={title} {...fade(i)}>
                <span className="num">{i + 1}</span>
                <div><h3>{title}</h3><p className="muted">{text}</p></div>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="band cta">
          <motion.div {...fade()}>
            <Package size={34} className="lav" />
            <h2>See it with a real-looking shop in a minute</h2>
            <p className="muted">No sign-up. The demo runs in your browser with sample stock.</p>
            <button className="btn yes big-btn" onClick={() => open()}>Open the app <ArrowRight size={18} /></button>
          </motion.div>
        </section>
      </main>

      <footer className="site-foot muted">
        <span><Logo size={22} /> Provisio</span>
        <span>AI advice is a guide, not a guarantee. Always check expiry dates on the pack.</span>
      </footer>
    </div>
  );
}
