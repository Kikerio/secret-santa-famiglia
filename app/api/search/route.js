export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
import { json, requireUser } from '@/lib/server';
import { mapResults } from '@/lib/product';
import { serpapi, throttled } from '@/lib/serpapi';

export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const q = String(body.q || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (q.length < 2) return json({ ok: false, results: [], message: 'Scrivi almeno due lettere.' });
  if (!process.env.SERPAPI_KEY) return json({ ok: false, configured: false, results: [], message: 'La ricerca non è ancora attiva. Incolla il link del prodotto qui sotto.' });
  if (throttled(profile.id)) return json({ ok: false, results: [], message: 'Hai fatto tante ricerche di seguito: aspetta qualche minuto.' });
  const r = await serpapi({ engine: 'google_shopping', q, gl: 'ch', hl: 'it', google_domain: 'google.ch' });
  if (r.error) return json({ ok: false, results: [], message: r.error });
  const results = mapResults(r.data);
  return json({ ok: true, results, message: results.length ? null : 'Nessun risultato. Prova con altre parole o incolla il link.' });
}
