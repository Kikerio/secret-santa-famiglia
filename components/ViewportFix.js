'use client';
import { useEffect } from 'react';

const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]):not([type=submit]), textarea';

/**
 * Tiene campi e pulsanti sopra la tastiera del telefono.
 * --vvh / --vvt = area realmente visibile, --kb = spazio occupato dalla tastiera,
 * classe .kb-open = si sta scrivendo (la barra di navigazione si nasconde).
 */
export default function ViewportFix() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const touch = window.matchMedia('(pointer: coarse)');
    let timer;
    function measure() {
      if (!vv) return;
      // Con lo zoom a due dita l'area visibile si riduce senza tastiera: in quel caso non spostiamo nulla.
      const zoomed = vv.scale > 1.01;
      const kb = zoomed ? 0 : Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty('--kb', `${Math.round(kb)}px`);
      if (zoomed) { root.style.removeProperty('--vvh'); root.style.removeProperty('--vvt'); }
      else {
        root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        root.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
      }
    }
    function reveal(el) {
      clearTimeout(timer);
      // attende l'apertura della tastiera, poi porta il campo al centro
      timer = setTimeout(() => { if (document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
    }
    function focusIn(e) {
      if (!touch.matches || !e.target.matches?.(TYPING)) return;
      root.classList.add('kb-open');
      reveal(e.target);
    }
    function focusOut() {
      // piccolo ritardo: permette di toccare "Invia" o passare al campo successivo
      setTimeout(() => { if (!document.activeElement?.matches?.(TYPING)) root.classList.remove('kb-open'); }, 150);
    }
    measure();
    vv?.addEventListener('resize', measure);
    vv?.addEventListener('scroll', measure);
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
    return () => {
      clearTimeout(timer);
      vv?.removeEventListener('resize', measure);
      vv?.removeEventListener('scroll', measure);
      document.removeEventListener('focusin', focusIn);
      document.removeEventListener('focusout', focusOut);
      root.classList.remove('kb-open');
    };
  }, []);
  return null;
}
