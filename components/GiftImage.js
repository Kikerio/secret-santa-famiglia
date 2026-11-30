'use client';
import { useState } from 'react';
import { Ico } from './Icons';

/** Foto di copertina; se manca o non si carica, un segnaposto rosso e verde. Mai un riquadro rotto. */
export default function GiftImage({ src, alt = '' }) {
  const [bad, setBad] = useState(null);
  if (!src || bad === src) return <span className="gift-ph" aria-hidden="true"><Ico.gift width={44} height={44} /></span>;
  return <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(src)} />;
}
