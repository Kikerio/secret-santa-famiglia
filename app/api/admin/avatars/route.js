export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireAdmin } from '@/lib/server';
import { CHRISTMAS_AVATARS, avatarUrl } from '@/lib/avatars';

// Assegna un avatar di Natale a chi non ha ancora una foto. Non tocca le foto esistenti.
export async function POST(req) {
  const { error } = await requireAdmin(req);
  if (error) return error;
  const sb = adminClient();
  const { data, error: e } = await sb.from('profiles').select('id').is('avatar_url', null);
  if (e) return fail('Lettura non riuscita');
  // Prima migrazione: gli avatar già assegnati puntano al vecchio .svg → nuovo .webp (stesso id).
  const { data: old } = await sb.from('profiles').select('id, avatar_url').like('avatar_url', '/avatars/natale-%.svg');
  for (const p of old || []) {
    await sb.from('profiles').update({ avatar_url: p.avatar_url.replace('.svg', '.webp') }).eq('id', p.id);
  }
  let n = 0;
  for (const p of data || []) {
    const id = CHRISTMAS_AVATARS[Math.floor(Math.random() * CHRISTMAS_AVATARS.length)];
    const { error: u } = await sb.from('profiles').update({ avatar_url: avatarUrl(id) }).eq('id', p.id).is('avatar_url', null);
    if (!u) n++;
  }
  return json({ ok: true, assigned: n });
}
