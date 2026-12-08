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
export default function SetupBanner() {
  const { profile } = useAuth();
  const [state, setState] = useState(null); // { identikit, ideas }

  useEffect(() => {
    const sb = getSupabase();
    Promise.all([
      sb.from('profile_details').select('*').eq('user_id', profile.id).maybeSingle(),
      sb.from('wishlist_items').select('kind').eq('owner_id', profile.id),
    ]).then(([{ data: d }, { data: w }]) => {
      const identikit = !!d && DETAIL_FIELDS.some((f) => (d[f.k] || '').toString().trim());
      const ideas = (w || []).filter((i) => i.kind !== 'cash').length;
      setState({ identikit, ideas: ideas >= 3 });
    }).catch(() => setState({ identikit: true, ideas: true }));
  }, [profile.id]);

  if (!state) return null;
  const done = (state.identikit ? 1 : 0) + (state.ideas ? 1 : 0);
  if (done === 2) return null;
  const target = !state.identikit ? '/desideri' : '/desideri';
  return (
    <Link href={target} className="glass strong setup-banner" aria-label={`Completa il profilo, ${done} di 2`}>
      <div className="grow">
        <b>Completa il tuo profilo · {done}/2</b>
        <div className="small muted">
          {!state.identikit ? '1. Compila l’identikit (taglie, gusti)' : ''}
          {!state.identikit && !state.ideas ? ' · ' : ''}
          {!state.ideas ? '2. Inserisci almeno 3 idee regalo' : ''}
        </div>
      </div>
      <span className="setup-count" aria-hidden="true">{done}/2</span>
    </Link>
  );
}
