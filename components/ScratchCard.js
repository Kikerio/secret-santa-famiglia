'use client';
import { useEffect, useRef, useState } from 'react';
import { vibrate } from '@/lib/format';

const THRESHOLD = 0.55;

/** Lamina "aurora" rossa e verde da grattare (canvas). */
export default function ScratchCard({ children, onReveal, variant = 'aurora', label = 'Gratta qui', sub = 'Scopri chi hai pescato' }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const last = useRef(null);
  const moves = useRef(0);
  const [gone, setGone] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const c = canvas.current, w = wrap.current;
    if (!c || !w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = w.getBoundingClientRect();
    c.width = Math.round(width * dpr); c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d');
    if (variant === 'ice') paintIce(ctx, c.width, c.height, dpr, label, sub);
    else paintFoil(ctx, c.width, c.height, dpr);
  }, [variant, label, sub]);

  function pos(e) {
    const r = canvas.current.getBoundingClientRect();
    const k = canvas.current.width / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k };
  }
  function scratch(from, to) {
    const ctx = canvas.current.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 46 * to.k;
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(to.x, to.y, 23 * to.k, 0, Math.PI * 2); ctx.fill();
  }
  function ratio() {
    const c = canvas.current;
    const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    let clear = 0, total = 0;
    for (let i = 3; i < data.length; i += 4 * 24) { total++; if (data[i] < 40) clear++; }
    return clear / total;
  }
  function finish() {
    if (gone) return;
    setGone(true);
    vibrate([12, 40, 18]);
    onReveal?.();
  }

  function down(e) {
    if (gone) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStarted(true);
    const p = pos(e); last.current = p; scratch(p, p);
  }
  function move(e) {
    if (!last.current || gone) return;
    const p = pos(e); scratch(last.current, p); last.current = p;
    if (++moves.current % 6 === 0) {
      vibrate(4);
      if (ratio() >= THRESHOLD) finish();
    }
  }
  function up() {
    last.current = null;
    if (!gone && ratio() >= THRESHOLD) finish();
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="scratch" ref={wrap}>
        <div className="under" aria-hidden={!gone}>{children}</div>
        <canvas ref={canvas} className={gone ? 'gone' : ''} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          role="img" aria-label="Lamina da grattare: passa il dito o il mouse per scoprire chi hai pescato" />
        <span className="sheen" aria-hidden="true" />
        {!started && !gone && <span className="hint-chip" aria-hidden="true">Passa il dito o il mouse</span>}
      </div>
      {!gone && (
        <button type="button" className="link-btn" style={{ alignSelf: 'center' }} onClick={finish}>
          Rivela senza grattare
        </button>
      )}
    </div>
  );
}

function paintIce(ctx, w, h, dpr, label, sub) {
  // neve e ghiaccio: bianco freddo con venature azzurre e fiocchi
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.5, '#EEF5FA'); g.addColorStop(1, '#D6E6F1');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, (1 + Math.random() * 2.6) * dpr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(120,160,190,0.25)'; ctx.lineWidth = dpr;
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 90 * dpr, y + (Math.random() - 0.5) * 90 * dpr); ctx.stroke();
  }
  const font = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif';
  ctx.fillStyle = '#C20F2C'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${30 * dpr}px ${font}`; ctx.fillText(label, w / 2, h / 2 - 10 * dpr);
  ctx.font = `400 ${17 * dpr}px ${font}`; ctx.fillStyle = '#0B6E48'; ctx.fillText(sub, w / 2, h / 2 + 26 * dpr);
}

function paintFoil(ctx, w, h, dpr) {
  // aurora: rubino → ciliegia → smeraldo
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#7A0423'); g.addColorStop(0.4, '#C00E36'); g.addColorStop(0.58, '#2A0512'); g.addColorStop(0.69, '#033522'); g.addColorStop(1, '#0C8A5E');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const light = (x, y, r, rgb, a) => {
    const l = ctx.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r);
    l.addColorStop(0, `rgba(${rgb},${a})`); l.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = l; ctx.fillRect(0, 0, w, h);
  };
  light(0.18, 0.12, 0.55, '240,60,98', 0.85);
  light(0.92, 0.2, 0.5, '110,2,30', 0.7);
  light(0.88, 0.92, 0.6, '22,184,124', 0.92);
  light(0.08, 0.96, 0.45, '120,3,36', 0.75);
  light(0.62, 0.02, 0.35, '255,150,165', 0.45);
  // grana leggera
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * w, Math.random() * h, dpr, dpr);
  }
  // lastra di vetro dietro al testo
  const pw = Math.min(w - 40 * dpr, 290 * dpr), ph = 104 * dpr, px = (w - pw) / 2, py = h / 2 - ph / 2 - 8 * dpr;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 22 * dpr); else ctx.rect(px, py, pw, ph);
  ctx.fillStyle = 'rgba(28,3,12,0.30)'; ctx.fill();
  const edge = ctx.createLinearGradient(px, py, px + pw, py + ph);
  edge.addColorStop(0, 'rgba(255,255,255,0.75)'); edge.addColorStop(0.5, 'rgba(255,255,255,0.1)'); edge.addColorStop(1, 'rgba(255,255,255,0.3)');
  ctx.strokeStyle = edge; ctx.lineWidth = dpr; ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const font = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif';
  ctx.font = `700 ${30 * dpr}px ${font}`;
  ctx.fillText('Gratta qui', w / 2, py + 38 * dpr);
  ctx.font = `400 ${17 * dpr}px ${font}`;
  ctx.fillText('Scopri chi hai pescato', w / 2, py + 74 * dpr);
}
