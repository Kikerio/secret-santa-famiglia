'use client';
import { useState } from 'react';
import { Ico } from './Icons';
import GiftImage from './GiftImage';
import { chf, PRICE_BANDS, bandForBudget } from '@/lib/format';

export const SHOPS = [
  { id: 'galaxus', label: 'Galaxus', url: (q) => `https://www.galaxus.ch/it/search?q=${encodeURIComponent(q)}` },
  { id: 'digitec', label: 'Digitec', url: (q) => `https://www.digitec.ch/it/search?q=${encodeURIComponent(q)}` },
  { id: 'zalando', label: 'Zalando', url: (q) => `https://www.zalando.ch/catalog/?q=${encodeURIComponent(q)}` },
  { id: 'manor', label: 'Manor', url: (q) => `https://www.manor.ch/it/search?q=${encodeURIComponent(q)}` },
  { id: 'google', label: 'Google Shopping', url: (q) => `https://www.google.ch/search?tbm=shop&hl=it&q=${encodeURIComponent(q)}` },
];

export function ShopSearch() {
  const [q, setQ] = useState('');
  return (
    <div className="glass card sm stack" style={{ gap: 10 }}>
      <label className="field" htmlFor="shopq">
        <span className="label">Cerca idee nei negozi svizzeri</span>
        <div className="input-wrap">
          <input id="shopq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="es. sciarpa in cashmere" enterKeyHint="search" />
          <span className="eye btn icon" aria-hidden="true" style={{ pointerEvents: 'none' }}><Ico.search width={20} height={20} /></span>
        </div>
      </label>
      <div className="shops">
        {SHOPS.map((s) => (
          <a key={s.id} className="pill plain" href={q.trim() ? s.url(q.trim()) : s.url('regalo natale')} target="_blank" rel="noopener noreferrer"
            aria-label={`Cerca su ${s.label} (si apre in una nuova scheda)`}>{s.label}</a>
        ))}
      </div>
    </div>
  );
}

/** Raggruppa per fasce di prezzo. */
export function groupItems(items) {
  return PRICE_BANDS.map((b) => ({
    ...b,
    items: items.filter((i) => b.test(i.price_chf === null || i.price_chf === undefined ? null : Number(i.price_chf)))
      .sort((a, z) => Number(z.is_top) - Number(a.is_top)),
  })).filter((g) => g.items.length);
}

export function BandFilter({ value, onChange, budget }) {
  const ss = bandForBudget(budget);
  return (
    <div className="pills" role="group" aria-label="Filtra per fascia di prezzo">
      <button className="pill plain" aria-pressed={value === 'all'} onClick={() => onChange('all')}>Tutti</button>
      {PRICE_BANDS.map((b) => (
        <button key={b.id} className="pill plain" aria-pressed={value === b.id} onClick={() => onChange(b.id)}>
          {b.label}{b.id === ss ? '' : ''}
        </button>
      ))}
    </div>
  );
}

export function ItemsByBand({ items, filter, budget, render, className = '' }) {
  const ss = bandForBudget(budget);
  const groups = groupItems(items).filter((g) => filter === 'all' || g.id === filter);
  if (!groups.length) return <p className="muted small center mt-16">Nessun desiderio in questa fascia.</p>;
  return groups.map((g) => (
    <section key={g.id} aria-labelledby={`band-${g.id}`}>
      <div className="group-head">
        <h3 id={`band-${g.id}`}>{g.label}</h3>
        {g.id === ss && <span className="badge gold">Fascia Secret Santa</span>}
      </div>
      <div className={`items cascade ${className}`}>{g.items.map(render)}</div>
    </section>
  ));
}

/** Card prodotto con flip 3D per vedere le note. */
export function ItemCard({ item, actions, dim, status }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <article className={`item ${flipped ? 'flipped' : ''} ${dim ? 'dim' : ''}`} aria-label={item.title}>
      <div className="item-inner">
        <div className="item-face item-front glass" aria-hidden={flipped}>
          <div className="item-img">
            <GiftImage src={item.image_url} />
            {item.is_top && <span className="badge gold star"><Ico.starFill width={13} height={13} /> Top</span>}
          </div>
          <button className="flip-btn" onClick={() => setFlipped(true)} aria-label={`Dettagli e note di ${item.title}`} tabIndex={flipped ? -1 : 0}><Ico.flip /></button>
          <div className="item-body">
            {status}
            <div className="item-title">{item.title}</div>
            <div className="row between">
              <span className="item-store">{item.store || ' '}</span>
              <span className="item-price price">{item.price_chf !== null && item.price_chf !== undefined ? chf(item.price_chf) : ''}</span>
            </div>
            <div className="item-actions">{actions}</div>
          </div>
        </div>
        <div className="item-face item-back glass strong" aria-hidden={!flipped}>
          <div className="row between">
            <b className="small">Dettagli</b>
            <button className="btn icon" style={{ background: 'transparent' }} onClick={() => setFlipped(false)} aria-label="Torna al fronte" tabIndex={flipped ? 0 : -1}><Ico.flip width={20} height={20} /></button>
          </div>
          <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{item.notes || 'Nessuna nota (taglia, colore, variante).'}</p>
          {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="btn ghost sm" tabIndex={flipped ? 0 : -1}>Apri nel negozio</a>}
        </div>
      </div>
    </article>
  );
}

export const DETAIL_FIELDS = [
  { k: 'shirt_size', label: 'Taglia maglie', ph: 'es. M' },
  { k: 'pants_size', label: 'Taglia pantaloni', ph: 'es. 44 / W32' },
  { k: 'shoe_size', label: 'Numero di scarpe', ph: 'es. 39' },
  { k: 'fav_colors', label: 'Colori preferiti', ph: 'es. blu, verde salvia' },
  { k: 'allergies', label: 'Allergie / intolleranze', ph: 'es. nichel, lattosio' },
  { k: 'no_gifts', label: 'Cose da non regalare', ph: 'es. candele profumate' },
  { k: 'extra_notes', label: 'Note extra', ph: 'Qualsiasi cosa utile' },
];

export function IdentikitView({ details }) {
  const rows = DETAIL_FIELDS.filter((f) => details?.[f.k]);
  if (!rows.length) return <p className="small muted">Scheda identikit ancora vuota.</p>;
  return (
    <dl className="list" style={{ margin: 0 }}>
      {rows.map((f) => (
        <div className="list-row" key={f.k} style={{ minHeight: 44 }}>
          <dt className="small muted grow">{f.label}</dt>
          <dd style={{ margin: 0, fontWeight: 650, textAlign: 'right', maxWidth: '60%' }}>{details[f.k]}</dd>
        </div>
      ))}
    </dl>
  );
}
