import 'server-only';

// La chiave resta solo qui, sul server: non scrivere mai l'indirizzo completo nei log.
export async function serpapi(params) {
  const url = new URL('https://serpapi.com/search.json');
  for (const [k, v] of Object.entries({ ...params, api_key: process.env.SERPAPI_KEY })) url.searchParams.set(k, v);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
    const data = await res.json().catch(() => null);
    if (res.status === 429) return { error: 'Le ricerche gratuite sono finite per ora. Incolla il link del prodotto qui sotto.' };
    if (res.status === 401 || res.status === 403) return { error: 'La chiave della ricerca non è valida. Avvisa l’organizzatore.' };
    if (data?.error && !/any results/i.test(data.error)) return { error: 'La ricerca non risponde. Riprova o incolla il link.' };
    if (!res.ok || !data) return { error: 'La ricerca non risponde. Riprova o incolla il link.' };
    return { data };
  } catch {
    return { error: 'La ricerca non risponde. Riprova o incolla il link.' };
  }
}

// Freno per non consumare le ricerche per errore (per istanza del server).
const hits = new Map();
export function throttled(userId, max = 20, windowMs = 5 * 60000) {
  const now = Date.now();
  const list = (hits.get(userId) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(userId, list); return true; }
  list.push(now); hits.set(userId, list);
  return false;
}
