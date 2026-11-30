export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
import { json, fail, requireUser } from '@/lib/server';
import { storeImage, storeImageFromUrl } from '@/lib/images';

/** Foto di copertina: da un file del telefono oppure da un indirizzo. */
export async function POST(req) {
  const { profile, error } = await requireUser(req);
  if (error) return error;
  if ((req.headers.get('content-type') || '').includes('multipart/form-data')) {
    const file = (await req.formData()).get('file');
    if (!file || typeof file === 'string' || !file.size || file.size > 4 * 1024 * 1024) return fail('Foto non valida o troppo pesante');
    try { return json({ ok: true, image_url: await storeImage(profile.id, Buffer.from(await file.arrayBuffer())) }); }
    catch (e) { return fail(e.message); }
  }
  const { url } = await req.json().catch(() => ({}));
  const stored = await storeImageFromUrl(profile.id, url);
  return json({ ok: !!stored, image_url: stored });
}
