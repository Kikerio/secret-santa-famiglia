import 'server-only';
import { adminClient } from './server';
import { inferRelations } from './relations';

const NO_TABLE = ['PGRST205', '42P01'];

/**
 * Relazioni scritte a mano + dedotte. Senza la migrazione 002 restano solo quelle a mano.
 * In caso di altri errori si ferma: meglio non estrarre che estrarre ignorando le esclusioni.
 */
export async function loadRelations() {
  const sb = adminClient();
  const [rels, blocks] = await Promise.all([
    sb.from('relationships').select('user_id, other_id, rel_type'),
    sb.from('relationship_blocks').select('user_a, user_b'),
  ]);
  if (rels.error) throw new Error('Relazioni non leggibili');
  if (blocks.error && !NO_TABLE.includes(blocks.error.code)) throw new Error('Relazioni non leggibili');
  const supported = !blocks.error;
  const manual = rels.data || [];
  const all = supported ? inferRelations(manual, blocks.data || []) : manual.map((r) => ({ ...r, auto: false }));
  return { supported, manual, all };
}
