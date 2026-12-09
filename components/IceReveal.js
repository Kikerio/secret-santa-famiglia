'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Avatar } from './UI';
import { Ico } from './Icons';
import { celebrate } from '@/lib/celebrate';

// Strati: ghiaccio (canvas) → lettera sigillata → lettera aperta → foglio con il nome.
// Crepe disegnate con diramazioni casuali; suono sintetizzato con Web Audio (nessun file esterno).

const HITS_TO_SHATTER = 9;

let audioCtx = null;
let noiseCache = null;
function getAudio() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
// Un unico buffer di rumore riusato, creato una volta sola.
function noise(c) {
  if (!noiseCache || noiseCache.sampleRate !== c.sampleRate) {
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache = b;
  }
  return noiseCache;
}
function rnd(a, b) { return a + Math.random() * (b - a); }

// 1) Schianto netto: rumore filtrato in banda stretta + tic acuto.
function sharpCrack(vol = 1, delay = 0) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  const s1 = c.createBufferSource(); s1.buffer = noise(c);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(1800, 4200); bp.Q.value = rnd(1.2, 2.2);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * vol, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.12, 0.2));
  s1.connect(bp); bp.connect(g); g.connect(c.destination); s1.start(t, Math.random() * 0.5, 0.3);
}
// 2) Crepitio: tanti piccoli scricchiolii ravvicinati, come la crepa che si allarga.
function crepitio(vol = 1, delay = 0) {
  const c = getAudio(); if (!c) return;
  const n = 7 + ((Math.random() * 8) | 0);
  let t = c.currentTime + delay;
  for (let i = 0; i < n; i++) {
    const s1 = c.createBufferSource(); s1.buffer = noise(c);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = rnd(2500, 6000);
    const g = c.createGain(); const amp = vol * rnd(0.25, 0.7) * (1 - i / (n + 4));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.02, 0.05));
    s1.connect(hp); hp.connect(g); g.connect(c.destination); s1.start(t, Math.random() * 0.5, 0.06);
    t += rnd(0.022, 0.09);
  }
}
// 3) Boato profondo: il ghiaccio che cede sotto, con un gemito in discesa.
function rumble(vol = 1, delay = 0) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(rnd(95, 115), t); o.frequency.exponentialRampToValueAtTime(rnd(38, 50), t + 0.75);
  const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.55 * vol, t + 0.02);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.95);
  const s1 = c.createBufferSource(); s1.buffer = noise(c);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
  const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.7 * vol, t + 0.01);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  s1.connect(lp); lp.connect(ng); ng.connect(c.destination); s1.start(t, Math.random() * 0.5, 0.7);
}
// Scintilla di vetro (cocci che tintinnano): ping acuto e breve.
function glassPing(freq, vol = 0.5, delay = 0) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07 * vol, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.25, 0.4));
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.45);
}

// Colpo sul ghiaccio: sceglie a caso tra tre tipi, più il crepitio della crepa che si allarga.
function hitSound() {
  const r = Math.random();
  if (r < 0.38) { sharpCrack(1); crepitio(0.5, 0.05); }
  else if (r < 0.7) { crepitio(0.9); sharpCrack(0.45, 0.12); }
  else { rumble(0.8); sharpCrack(0.7, 0.05); crepitio(0.35, 0.18); }
}
// Frantumazione: boato, molti schianti, cocci che tintinnano.
function shatterSound() {
  rumble(1.1);
  for (let i = 0; i < 6; i++) sharpCrack(0.8 + Math.random() * 0.5, 0.05 + i * rnd(0.05, 0.09));
  crepitio(0.8, 0.2);
  for (let i = 0; i < 7; i++) glassPing(rnd(2600, 5600), rnd(0.5, 1), 0.3 + i * rnd(0.06, 0.14));
}
// Campanelle di Natale: arpeggio di campane con armonici, poi l'accordo finale.
function bell(freq, vol = 1, delay = 0, decay = 1.6) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  [[1, 1], [2.01, 0.42], [2.76, 0.22], [5.4, 0.09]].forEach(([k, a], i) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq * k;
    const g = c.createGain();
    const d = decay / (1 + i * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * vol * a, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.05);
  });
}
// Rivelazione: campanelline in salita e un accordo festoso.
function revealSound() {
  const notes = [659.25, 783.99, 987.77, 1318.5, 1567.98];
  notes.forEach((f, i) => bell(f, 1, i * 0.13, 1.4));
  [1318.5, 1567.98, 1975.5].forEach((f) => bell(f, 0.9, 0.85, 2.6));
  for (let i = 0; i < 6; i++) glassPing(rnd(2400, 4200), 0.5, 0.9 + i * 0.09);
}
// Apertura della busta: fruscio di carta.
function paperSound() {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime;
  const s1 = c.createBufferSource(); s1.buffer = noise(c);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.7;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  s1.connect(bp); bp.connect(g); g.connect(c.destination); s1.start(t, Math.random() * 0.5, 0.9);
}

// Superficie di ghiaccio: venature, bolle, brina, sfumature di profondità.
function paintIce(c, W, H) {
  const g = c.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, '#e6f8ff'); g.addColorStop(0.3, '#a6e0f4'); g.addColorStop(0.65, '#5fbde0'); g.addColorStop(1, '#2b7fb2');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // profondità: macchie più chiare e più scure, sfumate
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * W, y = Math.random() * H, r = 60 + Math.random() * 200;
    const rg = c.createRadialGradient(x, y, 0, x, y, r);
    const light = Math.random() < 0.5;
    rg.addColorStop(0, light ? 'rgba(255,255,255,0.22)' : 'rgba(20,90,140,0.14)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // spessore del ghiaccio: bordi più scuri e gelati verso l'interno
  const edge = (x0, y0, x1, y1, col0, col1) => {
    const eg = c.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, col0); eg.addColorStop(1, col1); c.fillStyle = eg; c.fillRect(0, 0, W, H);
  };
  const band = Math.min(W, H) * 0.22;
  const top = c.createLinearGradient(0, 0, 0, band); top.addColorStop(0, 'rgba(255,255,255,0.3)'); top.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = top; c.fillRect(0, 0, W, band);
  const bot = c.createLinearGradient(0, H - band, 0, H); bot.addColorStop(0, 'rgba(6,58,92,0)'); bot.addColorStop(1, 'rgba(6,58,92,0.42)');
  c.fillStyle = bot; c.fillRect(0, H - band, W, band);
  const lft = c.createLinearGradient(0, 0, band * 0.7, 0); lft.addColorStop(0, 'rgba(255,255,255,0.35)'); lft.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = lft; c.fillRect(0, 0, band, H);
  const rgt = c.createLinearGradient(W, 0, W - band * 0.7, 0); rgt.addColorStop(0, 'rgba(6,58,92,0.3)'); rgt.addColorStop(1, 'rgba(6,58,92,0)');
  c.fillStyle = rgt; c.fillRect(W - band, 0, band, H);
  // venature interne
  for (let i = 0; i < 46; i++) {
    let x = Math.random() * W, y = Math.random() * H, ang = Math.random() * Math.PI * 2;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 6; k++) { ang += (Math.random() - 0.5) * 0.5; x += Math.cos(ang) * 30; y += Math.sin(ang) * 30; c.lineTo(x, y); }
    c.strokeStyle = `rgba(255,255,255,${(0.08 + Math.random() * 0.14).toFixed(2)})`; c.lineWidth = 0.6 + Math.random() * 0.8; c.stroke();
  }
  // brina fine
  const dots = Math.min(1600, Math.floor((W * H) / 600));
  for (let i = 0; i < dots; i++) {
    c.fillStyle = `rgba(255,255,255,${(0.1 + Math.random() * 0.45).toFixed(2)})`;
    c.fillRect(Math.random() * W, Math.random() * H, 0.6 + Math.random() * 1.4, 0.6 + Math.random() * 1.4);
  }
  // bolle d'aria con riflesso
  for (let i = 0; i < 44; i++) {
    const x = Math.random() * W, y = Math.random() * H, r = 1.5 + Math.random() * 6;
    c.strokeStyle = 'rgba(255,255,255,0.32)'; c.lineWidth = 0.8;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); c.fill();
  }
  // caustiche: macchie di luce morbida che attraversano il ghiaccio
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * W, y = Math.random() * H, r = 40 + Math.random() * 90;
    const cg = c.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, 'rgba(255,255,255,0.3)'); cg.addColorStop(0.6, 'rgba(255,255,255,0.05)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = cg; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // riflessi di vetro: bande lucide diagonali, come una superficie trasparente
  for (let i = 0; i < 3; i++) {
    const x0 = W * (0.1 + i * 0.35);
    const gb = c.createLinearGradient(x0, 0, x0 + W * 0.28, H);
    gb.addColorStop(0, 'rgba(255,255,255,0)'); gb.addColorStop(0.5, 'rgba(255,255,255,0.14)'); gb.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gb; c.fillRect(0, 0, W, H);
  }
  // riflesso diagonale della luce
  const sh = c.createLinearGradient(0, 0, W, H * 0.8);
  sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)');
  sh.addColorStop(0.55, 'rgba(255,255,255,0.2)'); sh.addColorStop(0.62, 'rgba(255,255,255,0)');
  c.fillStyle = sh; c.fillRect(0, 0, W, H);
  // bordi scuri verso il fondo, come lo spessore del ghiaccio
  const e = c.createLinearGradient(0, 0, 0, H);
  e.addColorStop(0, 'rgba(10,80,110,0.2)'); e.addColorStop(0.12, 'rgba(10,80,110,0)');
  e.addColorStop(0.88, 'rgba(10,80,110,0)'); e.addColorStop(1, 'rgba(10,80,110,0.28)');
  c.fillStyle = e; c.fillRect(0, 0, W, H);
}

// Crepe: ramo che avanza a zig-zag e, ogni tanto, si divide in rami più piccoli.
function walk(x, y, a, steps, depth, out) {
  const pts = [[x, y]];
  let px = x, py = y, ang = a;
  for (let s = 0; s < steps; s++) {
    ang += (Math.random() - 0.5) * 0.6;
    const L = 9 + Math.random() * 15;
    px += Math.cos(ang) * L; py += Math.sin(ang) * L;
    pts.push([px, py]);
    if (depth < 2 && s > 1 && Math.random() < 0.22) {
      walk(px, py, ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.7), 3 + ((Math.random() * 4) | 0), depth + 1, out);
    }
  }
  out.push(pts);
  return out;
}
function genCrack(x, y) {
  const out = [];
  const n = 6 + ((Math.random() * 4) | 0);
  for (let i = 0; i < n; i++) walk(x, y, Math.random() * Math.PI * 2, 7 + ((Math.random() * 9) | 0), 0, out);
  return out;
}
function drawCrack(c, lines) {
  const path = (l) => { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  lines.forEach((l) => { path(l); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3.2; c.stroke(); });
  lines.forEach((l) => { path(l); c.strokeStyle = 'rgba(18,96,134,0.6)'; c.lineWidth = 1.2; c.stroke(); });
  lines.forEach((l) => { c.save(); c.translate(0.5, 0.6); path(l); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.6; c.stroke(); c.restore(); });
}

const SEAL_STAR = 'M12 2.6l2.7 5.9 6.4.7-4.8 4.3 1.4 6.4L12 16.7 6.3 19.9l1.4-6.4-4.8-4.3 6.4-.7z';

export default function IceReveal({ name, avatarUrl, label = 'Devi fare il regalo a', startAt = 'ice', backHref, note }) {
  const screenRef = useRef(null);
  const canvasRef = useRef(null);
  const s = useRef({ phase: startAt === 'letter' ? 'letter' : 'ice', hits: 0, down: false, lastPt: null, raf: 0, W: 0, H: 0, dpr: 1, tex: null, tctx: null });
  const [phase, setPhase] = useState(s.current.phase);
  const [opened, setOpened] = useState(false);
  const [tilt, setTilt] = useState([0, 0]);

  function drawMain() {
    const st = s.current; const cv = canvasRef.current;
    if (!cv || !st.tex) return;
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    c.drawImage(st.tex, 0, 0, st.W, st.H);
  }

  useEffect(() => {
    const screen = screenRef.current; const cv = canvasRef.current;
    if (!screen || !cv) return undefined;
    const W = screen.clientWidth, H = screen.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    const tex = document.createElement('canvas');
    tex.width = W * dpr; tex.height = H * dpr;
    const tctx = tex.getContext('2d'); tctx.scale(dpr, dpr);
    paintIce(tctx, W, H);
    Object.assign(s.current, { W, H, dpr, tex, tctx });
    drawMain();
    const st = s.current;
    return () => cancelAnimationFrame(st.raf);
  }, []);

  function setP(p) { s.current.phase = p; setPhase(p); }

  function addCrack(x, y) {
    const st = s.current;
    if (st.phase !== 'ice') return;
    drawCrack(st.tctx, genCrack(x, y));
    st.hits += 1;
    hitSound();
    drawMain();
    if (st.hits >= HITS_TO_SHATTER) shatter(x, y);
  }

  function shatter(cx, cy) {
    const st = s.current;
    setP('shatter');
    shatterSound();
    const { W, H, dpr, tex } = st;
    const cv = canvasRef.current; const c = cv.getContext('2d');
    const maxR = Math.max(W, H) * 0.7;
    const N = 13 + ((Math.random() * 5) | 0);
    const angs = Array.from({ length: N }, () => Math.random() * Math.PI * 2).sort((a, b) => a - b);
    const shards = [];
    const rr = (base, spread) => maxR * (base + Math.random() * spread);
    for (let i = 0; i < N; i++) {
      const a0 = angs[i], a1 = i === N - 1 ? angs[0] + Math.PI * 2 : angs[i + 1];
      const mid = (a0 + a1) / 2, d = (a1 - a0) / 3;
      const p = [[cx, cy],
        [cx + Math.cos(a0) * rr(0.12, 0.3), cy + Math.sin(a0) * rr(0.12, 0.3)],
        [cx + Math.cos(a0 + d) * rr(0.2, 0.4), cy + Math.sin(a0 + d) * rr(0.2, 0.4)],
        [cx + Math.cos(mid) * rr(0.3, 0.45), cy + Math.sin(mid) * rr(0.3, 0.45)],
        [cx + Math.cos(a1) * rr(0.12, 0.3), cy + Math.sin(a1) * rr(0.12, 0.3)]];
      const gx = p.reduce((t, q) => t + q[0], 0) / p.length, gy = p.reduce((t, q) => t + q[1], 0) / p.length;
      shards.push({
        pts: p, cx: gx, cy: gy, ox: 0, oy: 0, rot: 0,
        vx: Math.cos(mid) * (1.5 + Math.random() * 3), vy: Math.sin(mid) * (1.5 + Math.random() * 3) - 3.5,
        vr: (Math.random() - 0.5) * 0.12,
      });
    }
    let frames = 0;
    const step = () => {
      frames += 1;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      let alive = false;
      for (const sh of shards) {
        sh.vy += 0.3; sh.ox += sh.vx; sh.oy += sh.vy; sh.rot += sh.vr;
        if (sh.oy + sh.cy < H + 160) alive = true;
        c.save();
        c.translate(sh.ox + sh.cx, sh.oy + sh.cy); c.rotate(sh.rot); c.translate(-sh.cx, -sh.cy);
        c.beginPath(); sh.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
        c.shadowColor = 'rgba(0,40,70,0.35)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.4; c.stroke();
        c.clip();
        c.shadowColor = 'transparent';
        c.drawImage(tex, 0, 0, W, H);
        // effetto vetro: luce sul bordo e riflesso diagonale dentro al frammento
        const gl = c.createLinearGradient(sh.cx - 60, sh.cy - 60, sh.cx + 60, sh.cy + 60);
        gl.addColorStop(0, 'rgba(255,255,255,0.38)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,60,90,0.16)');
        c.fillStyle = gl; c.fill();
        // bisello: luce sul bordo alto-sinistra, ombra su quello basso-destra
        c.lineJoin = 'round';
        c.save(); c.translate(-1.2, -1.2); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.2; c.stroke(); c.restore();
        c.save(); c.translate(1.4, 1.6); c.strokeStyle = 'rgba(0,50,80,0.45)'; c.lineWidth = 2; c.stroke(); c.restore();
        c.restore();
      }
      if (alive && frames < 280) { st.raf = requestAnimationFrame(step); }
      else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); setP('letter'); }
    };
    st.raf = requestAnimationFrame(step);
  }

  function pt(e) { const r = e.currentTarget.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  function openLetter() {
    if (s.current.phase !== 'letter') return;
    setP('opening');
    setOpened(true);
    paperSound();
    setTimeout(() => { setP('sheet'); revealSound(); celebrate(); }, 1000);
  }

  const iceOn = phase === 'ice' || phase === 'shatter';
  return (
    <div className="ice-screen" ref={screenRef}
      onPointerMove={(e) => {
        if (s.current.phase === 'ice' || s.current.phase === 'shatter') return;
        const W = screenRef.current.clientWidth, H = screenRef.current.clientHeight;
        setTilt([((e.clientY - H / 2) / H) * -10, ((e.clientX - W / 2) / W) * 12]);
      }}
      onPointerLeave={() => setTilt([0, 0])}>
      {backHref && <Link href={backHref} className="ice-back" aria-label="Torna al pannello"><Ico.back width={22} height={22} /></Link>}
      {note && <p className="ice-note">{note}</p>}
      <div className="ice-stage" style={{ transform: `perspective(1200px) rotateX(${tilt[0]}deg) rotateY(${tilt[1]}deg)` }}>
        <div className={`ice-env ${opened ? 'open' : ''} ${iceOn ? '' : 'enter'}`}>
          <div className="env-back" />
          <div className="env-sheet">
            <p className="env-label">{label}</p>
            <Avatar src={avatarUrl} name={name} size={64} />
            <b className="env-name">{name}</b>
          </div>
          <div className="env-pocket" />
          <div className="env-flap" />
          <button type="button" className="env-seal" onClick={openLetter} aria-label="Apri la lettera" disabled={phase !== 'letter'}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SEAL_STAR} fill="#FFE7A3" stroke="#B88A2E" strokeWidth="0.6" /></svg>
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        className={`ice-canvas ${iceOn ? '' : 'gone'}`}
        role="button"
        tabIndex={0}
        aria-label="Rompi il ghiaccio, colpiscilo più volte"
        onPointerDown={(e) => {
          if (s.current.phase !== 'ice') return;
          getAudio();
          e.currentTarget.setPointerCapture(e.pointerId);
          s.current.down = true;
          const p = pt(e); s.current.lastPt = p; addCrack(p[0], p[1]);
        }}
        onPointerMove={(e) => {
          if (!s.current.down || s.current.phase !== 'ice') return;
          const p = pt(e); const l = s.current.lastPt;
          if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 40) { s.current.lastPt = p; addCrack(p[0], p[1]); }
        }}
        onPointerUp={() => { s.current.down = false; }}
        onPointerCancel={() => { s.current.down = false; }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); getAudio(); const { W, H } = s.current; addCrack(W / 2, H / 2); }
        }}
      />
      {phase === 'ice' && <p className="ice-hint">Colpisci il ghiaccio</p>}
    </div>
  );
}
