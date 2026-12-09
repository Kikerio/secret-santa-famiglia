'use client';
import { createClient } from '@supabase/supabase-js';

let client = null;

/** Client Supabase lato browser (chiave anon pubblica, protetta dalle RLS). */
export function getSupabase() {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Variabili NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY mancanti');
  client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ss-auth' },
  });
  return client;
}

/** Token valido: lo rinnova se sta per scadere. */
async function freshToken(sb, force = false) {
  const { data } = await sb.auth.getSession();
  let session = data?.session;
  if (!session) return null;
  const expiring = (session.expires_at || 0) * 1000 - Date.now() < 60_000;
  if (force || expiring) {
    const { data: r } = await sb.auth.refreshSession();
    if (r?.session) session = r.session;
  }
  return session.access_token;
}

/** fetch verso le API interne con il token della sessione. */
export async function api(path, { method = 'GET', body, form } = {}) {
  const sb = getSupabase();
  const send = async (token) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(path, { method, headers, body: payload, cache: 'no-store' });
    let json = {};
    try { json = await res.json(); } catch {}
    return { res, json };
  };
  let { res, json } = await send(await freshToken(sb));
  // Token scaduto proprio adesso: rinnova e riprova una volta.
  if (res.status === 401) {
    const token = await freshToken(sb, true);
    ({ res, json } = await send(token));
  }
  if (!res.ok) {
    const err = new Error(json.error || 'Qualcosa è andato storto, riprova.');
    err.status = res.status;
    throw err;
  }
  return json;
}
