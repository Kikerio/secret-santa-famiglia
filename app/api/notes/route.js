export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
import { adminClient, json, fail, requireUser } from '@/lib/server';
import { sendPush } from '@/lib/push';

// Messaggio anonimo: al partner di un partecipante, oppure di gruppo.
// Il nome di chi scrive non viene mai salvato in una colonna leggibile.
export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  const { kind, about_id, body } = await req.json().catch(() => ({}));
  const text = String(body || '').trim().slice(0, 500);
  if (!text) return fail('Scrivi un messaggio');
  const sb = adminClient();

  if (kind === 'group') {
    const { error: e } = await sb.from('family_notes').insert({ author_id: profile.id, recipient_id: null, kind: 'group', body: text });
    if (e) return fail('Invio non riuscito');
    // notifica senza nomi, a tutti tranne chi scrive
    const { data: all } = await sb.from('profiles').select('id').neq('id', profile.id);
    for (const p of all || []) sendPush(p.id, { title: 'Messaggio anonimo 💌', body: 'Hai ricevuto un messaggio anonimo.', url: '/desideri', tag: 'family-note' }).catch(() => {});
    return json({ ok: true });
  }
  if (kind === 'partner') {
    if (!about_id) return fail('Scegli una persona');
    const { data: rel } = await sb.from('relationships').select('other_id').eq('user_id', about_id).eq('rel_type', 'partner').maybeSingle();
    if (!rel?.other_id) return fail('Questa persona non ha ancora un partner indicato');
    const { error: e } = await sb.from('family_notes').insert({ author_id: profile.id, recipient_id: rel.other_id, kind: 'partner', body: text });
    if (e) return fail('Invio non riuscito');
    sendPush(rel.other_id, { title: 'Messaggio anonimo 💌', body: 'Hai ricevuto un messaggio anonimo.', url: '/desideri', tag: 'family-note' }).catch(() => {});
    return json({ ok: true });
  }
  return fail('Tipo di messaggio non valido');
}
