/** Lettura dei dati di un prodotto: prezzi in CHF e anteprime di pagina. */

export function parsePrice(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[’'\s  ]/g, '').replace(/CHF|SFr\.?|Fr\.?/gi, '').replace(/\.?[–—-]+$/, '');
  // 1.249,90 oppure 1,249.90 → 1249.90
  const m = s.match(/\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/);
  if (!m) return null;
  let t = m[0];
  const dec = t.match(/[.,](\d{1,2})$/);
  t = (dec ? t.slice(0, -dec[0].length) : t).replace(/[.,]/g, '') + (dec ? `.${dec[1]}` : '');
  const n = parseFloat(t);
  return Number.isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
}

export function decodeEntities(s = '') {
  return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ').trim();
}

function meta(html, keys) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${k}["'][^>]*?content=(["'])([\\s\\S]*?)\\1`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=(["'])([^<>]*?)\\1[^>]*(?:property|name|itemprop)=["']${k}["']`, 'i');
    const m = html.match(re1) || html.match(re2);
    if (m && m[2]) return decodeEntities(m[2]);
  }
  return null;
}

function findProduct(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findProduct(n, depth + 1); if (r) return r; } return null; }
  const t = node['@type'];
  if (t === 'Product' || t === 'ProductGroup' || (Array.isArray(t) && t.includes('Product'))) return node;
  return findProduct(node['@graph'] || node.mainEntity, depth + 1);
}

export function storeFromHost(hostname) {
  const part = String(hostname).replace(/^www\./, '').split('.').slice(-2, -1)[0];
  return part ? part.charAt(0).toUpperCase() + part.slice(1) : null;
}

/** Quando il negozio non si lascia leggere, il nome si ricava dal link. */
export function titleFromUrl(u) {
  const parts = u.pathname.split('/').map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const slug = parts.filter((p) => /[a-zà-ü]{3,}[-_+][a-zà-ü0-9]{2,}/i.test(p)).sort((a, b) => b.length - a.length)[0];
  if (!slug) return null;
  const t = slug.replace(/\.(html?|php|aspx)$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+(p?\d{5,}|[a-z]?\d{7,}[a-z]*)$/i, '').trim();
  return t.length > 3 ? (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 160) : null;
}

/** Nome, foto e prezzo dai dati di anteprima della pagina. */
export function readPage(html, pageUrl) {
  let product = null;
  for (const s of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { product = findProduct(JSON.parse(s[1].trim())); if (product) break; } catch {}
  }
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  let image = first(product?.image);
  if (image && typeof image === 'object') image = image.url || image.contentUrl || null;
  const offers = first(product?.offers);
  let price = parsePrice(offers?.price ?? offers?.lowPrice ?? offers?.priceSpecification?.price);
  let currency = offers?.priceCurrency || offers?.priceSpecification?.priceCurrency || null;
  const title = meta(html, ['og:title', 'twitter:title']);
  const name = (product?.name && decodeEntities(product.name)) || title || decodeEntities((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '');
  image = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) || image || null;
  if (price === null) {
    price = parsePrice(meta(html, ['product:price:amount', 'og:price:amount', 'price']));
    currency = currency || meta(html, ['product:price:currency', 'og:price:currency', 'priceCurrency']);
  }
  if (currency && String(currency).toUpperCase() !== 'CHF') price = null;
  if (!currency && !/\.ch$/i.test(pageUrl.hostname)) price = null;
  if (image) { try { image = new URL(decodeEntities(String(image)), pageUrl).toString(); } catch { image = null; } }
  if (image && !/^https?:/i.test(image)) image = null;
  const blocked = !name || /access denied|are you a robot|captcha|just a moment|attention required|forbidden/i.test(name);
  return {
    ok: !blocked,
    title: blocked ? null : name.slice(0, 160),
    image_url: blocked ? null : image,
    price_chf: blocked ? null : price,
    store: (meta(html, ['og:site_name']) || storeFromHost(pageUrl.hostname) || '').slice(0, 40) || null,
  };
}
