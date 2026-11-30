'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabaseClient';
import { useAuth } from './AuthProvider';
import { Avatar, Spinner } from './UI';
import { Ico } from './Icons';
import { useRelations } from './useRelations';
import { REL_TYPES, REL_LABEL } from '@/lib/relations';

/** "Chi è per te?" — un legame per ogni familiare; il resto si deduce da solo. */
export default function RelationsEditor() {
  const { profile } = useAuth();
  const rel = useRelations();
  const [members, setMembers] = useState(null);

  useEffect(() => {
    getSupabase().from('profiles').select('id, display_name, avatar_url').neq('id', profile.id).order('display_name')
      .then(({ data }) => setMembers(data || []));
  }, [profile.id]);

  if (!members || !rel.data) return <Spinner />;
  const name = Object.fromEntries(members.map((m) => [m.id, m.display_name]));
  // chi mi ha indicato, quando io non ho ancora un legame con quella persona
  const others = rel.data.byOthers.filter((r) => !rel.data.mine[r.user_id]);

  return (
    <div className="stack">
      {members.length === 0 && <div className="glass card small muted">Ancora nessun altro familiare registrato. Torna qui quando arrivano gli altri!</div>}
      {rel.data.supported && members.length > 0 && <p className="small muted">Indica i legami che conosci: quelli collegati si aggiungono da soli. Puoi correggerli o eliminarli.</p>}
      <div className="glass card sm list">
        {members.map((m) => {
          const r = rel.data.mine[m.id];
          return (
            <div className="list-row rel-row" key={m.id}>
              <Avatar src={m.avatar_url} name={m.display_name} size={44} />
              <label className="grow" htmlFor={`rel-${m.id}`} style={{ fontWeight: 650 }}>{m.display_name}</label>
              <select id={`rel-${m.id}`} className="select" value={r?.rel_type || ''} onChange={(e) => rel.set(m.id, e.target.value)}>
                <option value="">— Scegli —</option>
                {REL_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              {r?.auto && (
                <div className="rel-auto">
                  <span className="auto-tag">Aggiunta in automatico</span>
                  <button type="button" className="btn ghost sm" onClick={() => rel.remove(m.id)} aria-label={`Elimina il legame con ${m.display_name}`}><Ico.x width={18} height={18} /> Elimina</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {others.length > 0 && (
        <div className="glass card sm">
          <h3 style={{ marginBottom: 6 }}>Ti hanno indicato</h3>
          <p className="small muted">
            {others.map((r, i) => (
              <span key={r.user_id}>{i > 0 && ', '}<b style={{ color: 'var(--ink)' }}>{name[r.user_id] || 'Qualcuno'}</b> ({REL_LABEL[r.rel_type]?.toLowerCase()})</span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
