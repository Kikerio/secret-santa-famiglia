export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser } from '@/lib/server';
import { loadRelations } from '@/lib/relationsServer';
import { REL_TYPES } from '@/lib/relations';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Le mie relazioni (mai quelle tra altre persone). */
async function mine(me) {
  const { supported, manual, all } = await loadRelations();
  // nome personalizzato: se la migrazione 004 non c'è ancora, la colonna manca e si ignora
  const { data: labels } = await adminClient().from('relationships').select('user_id, other_id, custom_label').eq('user_id', me);
  const label = Object.fromEntries((labels || []).filter((x) => x.custom_label).map((x) => [x.other_id, x.custom_label]));
  return {
    supported,
    mine: all.filter((r) => r.user_id === me).map((r) => ({ other_id: r.other_id, rel_type: r.rel_type, auto: r.auto, custom_label: label[r.other_id] || null })),
    byOthers: manual.filter((r) => r.other_id === me).map((r) => ({ user_id: r.user_id, rel_type: r.rel_type })),
  };
}

export async function GET(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  try { return json(await mine(profile.id)); } catch (e) { return fail(e.message, 500); }
}

/** { other_id, rel_type } salva a mano ('' = togli) · { other_id, action: 'delete' } elimina e non riproporre. */
export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  const b = await req.json().catch(() => ({}));
  const other = String(b.other_id || '');
  if (!UUID.test(other) || other === profile.id) return fail('Persona non valida');
  const type = String(b.rel_type || '');
  if (type && !REL_TYPES.some((t) => t.id === type)) return fail('Legame non valido');
  const custom = type === 'altro' ? String(b.custom_label || '').trim().slice(0, 30) : '';
  const sb = adminClient();
  const [user_a, user_b] = [profile.id, other].sort();
  const own = () => sb.from('relationships').delete().eq('user_id', profile.id).eq('other_id', other);
  let res;
  if (b.action === 'delete') {
    res = await sb.from('relationship_blocks').upsert({ user_a, user_b, created_by: profile.id });
    if (!res.error) res = await own();
  } else if (type) {
    const row = { user_id: profile.id, other_id: other, rel_type: type };
    if (custom) row.custom_label = custom;
    res = await sb.from('relationships').upsert(row);
    if (res.error && type !== 'altro') res = await sb.from('relationships').upsert({ user_id: profile.id, other_id: other, rel_type: type });
    // una scelta fatta a mano riattiva la coppia; senza migrazione 002 la tabella non esiste
    if (!res.error) await sb.from('relationship_blocks').delete().eq('user_a', user_a).eq('user_b', user_b);
  } else res = await own();
  if (res.error) return fail('Non salvato, riprova');
  try { return json(await mine(profile.id)); } catch (e) { return fail(e.message, 500); }
}
