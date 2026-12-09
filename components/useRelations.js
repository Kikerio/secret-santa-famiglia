'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/supabaseClient';
import { useToast } from './UI';

/** Le mie relazioni, scritte a mano o aggiunte in automatico. */
export function useRelations() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const apply = (r) => setData({ supported: !!r.supported, mine: Object.fromEntries((r.mine || []).map((x) => [x.other_id, x])), byOthers: r.byOthers || [] });
  // etichetta da mostrare: il nome personalizzato, altrimenti quello standard

  useEffect(() => {
    api('/api/relations').then(apply).catch((e) => { toast(e.message); apply({}); });
  }, [toast]);

  const send = useCallback(async (body, ok = 'Salvato ✓') => {
    try { apply(await api('/api/relations', { method: 'POST', body })); toast(ok); }
    catch (e) { toast(e.message); }
  }, [toast]);

  return {
    data,
    set: (otherId, type, custom_label) => send({ other_id: otherId, rel_type: type, custom_label: custom_label || '' }),
    remove: (otherId) => send({ other_id: otherId, action: 'delete' }, 'Relazione eliminata'),
  };
}
