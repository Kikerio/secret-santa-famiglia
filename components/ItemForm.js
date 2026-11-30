'use client';
import { useEffect, useRef, useState } from 'react';
import { Ico } from './Icons';
import { Sheet, Switch, useToast } from './UI';
import GiftImage from './GiftImage';
import { api } from '@/lib/supabaseClient';
import { vibrate } from '@/lib/format';
import { SHOPS, findLink } from '@/lib/shops';

const EMPTY = { title: '', url: '', image_url: '', store: '', price_chf: '', notes: '', is_top: false };
const STORED = '/storage/v1/object/public/gifts/';

/** Rimpicciolisce la foto del telefono prima di caricarla. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error())), 'image/jpeg', 0.85);
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error()); };
    im.src = url;
  });
}

/** Foglio "Aggiungi desiderio": ricerca nei negozi + link incollato, oppure scritto a mano. In modifica si apre sul modulo. */
export default function ItemForm({ open, onClose, initial, onSave }) {
  const toast = useToast();
  const [view, setView] = useState(initial ? 'form' : 'search'); // search | form
  const [f, setF] = useState(initial || EMPTY);
  const [q, setQ] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [reading, setReading] = useState(false); // sto leggendo il link
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const turn = useRef(0); // scarta le risposte arrivate dopo aver cambiato schermata
  const fileRef = useRef(null);
  const linkRef = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  // passando dalla ricerca all'anteprima si riparte dall'alto: la foto si vede subito
  const topRef = useRef(null);
  useEffect(() => { const sheet = topRef.current?.closest('.sheet'); if (sheet) sheet.scrollTop = 0; }, [view]);

  // reset quando si apre con un altro oggetto
  const key = open ? (initial?.id || 'new') : 'closed';
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key); setF(initial || EMPTY); setView(initial ? 'form' : 'search'); setQ('');
    setMessage(''); setLink(''); setNote(''); setReading(false); setBusy(false); setUploading(false);
  }

  async function readLink(value = link) {
    const found = findLink(value);
    if (!found) { setMessage('Questo non sembra un link. Copialo di nuovo dal negozio.'); return; }
    document.activeElement?.blur?.(); // chiude la tastiera
    const mine = ++turn.current;
    setLink(found); setReading(true); setMessage('');
    try {
      const r = await api('/api/scrape', { method: 'POST', body: { url: found } });
      if (mine !== turn.current) return;
      if (r.invalid) { setMessage(r.message); return; }
      setF({ ...EMPTY, url: r.url || found, title: r.title || q.trim(), image_url: r.image_url || '', store: r.store || '', price_chf: r.price_chf ?? '' });
      setNote(r.ok ? 'Trovato! Controlla i dati e aggiungi.' : 'Questo negozio non si lascia leggere. Controlla il nome e aggiungi il prezzo. Per la foto: fai uno screenshot e tocca “Cambia foto”.');
      setView('form'); vibrate(8);
    } catch {
      if (mine !== turn.current) return;
      setF({ ...EMPTY, title: q.trim(), url: /^https?:\/\//i.test(found) ? found : '' });
      setNote('Non riesco a leggere il link. Completa i campi a mano.'); setView('form');
    } finally { if (mine === turn.current) setReading(false); }
  }

  /** Un tocco: prende il link copiato. Se il telefono non lo permette, si incolla nel campo. */
  async function pasteLink() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch {}
    if (findLink(text)) return readLink(text);
    setMessage(text ? 'Non hai copiato un link. Nel negozio tocca Condividi → Copia link.' : 'Tieni premuto nel campo qui sotto e scegli “Incolla”.');
    linkRef.current?.focus();
  }

  function onPasteField(e) {
    const text = e.clipboardData?.getData('text') || '';
    if (findLink(text)) { e.preventDefault(); readLink(text); }
  }

  async function changePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set('file', await shrink(file), 'foto.jpg');
      const r = await api('/api/image', { method: 'POST', form: fd });
      setF((s) => ({ ...s, image_url: r.image_url }));
    } catch { toast('Foto non caricata, prova con un’altra'); }
    finally { setUploading(false); }
  }

  async function save(e) {
    e.preventDefault();
    const price = String(f.price_chf ?? '').trim() === '' ? null : Number(String(f.price_chf).replace(',', '.').replace(/[^\d.]/g, ''));
    if (price !== null && !Number.isFinite(price)) return toast('Prezzo non valido');
    const clean = (u) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : null);
    setBusy(true);
    try {
      let image = clean(f.image_url);
      // copia la foto da noi, così resta anche se il negozio cambia indirizzo
      if (image && !image.includes(STORED)) {
        try { image = (await api('/api/image', { method: 'POST', body: { url: image } })).image_url || image; } catch {}
      }
      await onSave({
        title: f.title.trim().slice(0, 160), url: clean(f.url), image_url: image,
        store: f.store?.trim() || null, price_chf: price, notes: f.notes?.trim() || null, is_top: !!f.is_top,
      });
      onClose();
    } catch (err) { toast(err.message || 'Salvataggio non riuscito'); }
    finally { setBusy(false); }
  }

  const title = initial ? 'Modifica desiderio' : 'Aggiungi desiderio';

  return (
    <Sheet open={open} onClose={onClose} title={title} className={initial ? '' : 'wide'}>
      <span ref={topRef} hidden />
      {view === 'search' ? (
        <div className="stack">
          <section className="glass card sm stack step" aria-labelledby="s1">
            <h3 id="s1"><span className="step-n" aria-hidden="true">1</span> Cerca nel negozio</h3>
            <form role="search" onSubmit={(e) => { e.preventDefault(); document.activeElement?.blur?.(); }}>
              <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Es. sciarpa di lana" aria-label="Cosa cerchi?" enterKeyHint="done" maxLength={80} />
            </form>
            <div className="shop-grid">
              {SHOPS.map((s) => (
                <a key={s.id} className="btn ghost" href={s.url(q.trim() || 'regalo')} target="_blank" rel="noopener noreferrer"
                  aria-label={`Cerca su ${s.label} (si apre in una nuova scheda)`}>{s.label}</a>
              ))}
            </div>
          </section>

          <section className="glass card sm stack step" aria-labelledby="s2">
            <h3 id="s2"><span className="step-n" aria-hidden="true">2</span> Copia il link e incollalo</h3>
            <p className="small muted">Apri il regalo nel negozio, tocca <b>Condividi → Copia link</b>, poi torna qui.</p>
            <button type="button" className="btn primary block" onClick={pasteLink} disabled={reading}><Ico.link width={20} height={20} /> {reading ? 'Sto leggendo…' : 'Incolla il link'}</button>
            <div className="field">
              <label htmlFor="lnk">Oppure incollalo in questo campo</label>
              <input id="lnk" ref={linkRef} className="input" inputMode="url" enterKeyHint="go" autoCapitalize="none" autoCorrect="off" value={link}
                onPaste={onPasteField} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); readLink(); } }} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            </div>
            {link.trim() && !reading && <button type="button" className="btn ghost block" onClick={() => readLink()}>Leggi il link</button>}
            {reading && <span className="skel img" role="status" aria-label="Sto leggendo il link" />}
            {message && <p className="ok-box" role="status">{message}</p>}
          </section>

          <button type="button" className="link-btn" onClick={() => { turn.current++; setF({ ...EMPTY, title: q.trim() }); setNote(''); setReading(false); setView('form'); }}>Non ho un link, scrivo io</button>
        </div>
      ) : (
        <form className="stack" onSubmit={save}>
          {!initial && <button type="button" className="link-btn back-link" onClick={() => { turn.current++; setReading(false); setMessage(''); setView('search'); }}><Ico.back width={18} height={18} /> Torna alla ricerca</button>}
          <>
              <div className="cover"><GiftImage src={f.image_url} alt="Foto di copertina" /></div>
              <div className="row wrap center">
                <button type="button" className="btn ghost sm" onClick={() => fileRef.current?.click()} disabled={uploading}><Ico.camera width={20} height={20} /> {uploading ? 'Carico…' : 'Cambia foto'}</button>
                {f.image_url && <button type="button" className="btn ghost sm" onClick={() => setF((s) => ({ ...s, image_url: '' }))}>Togli foto</button>}
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={changePhoto} />
              </div>
              {note && <p className="ok-box" role="status">{note}</p>}
              <div className="field"><label htmlFor="t">Cosa desideri?</label><input id="t" className="input" value={f.title} onChange={set('title')} required maxLength={160} placeholder="es. Sciarpa in cashmere blu" /></div>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="field grow"><label htmlFor="pr">Prezzo (CHF)</label><input id="pr" className="input price" inputMode="decimal" value={f.price_chf ?? ''} onChange={set('price_chf')} placeholder="45" /></div>
                <div className="field grow"><label htmlFor="st">Negozio</label><input id="st" className="input" value={f.store || ''} onChange={set('store')} placeholder="Manor" /></div>
              </div>
              <div className="field"><label htmlFor="nt">Note (taglia, colore, variante)</label><textarea id="nt" className="textarea" value={f.notes || ''} onChange={set('notes')} placeholder="Taglia M, colore blu notte" /></div>
              <div className="field"><label htmlFor="u2">Link (facoltativo)</label><input id="u2" className="input" inputMode="url" value={f.url || ''} onChange={set('url')} placeholder="https://" /></div>
              <div className="glass card sm row between">
                <span className="row"><Ico.starFill width={22} height={22} style={{ color: 'var(--gold)' }} /><b>Desiderio top</b></span>
                <Switch checked={f.is_top} onChange={(v) => setF((s) => ({ ...s, is_top: v }))} label="Desiderio top" />
              </div>
          </>
          <div className="sheet-actions">
            <button className="btn primary block" disabled={busy || uploading || !f.title.trim()}>{busy ? 'Salvataggio…' : initial ? 'Salva desiderio' : 'Aggiungi alla lista'}</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
