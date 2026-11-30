import 'server-only';
import crypto from 'node:crypto';
import { adminClient } from './server';
import { safeGet } from './safeFetch';

export const BUCKET = 'gifts';
const MAX_IN = 6 * 1024 * 1024;

/** Riconosce il formato dai primi byte (niente SVG o file mascherati). */
function isRaster(b) {
  if (!b || b.length < 12) return false;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true; // jpeg
  if (b.readUInt32BE(0) === 0x89504e47) return true; // png
  const head = b.toString('ascii', 0, 12);
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return true;
  if (head.startsWith('GIF8')) return true;
  return head.slice(4, 8) === 'ftyp' && /avif|avis/.test(head.slice(8));
}

/** Ridimensiona a max 800 px, salva in Supabase e restituisce l'indirizzo pubblico. */
export async function storeImage(userId, buf) {
  if (!isRaster(buf) || buf.length > MAX_IN) throw new Error('Immagine non valida');
  const sharp = (await import('sharp')).default;
  const out = await sharp(buf, { limitInputPixels: 40_000_000 }).rotate()
    .resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).webp({ quality: 82 }).toBuffer();
  const sb = adminClient();
  const path = `${userId}/${crypto.createHash('sha256').update(out).digest('hex').slice(0, 24)}.webp`;
  const upload = () => sb.storage.from(BUCKET).upload(path, out, { contentType: 'image/webp', cacheControl: '31536000', upsert: true });
  let { error } = await upload();
  if (error && /bucket not found/i.test(error.message || '')) {
    await sb.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 2 * 1024 * 1024, allowedMimeTypes: ['image/webp', 'image/jpeg', 'image/png'] });
    ({ error } = await upload());
  }
  if (error) throw new Error('Salvataggio foto non riuscito');
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function isStored(url) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return !!url && !!base && url.startsWith(`${base}/storage/v1/object/public/${BUCKET}/`);
}

/** Copia una foto remota. Se non riesce restituisce null (non blocca mai). */
export async function storeImageFromUrl(userId, url) {
  try {
    if (isStored(url)) return url;
    const r = await safeGet(url, { accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8', maxBytes: MAX_IN, timeout: 6000 });
    if (!r.body || r.truncated) return null;
    return await storeImage(userId, r.body);
  } catch { return null; }
}
