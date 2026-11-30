'use client';
import { useEffect, useRef, useState } from 'react';
import { vibrate } from '@/lib/format';

const THRESHOLD = 0.55;

/** Lamina argento satinata da grattare (canvas). */
export default function ScratchCard({ children, onReveal }) {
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
    paintFoil(ctx, c.width, c.height, dpr);
  }, []);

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

function paintFoil(ctx, w, h, dpr) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#B8BCC4'); g.addColorStop(0.3, '#ECEEF2'); g.addColorStop(0.55, '#C4C8D0');
  g.addColorStop(0.78, '#F3F4F7'); g.addColorStop(1, '#AEB3BC');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // satinatura
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.22})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 6 * dpr * Math.random(), dpr);
  }
  // etichetta centrale
  ctx.fillStyle = '#1C1C1E';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${26 * dpr}px -apple-system, system-ui, sans-serif`;
  ctx.fillText('Gratta qui', w / 2, h / 2 - 12 * dpr);
  ctx.font = `400 ${15 * dpr}px -apple-system, system-ui, sans-serif`;
  ctx.fillText('Scopri chi hai pescato', w / 2, h / 2 + 20 * dpr);
}
