'use client';
import { useEffect, useRef, useState } from 'react';
import { Ico } from './Icons';
import { Sheet, Switch, useToast } from './UI';
import GiftImage from './GiftImage';
import { api } from '@/lib/supabaseClient';
import { chf, vibrate } from '@/lib/format';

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

/** Foglio "Aggiungi desiderio": ricerca, link, oppure scritto a mano. In modifica si apre sul modulo. */
export default function ItemForm({ open, onClose, initial, onSave }) {
  const toast = useToast();
  const [view, setView] = useState(initial ? 'form' : 'search'); // search | form
  const [f, setF] = useState(initial || EMPTY);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState('');
  const [reading, setReading] = useState(false); // sto completando il prodotto
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const turn = useRef(0); // scarta le risposte arrivate dopo aver cambiato schermata
  const fileRef = useRef(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  // passando da ricerca ad anteprima si riparte dall'alto: la foto si vede subito
  const topRef = useRef(null);
  useEffect(() => { const sheet = topRef.current?.closest('.sheet'); if (sheet) sheet.scrollTop = 0; }, [view]);

  // reset quando si apre con un altro oggetto
  const key = open ? (initial?.id || 'new') : 'closed';
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key); setF(initial || EMPTY); setView(initial ? 'form' : 'search'); setQ(''); setResults(null); setSearching(false);
    setMessage(''); setLinkOpen(false); setLink(''); setNote(''); setReading(false); setBusy(false); setUploading(false);
  }

  async function search(e) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    document.activeElement?.blur?.(); // chiude la tastiera: i risultati si vedono
    const mine = ++turn.current;
    setSearching(true); setMessage(''); setResults(null);
    try {
      const r = await api('/api/search', { method: 'POST', body: { q: q.trim() } });
      if (mine !== turn.current) return;
      setResults(r.results || []); setMessage(r.message || '');
      if (!r.results?.length) setLinkOpen(true);
    } catch (err) {
      if (mine === turn.current) { setResults([]); setMessage(err.message); setLinkOpen(true); }
    } finally { if (mine === turn.current) setSearching(false); }
  }

  async function pick(card) {
    const mine = ++turn.current;
    const base = { ...EMPTY, title: card.title, store: card.store || '', price_chf: card.price_chf ?? '', url: card.url || '', image_url: card.thumbnail || '' };
    setF(base); setView('form'); setReading(true); setNote('');
    vibrate(8);
    try {
      const r = await api('/api/search/product', { method: 'POST', body: { card } });
      if (mine !== turn.current) return;
      const i = r.item;
      setF({ ...base, store: i.store || '', price_chf: i.price_chf ?? '', url: i.url || '', image_url: i.image_url || '' });
      setNote(r.direct ? '' : 'Il link porta a Google. Se vuoi quello del negozio, incollalo nel campo “Link”.');
    } catch {
      if (mine === turn.current) setNote('Controlla i dati: non sono riuscito a completarli tutti.');
    } finally { if (mine === turn.current) setReading(false); }
  }

  async function readLink() {
    if (!link.trim()) return;
    document.activeElement?.blur?.();
    const mine = ++turn.current;
    setReading(true); setMessage('');
    try {
      const r = await api('/api/scrape', { method: 'POST', body: { url: link.trim() } });
      if (mine !== turn.current) return;
      if (r.invalid) { setMessage(r.message); return; }
      setF({ ...EMPTY, url: r.url || link.trim(), title: r.title || '', image_url: r.image_url || '', store: r.store || '', price_chf: r.price_chf ?? '' });
      setNote(r.ok ? 'Trovato! Controlla i dati e aggiungi.' : 'Questo negozio non si lascia leggere. Controlla il nome, aggiungi il prezzo e, se vuoi, una foto.');
      setView('form'); vibrate(8);
    } catch {
      if (mine !== turn.current) return;
      setF({ ...EMPTY, url: /^https?:\/\//i.test(link.trim()) ? link.trim() : '' });
      setNote('Non riesco a leggere il link. Completa i campi a mano.'); setView('form');
    } finally { if (mine === turn.current) setReading(false); }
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
          <form className="gift-search" onSubmit={search} role="search">
            <input className="input grow" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un regalo…" aria-label="Cerca un regalo" enterKeyHint="search" maxLength={80} />
            <button className="btn primary icon" disabled={searching || q.trim().length < 2} aria-label="Cerca"><Ico.search width={22} height={22} /></button>
          </form>

          {searching && (
            <div className="results" role="status" aria-label="Sto cercando">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="result"><span className="skel img" /><span className="skel line" /><span className="skel line short" /></div>)}
            </div>
          )}
          {results?.length > 0 && (
            <ul className="results" aria-label="Risultati">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" className="result" onClick={() => pick(r)}>
                    <span className="img"><GiftImage src={r.thumbnail} /></span>
                    <span className="name">{r.title}</span>
                    <span className="price">{r.price_chf !== null ? chf(r.price_chf) : 'Prezzo nel negozio'}</span>
                    <span className="shop">{r.store || ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {message && <p className="ok-box" role="status">{message}</p>}

          <div className="glass card sm stack" style={{ gap: 10 }}>
            {!linkOpen ? (
              <button type="button" className="btn ghost block" onClick={() => setLinkOpen(true)}><Ico.link width={20} height={20} /> Non lo trovi? Incolla il link</button>
            ) : (
              <>
                <label className="label" htmlFor="lnk">Non lo trovi? Incolla il link</label>
                <input id="lnk" className="input" inputMode="url" enterKeyHint="go" autoCapitalize="none" autoCorrect="off" value={link}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); readLink(); } }} onChange={(e) => setLink(e.target.value)} placeholder="https://www.galaxus.ch/…" />
                <button type="button" className="btn primary block" onClick={readLink} disabled={reading || !link.trim()}>{reading ? 'Sto leggendo…' : 'Leggi il link'}</button>
                {reading && <span className="skel img" role="status" aria-label="Sto leggendo il link" />}
              </>
            )}
            <button type="button" className="link-btn" onClick={() => { turn.current++; setF({ ...EMPTY, title: q.trim() }); setNote(''); setReading(false); setView('form'); }}>Non ho un link, scrivo io</button>
          </div>
        </div>
      ) : (
        <form className="stack" onSubmit={save}>
          {!initial && <button type="button" className="link-btn back-link" onClick={() => { turn.current++; setReading(false); setView('search'); }}><Ico.back width={18} height={18} /> {results?.length ? 'Torna ai risultati' : 'Torna alla ricerca'}</button>}
          {reading ? (
            <div className="stack" role="status" aria-label="Preparo il desiderio">
              <span className="skel cover" /><span className="skel field-ph" /><span className="skel field-ph" />
              <p className="small muted center">Collego foto, prezzo e negozio…</p>
            </div>
          ) : (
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
          )}
          <div className="sheet-actions">
            <button className="btn primary block" disabled={busy || reading || uploading || !f.title.trim()}>{busy ? 'Salvataggio…' : initial ? 'Salva desiderio' : 'Aggiungi alla lista'}</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
