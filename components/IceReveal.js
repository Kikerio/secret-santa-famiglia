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
function getAudio() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function noiseBuffer(c, dur) {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
// Scricchiolio secco: rumore filtrato + un tic acuto.
function crackSound(vol = 1, delay = 0) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuffer(c, 0.3);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1600 + Math.random() * 3800; bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * vol, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16 + Math.random() * 0.1);
  s.connect(bp); bp.connect(g); g.connect(c.destination); s.start(t); s.stop(t + 0.3);
  const k = c.createBufferSource(); k.buffer = noiseBuffer(c, 0.04);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
  const kg = c.createGain(); kg.gain.setValueAtTime(0.5 * vol, t); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  k.connect(hp); hp.connect(kg); kg.connect(c.destination); k.start(t); k.stop(t + 0.04);
  if (Math.random() < 0.6) {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2600 + Math.random() * 1800;
    const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.05 * vol, t + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + Math.random() * 0.3);
    o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.85);
  }
}
// Tonfo basso del ghiaccio che cede.
function thumpSound(delay = 0) {
  const c = getAudio(); if (!c) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuffer(c, 0.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const g = c.createGain(); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  s.connect(lp); lp.connect(g); g.connect(c.destination); s.start(t); s.stop(t + 0.5);
}
function shatterSound() {
  for (let i = 0; i < 16; i++) crackSound(0.7 + Math.random() * 0.6, i * 0.03 + Math.random() * 0.05);
  thumpSound(0.02);
}

// Superficie di ghiaccio: venature, bolle, brina, sfumature di profondità.
function paintIce(c, W, H) {
  const g = c.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, '#f4feff'); g.addColorStop(0.35, '#c4f0fb'); g.addColorStop(0.7, '#8ad6ee'); g.addColorStop(1, '#4aa8d2');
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
    crackSound(0.8 + Math.random() * 0.4);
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
        c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.2; c.stroke();
        c.clip();
        c.shadowColor = 'transparent';
        c.drawImage(tex, 0, 0, W, H);
        c.restore();
      }
      if (frames === 12) crackSound(0.3);
      if (frames === 26) crackSound(0.22);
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
    crackSound(0.25);
    setTimeout(() => { setP('sheet'); celebrate(); }, 1000);
  }

  const iceOn = phase === 'ice' || phase === 'shatter';
  return (
    <div className="ice-screen" ref={screenRef}>
      {backHref && <Link href={backHref} className="ice-back" aria-label="Torna al pannello"><Ico.back width={22} height={22} /></Link>}
      {note && <p className="ice-note">{note}</p>}
      <div className="ice-stage">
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
