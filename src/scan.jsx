import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Check, ImagePlus, Loader2, ScanLine, Trash2, TriangleAlert, Video, X } from 'lucide-react';
import { expiryFromScan, SOURCE } from './store';

// Shrinks a photo before it is sent or saved.
async function shrink(source, max, quality = 0.82) {
  const bmp = await createImageBitmap(source, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', quality);
}

function Webcam({ onShot, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stream, closed = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
      .then((s) => { if (closed) return s.getTracks().forEach((t) => t.stop()); stream = s; video.current.srcObject = s; })
      .catch(() => setError('Camera is blocked or not found. Use “Choose photo” instead.'));
    return () => { closed = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  const shoot = () => {
    const v = video.current;
    if (!v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(onShot, 'image/jpeg', 0.9);
  };
  return (
    <div className="webcam">
      {error ? <p className="notice bad" role="alert">{error}</p> : <video ref={video} autoPlay playsInline muted />}
      <div className="chips">
        {!error && <button className="btn yes" onClick={shoot}><Camera size={20} /> Take picture</button>}
        <button className="btn" onClick={onClose}><X size={20} /> Close camera</button>
      </div>
    </div>
  );
}

const EMPTY = { name: '', size: '', price: '', stock: '', perDay: '', expiry: '', expirySource: 'none' };

export default function ScanView({ shop, onSaved }) {
  const [photos, setPhotos] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cam, setCam] = useState(false);
  const run = useRef(0);

  const addPhoto = async (file) => {
    if (!file) return;
    setError(''); setCam(false);
    try {
      const full = await shrink(file, 1280);
      const thumb = await shrink(file, 240, 0.75);
      setPhotos((p) => [...p.slice(0, 1), { full, thumb }]);
      setForm(null);
    } catch { setError('Could not open that photo. Try a JPG or PNG.'); }
  };

  const read = async () => {
    const mine = ++run.current;
    setBusy(true); setError('');
    try {
      let res;
      try {
        res = await fetch('/api/scan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ images: photos.map((p) => p.full) }) });
      } catch { throw new Error('The AI helper is not running. Start Provisio with Start_Provisio.bat, or type the details below.'); }
      const r = await res.json().catch(() => ({ error: 'The AI helper is not running. Start Provisio with Start_Provisio.bat, or type the details below.' }));
      if (!res.ok) throw new Error(r.error);
      if (mine !== run.current) return;
      if (!r.is_product) throw new Error('This does not look like a shop product. Take another photo, or type the details below.');
      setForm({ ...EMPTY, name: r.name, size: r.size, price: r.mrp || '', ...expiryFromScan(r) });
    } catch (e) {
      if (mine !== run.current) return;
      setError(e.message); setForm((f) => f || { ...EMPTY });
    } finally { if (mine === run.current) setBusy(false); }
  };

  const reset = () => { run.current++; setPhotos([]); setForm(null); setError(''); setBusy(false); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'expiry' ? { expirySource: e.target.value ? 'you' : 'none' } : {}) }));

  const save = (e) => {
    e.preventDefault();
    shop.add({
      name: form.name.trim(), size: form.size.trim(), price: +form.price || 0, stock: +form.stock || 0, perDay: +form.perDay || 0,
      expiry: form.expiry, expirySource: form.expirySource, photo: photos[0]?.thumb, why: 'Added by you',
    });
    reset(); onSaved();
  };

  const Pick = ({ capture, icon, children }) => (
    <label className="btn big-btn">{icon}{children}
      <input type="file" accept="image/*" capture={capture} className="sr" onChange={(e) => { addPhoto(e.target.files[0]); e.target.value = ''; }} />
    </label>
  );

  return (
    <section className="scan">
      <h1>Add a new item</h1>
      <p className="muted">1. Photograph the front. 2. If the date is on another side, add that photo too. 3. Check what the AI read, then save.</p>

      {cam ? <Webcam onShot={addPhoto} onClose={() => setCam(false)} /> : (
        <div className="chips">
          <Pick capture="environment" icon={<Camera />}>{photos.length ? 'Add date side' : 'Take photo'}</Pick>
          <Pick icon={<ImagePlus />}>Choose photo</Pick>
          {navigator.mediaDevices?.getUserMedia && <button className="btn big-btn" onClick={() => setCam(true)}><Video /> Use webcam</button>}
        </div>
      )}

      {photos.length > 0 && (
        <div className="shots">
          {photos.map((p, i) => <img key={i} src={p.full} alt={i ? 'Second photo of the product' : 'Photo of the product'} />)}
          <button className="btn" onClick={reset}><Trash2 size={18} /> Start again</button>
        </div>
      )}
      {photos.length > 0 && !form && !cam && (
        <>
          <button className="send" onClick={read} disabled={busy}>
            {busy ? <><Loader2 className="spin" /> Reading the pack…</> : <><ScanLine /> Read with AI</>}
          </button>
          <p className="muted">The photo is sent to Google Gemini to be read. Keep people and papers out of the picture.</p>
        </>
      )}
      {error && <p className="notice bad" role="alert"><TriangleAlert size={20} /> {error}</p>}
      {!photos.length && !form && <button className="why-btn" onClick={() => setForm({ ...EMPTY })}>Type the details without a photo</button>}

      {form && (
        <motion.form className="card form" onSubmit={save} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h2>Check and save</h2>
          <label className="full">Product name<input required value={form.name} onChange={set('name')} /></label>
          <label>Pack size<input value={form.size} onChange={set('size')} /></label>
          <label>Price per pack (₹)<input type="number" min="0.5" step="any" required inputMode="decimal" value={form.price} onChange={set('price')} /></label>
          <label>Packs in shop<input type="number" min="0" required inputMode="numeric" value={form.stock} onChange={set('stock')} /></label>
          <label>Packs sold a day (your guess)<input type="number" min="0" step="any" inputMode="decimal" value={form.perDay} onChange={set('perDay')} /></label>
          <label className="full">Expiry date<input type="date" value={form.expiry} onChange={set('expiry')} /></label>
          <p className={`notice full ${form.expirySource === 'guess' || form.expirySource === 'none' ? 'warn' : ''}`}>
            {form.expirySource === 'guess' || form.expirySource === 'none' ? <TriangleAlert size={20} /> : <Check size={20} />}
            {SOURCE[form.expirySource]}
          </p>
          <button className="send full"><Check /> Save item</button>
        </motion.form>
      )}
    </section>
  );
}
