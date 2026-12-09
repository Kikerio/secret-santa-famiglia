'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import { getSupabase } from '@/lib/supabaseClient';
import { DETAIL_FIELDS } from './Wishlist';

/**
 * Banner fisso in alto: 1/2 identikit, 2/2 almeno 3 idee regalo.
 * Sparisce da solo quando sono completati entrambi.
 */
/** Stato di completamento del profilo: identikit + almeno 3 idee regalo. null mentre carica. */
export function useProfileCompletion(profileId) {
  const [state, setState] = useState(null); // { identikit, ideas }

  useEffect(() => {
    const sb = getSupabase();
    Promise.all([
      sb.from('profile_details').select('*').eq('user_id', profileId).maybeSingle(),
      sb.from('wishlist_items').select('kind').eq('owner_id', profileId),
    ]).then(([{ data: d }, { data: w }]) => {
      const identikit = !!d && DETAIL_FIELDS.some((f) => (d[f.k] || '').toString().trim());
      const ideas = (w || []).filter((i) => i.kind !== 'cash').length;
      setState({ identikit, ideas: ideas >= 3 });
    }).catch(() => setState({ identikit: true, ideas: true }));
  }, [profileId]);

  if (!state) return null;
  const done = (state.identikit ? 1 : 0) + (state.ideas ? 1 : 0);
  return { identikit: state.identikit, ideas: state.ideas, done, complete: done === 2 };
}

/**
 * Banner fisso in alto: 1/2 identikit, 2/2 almeno 3 idee regalo.
 * Sparisce da solo quando sono completati entrambi.
 */
export default function SetupBanner() {
  const { profile } = useAuth();
  const st = useProfileCompletion(profile.id);
  if (!st || st.complete) return null;
  const { identikit, ideas, done } = st;
  return (
    <Link href="/desideri" className="glass strong setup-banner" aria-label={`Completa il profilo, ${done} di 2`}>
      <div className="grow">
        <b>Completa il tuo profilo · {done}/2</b>
        <div className="small muted">
          {!identikit ? '1. Compila l’identikit (taglie, gusti)' : ''}
          {!identikit && !ideas ? ' · ' : ''}
          {!ideas ? '2. Inserisci almeno 3 idee regalo' : ''}
        </div>
      </div>
      <span className="setup-count" aria-hidden="true">{done}/2</span>
    </Link>
  );
}
