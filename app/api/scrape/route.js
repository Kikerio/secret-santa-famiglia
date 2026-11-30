export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
import { json, requireUser } from '@/lib/server';
import { safeGet, parseHttpUrl } from '@/lib/safeFetch';
import { readPage, storeFromHost, titleFromUrl } from '@/lib/product';
import { storeImageFromUrl } from '@/lib/images';

/** Legge l'anteprima di un link. Non risponde mai con un errore: al massimo si completa a mano. */
export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  const { url } = await req.json().catch(() => ({}));
  const raw = String(url || '').trim();
  // accetta anche "www.negozio.ch/…" e il testo condiviso che contiene un link
  const found = raw.match(/https?:\/\/\S+/i)?.[0] || (/^[\w-]+(\.[\w-]+)+\//.test(raw) ? `https://${raw}` : raw);
  const u = parseHttpUrl(found);
  if (!u) return json({ ok: false, invalid: true, message: 'Questo non sembra un link. Copialo di nuovo dal negozio.' });

  if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && /^\/(search|shopping)/.test(u.pathname))
    return json({ ok: false, invalid: true, message: 'Questo è un link di Google. Apri il regalo nel sito del negozio e copia quel link.' });

  const fallback = { ok: false, blocked: true, url: u.toString(), store: storeFromHost(u.hostname), title: titleFromUrl(u), image_url: null, price_chf: null };
  if (/(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+)$/i.test(u.hostname)) return json(fallback);
  try {
    const r = await safeGet(u.toString());
    if (!r.body) return json(fallback);
    const page = readPage(r.body.toString('utf8'), new URL(r.url));
    if (!page.ok) return json(fallback);
    const image = page.image_url ? (await storeImageFromUrl(profile.id, page.image_url)) || page.image_url : null;
    return json({ ok: true, url: u.toString(), title: page.title, image_url: image, store: page.store, price_chf: page.price_chf });
  } catch {
    return json(fallback);
  }
}
