export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, requireAdmin, activeEvent } from '@/lib/server';
import { excludedPairs } from '@/lib/relations';
import { loadRelations } from '@/lib/relationsServer';

export async function GET(req) {
  const { error } = await requireAdmin(req);
  if (error) return error;
  const sb = adminClient();
  const ev = await activeEvent();
  const [{ data: members }, rels] = await Promise.all([
    sb.from('profiles').select('id, username, display_name, avatar_url, participates, is_admin').order('display_name'),
    loadRelations().catch(() => ({ all: [] })),
  ]);
  const { list } = excludedPairs(rels.all, ev?.exclusion_types || []);
  let drawCount = 0, scratched = 0;
  if (ev) {
    const { data: d } = await sb.from('draws').select('scratched_at').eq('event_id', ev.id);
    drawCount = d?.length || 0;
    scratched = (d || []).filter((x) => x.scratched_at).length;
  }
  // Un codice famiglia troppo facile (o quello d'esempio, che è stato pubblico) va cambiato. Il valore non esce dal server.
  const code = String(process.env.FAMILY_CODE || '').trim().toUpperCase();
  const weakCode = code === 'PANETTONE2026' || (code.length > 0 && code.length < 8);

  // NB: gli abbinamenti NON vengono mai restituiti qui.
  return json({ event: ev, members, exclusions: list, drawCount, scratched, weakCode });
}
