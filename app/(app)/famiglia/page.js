'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { getSupabase } from '@/lib/supabaseClient';
import { Avatar, Spinner, Sheet, Switch, useToast } from '@/components/UI';
import { Ico } from '@/components/Icons';
import { useRelations } from '@/components/useRelations';
import { REL_TYPES, REL_LABEL } from '@/lib/relations';

const flat = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function Family() {
  const { profile } = useAuth();
  const toast = useToast();
  const rel = useRelations();
  const [rows, setRows] = useState(null);
  const [groups, setGroups] = useState(null); // null = sottofamiglie non ancora attive
  const [links, setLinks] = useState([]);
  const [q, setQ] = useState('');
  const [managing, setManaging] = useState(false);
  const [person, setPerson] = useState(null);
  const [newName, setNewName] = useState('');

  const loadGroups = useCallback(async () => {
    const sb = getSupabase();
    const [g, m] = await Promise.all([
      sb.from('family_groups').select('id, name, created_by').order('name'),
      sb.from('family_group_members').select('group_id, user_id'),
    ]);
    if (g.error || m.error) return setGroups(null);
    setGroups(g.data || []); setLinks(m.data || []);
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    Promise.all([
      sb.from('profiles').select('id, display_name, avatar_url, participates').order('display_name'),
      sb.from('wishlist_items').select('*'),
    ]).then(([{ data: p }, { data: w }]) => {
      const count = {}; const top = {}; const cash = {};
      for (const i of w || []) {
        if (i.kind === 'cash') { cash[i.owner_id] = i.cash_only ? 'only' : 'yes'; continue; }
        count[i.owner_id] = (count[i.owner_id] || 0) + 1;
        if (i.is_top) top[i.owner_id] = true;
      }
      setRows((p || []).filter((x) => x.id !== profile.id).map((x) => ({ ...x, n: count[x.id] || 0, top: top[x.id], cash: cash[x.id] })));
    });
    loadGroups();
  }, [profile.id, loadGroups]);

  const inGroup = (groupId, userId) => links.some((l) => l.group_id === groupId && l.user_id === userId);

  async function setMember(groupId, userId, on) {
    const t = getSupabase().from('family_group_members');
    const { error } = on ? await t.insert({ group_id: groupId, user_id: userId }) : await t.delete().eq('group_id', groupId).eq('user_id', userId);
    if (error) toast('Non salvato, riprova');
    await loadGroups();
  }
  async function createGroup(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const sb = getSupabase();
    const { data, error } = await sb.from('family_groups').insert({ name }).select('id').single();
    if (error) return toast(error.code === '23505' ? 'Questa famiglia esiste già' : 'Non creata, riprova');
    await sb.from('family_group_members').insert({ group_id: data.id, user_id: profile.id });
    setNewName(''); toast('Famiglia creata ✓'); await loadGroups();
  }
  async function deleteGroup(g) {
    if (!confirm(`Eliminare “${g.name}”? Le persone restano, sparisce solo il gruppo.`)) return;
    const { error } = await getSupabase().from('family_groups').delete().eq('id', g.id);
    if (error) toast('Non eliminata, riprova');
    await loadGroups();
  }

  if (!rows) return <Spinner />;

  const found = rows.filter((m) => flat(m.display_name).includes(flat(q.trim())));
  let sections = [{ id: 'all', title: null, members: found }];
  if (groups?.length) {
    sections = groups.map((g) => ({ id: g.id, title: g.name, members: found.filter((m) => inGroup(g.id, m.id)) }));
    sections.push({ id: 'others', title: 'Partner e altri', members: found.filter((m) => !links.some((l) => l.user_id === m.id)) });
    sections = sections.filter((s) => s.members.length);
  }
  const mineNames = (groups || []).filter((g) => inGroup(g.id, profile.id)).map((g) => g.name);
  const current = person && rel.data?.mine[person.id];

  const row = (m) => {
    const r = rel.data?.mine[m.id];
    return (
      <li key={m.id}>
        <Link href={`/famiglia/${m.id}`} className="member">
          <Avatar src={m.avatar_url} name={m.display_name} size={48} />
          <div className="grow">
            <b>{m.display_name}</b>
            <div className="small muted">{m.cash === 'only' ? 'Preferisce contanti' : m.n === 0 ? 'Lista ancora vuota' : `${m.n} ${m.n === 1 ? 'desiderio' : 'desideri'}`}{m.top ? ' · top' : ''}{m.cash === 'yes' ? ' · contanti' : ''}</div>
          </div>
          {m.n > 0 || m.cash ? <span className="badge green">Pronta</span> : <span className="badge ice">In attesa</span>}
          <Ico.chevron className="chev" />
        </Link>
        {rel.data && (
          <button type="button" className="rel-line" onClick={() => setPerson(m)} aria-label={r ? `${m.display_name}: ${REL_LABEL[r.rel_type]}. Modifica il legame` : `Indica chi è ${m.display_name} per te`}>
            <span className={r ? 'rel-name' : 'rel-name none'}>{r ? REL_LABEL[r.rel_type] : 'Chi è per te?'}</span>
            {r?.auto && <span className="auto-tag">Aggiunta in automatico</span>}
            <Ico.edit width={18} height={18} />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="stack">
      <div className="page-head"><div><h1>Famiglia</h1><p className="sub">Sbircia le liste e prenota un regalo</p></div></div>
      {rows.length === 0 ? (
        <div className="glass card muted">Nessun altro familiare registrato per ora. Condividi il link dell’app e il codice famiglia!</div>
      ) : (
        <>
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome" aria-label="Cerca per nome" enterKeyHint="search" />
          {groups && (
            <button type="button" className="glass card sm row groups-btn" onClick={() => setManaging(true)}>
              <span className="grow"><b>Le mie famiglie</b><span className="small muted">{mineNames.length ? mineNames.join(', ') : 'Indica a quale appartieni'}</span></span>
              <Ico.chevron className="chev" />
            </button>
          )}
          {found.length === 0 && <p className="muted center">Nessuno con questo nome.</p>}
          {sections.map((s) => (
            s.title ? (
              <details key={s.id} className="glass card family-drop" open={!!q.trim()}>
                <summary><span className="grow"><b>{s.title}</b></span><span className="small muted">{s.members.length} {s.members.length === 1 ? 'persona' : 'persone'}</span></summary>
                <ul className="group family-list">{s.members.map(row)}</ul>
              </details>
            ) : (
              <section key={s.id} aria-label="Familiari"><ul className="glass group">{s.members.map(row)}</ul></section>
            )
          ))}
        </>
      )}

      <Sheet open={managing} onClose={() => setManaging(false)} title="Le mie famiglie">
        <div className="stack">
          <p className="small muted">Puoi far parte di più famiglie.</p>
          {groups?.length > 0 && (
            <div className="glass card sm list">
              {groups.map((g) => (
                <div className="list-row" key={g.id}>
                  <span className="grow"><b>{g.name}</b></span>
                  {(g.created_by === profile.id || profile.is_admin) && <button type="button" className="btn ghost icon" onClick={() => deleteGroup(g)} aria-label={`Elimina ${g.name}`}><Ico.trash width={20} height={20} /></button>}
                  <Switch checked={inGroup(g.id, profile.id)} onChange={(v) => setMember(g.id, profile.id, v)} label={`Faccio parte di ${g.name}`} />
                </div>
              ))}
            </div>
          )}
          <form className="stack" onSubmit={createGroup}>
            <div className="field"><label htmlFor="ng">Nuova famiglia</label><input id="ng" className="input" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder="es. Famiglia Fernandes" /></div>
            <div className="sheet-actions"><button className="btn primary block" disabled={!newName.trim()}>Crea famiglia</button></div>
          </form>
        </div>
      </Sheet>

      <Sheet open={!!person} onClose={() => setPerson(null)} title={person ? person.display_name : ''}>
        <div className="stack">
          <div className="field">
            <label htmlFor="prel">Chi è per te?</label>
            <select id="prel" className="select" value={current?.rel_type || ''} onChange={(e) => rel.set(person.id, e.target.value)}>
              <option value="">— Scegli —</option>
              {REL_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            {current?.auto && <span className="auto-tag">Aggiunta in automatico</span>}
          </div>
          {current && <button type="button" className="btn ghost block" onClick={() => (rel.data.supported ? rel.remove(person.id) : rel.set(person.id, ''))}><Ico.trash width={20} height={20} /> Elimina questo legame</button>}
          {profile.is_admin && groups?.length > 0 && person && (
            <>
              <h3>Le sue famiglie (organizzatore)</h3>
              <div className="glass card sm list">
                {groups.map((g) => (
                  <div className="list-row" key={g.id}>
                    <span className="grow">{g.name}</span>
                    <Switch checked={inGroup(g.id, person.id)} onChange={(v) => setMember(g.id, person.id, v)} label={`${person.display_name} fa parte di ${g.name}`} />
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="sheet-actions"><button type="button" className="btn primary block" onClick={() => setPerson(null)}>Fatto</button></div>
        </div>
      </Sheet>
    </div>
  );
}
