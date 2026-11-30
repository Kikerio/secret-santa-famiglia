export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
import { json, requireUser } from '@/lib/server';
import { pickStore } from '@/lib/product';
import { serpapi, throttled } from '@/lib/serpapi';
import { storeImageFromUrl } from '@/lib/images';

const http = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v : null);

/** Completa il prodotto scelto: link diretto al negozio e foto salvata. */
export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  const b = await req.json().catch(() => ({}));
  const card = b.card || {};
  const item = {
    title: String(card.title || '').slice(0, 160),
    store: card.store ? String(card.store).slice(0, 40) : null,
    price_chf: Number.isFinite(card.price_chf) ? card.price_chf : null,
    url: http(card.url),
    image_url: http(card.thumbnail),
  };
  let direct = false;
  let big = null;
  if (card.token && process.env.SERPAPI_KEY && !throttled(`p:${profile.id}`)) {
    const r = await serpapi({ engine: 'google_immersive_product', page_token: String(card.token) });
    if (r.data) {
      const s = pickStore(r.data, item.store);
      if (s) { direct = true; item.url = s.url; item.store = s.store || item.store; item.price_chf = s.price_chf ?? item.price_chf; }
      big = http(r.data.product_results?.thumbnails?.[0]);
    }
  }
  const stored = (big && (await storeImageFromUrl(profile.id, big))) || (item.image_url && (await storeImageFromUrl(profile.id, item.image_url)));
  item.image_url = stored || item.image_url || big;
  return json({ ok: true, direct, item });
}
