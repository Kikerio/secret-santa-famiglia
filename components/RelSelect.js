'use client';
import { useEffect, useState } from 'react';
import { REL_TYPES } from '@/lib/relations';

/** Scelta del legame. Con "Altro" si può scrivere il nome (es. "suocera"). */
export default function RelSelect({ id, rel, onSet }) {
  const [label, setLabel] = useState(rel?.custom_label || '');
  useEffect(() => setLabel(rel?.custom_label || ''), [rel?.custom_label]);
  return (
    <>
      <select id={id} className="select" value={rel?.rel_type || ''} onChange={(e) => onSet(e.target.value, '')}>
        <option value="">— Scegli —</option>
        {REL_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      {rel?.rel_type === 'altro' && (
        <input className="input" aria-label="Come lo chiami? Es. suocera" placeholder="Come lo chiami? Es. suocera" maxLength={30}
          value={label} onChange={(e) => setLabel(e.target.value)}
          onBlur={() => { if (label.trim() !== (rel.custom_label || '')) onSet('altro', label.trim()); }} />
      )}
    </>
  );
}
