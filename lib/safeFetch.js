import 'server-only';
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

// Indirizzi interni che il server non deve mai contattare (protezione SSRF).
const v4 = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4]]) v4.addSubnet(a, p, 'ipv4');
const v6 = new net.BlockList();
for (const [a, p] of [['::', 96], ['::ffff:0:0', 96], ['64:ff9b::', 96], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) v6.addSubnet(a, p, 'ipv6');

export function isPrivate(ip) {
  if (net.isIPv4(ip)) return v4.check(ip, 'ipv4');
  if (net.isIPv6(ip)) return v6.check(ip, 'ipv6');
  return true;
}

// Il controllo avviene sull'indirizzo davvero usato per la connessione.
function safeLookup(hostname, options, cb) {
  dns.lookup(hostname, { all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || list.some((a) => isPrivate(a.address))) return cb(new Error('Indirizzo non consentito'));
    if (options?.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

export function parseHttpUrl(value) {
  let u;
  try { u = new URL(String(value || '').trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) return null;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && isPrivate(host)) return null;
  return u;
}

// L'app si presenta con il proprio nome: non finge di essere un telefono. Se un negozio rifiuta, si compila a mano.
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; SecretSantaFamiglia/1.0; anteprima link; +https://secret-santa-famiglia.vercel.app)',
  'Accept-Language': 'it-CH,it;q=0.9,de-CH;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
};

function once(u, { accept, maxBytes, signal }) {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.get(u, { lookup: safeLookup, signal, headers: { ...HEADERS, Accept: accept } }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) { res.destroy(); return resolve({ redirect: res.headers.location }); }
      if (status < 200 || status >= 300) { res.destroy(); return resolve({ status, body: null }); }
      const enc = String(res.headers['content-encoding'] || '').toLowerCase();
      const stream = enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'deflate' ? res.pipe(zlib.createInflate())
        : enc === 'br' ? res.pipe(zlib.createBrotliDecompress()) : res;
      const chunks = []; let total = 0; let done = false;
      const finish = (truncated) => {
        if (done) return; done = true;
        resolve({ status, body: Buffer.concat(chunks), truncated, type: String(res.headers['content-type'] || '') });
        res.destroy();
      };
      stream.on('data', (c) => { if (done) return; chunks.push(c); total += c.length; if (total > maxBytes) finish(true); });
      stream.on('end', () => finish(false));
      stream.on('error', (e) => { if (!done) { done = true; reject(e); } });
      res.on('error', (e) => { if (!done) { done = true; reject(e); } });
    });
    req.on('error', reject);
  });
}

/** GET sicuro: solo indirizzi pubblici, ogni reindirizzamento ricontrollato, limite di peso e di tempo. */
export async function safeGet(value, { accept = 'text/html,application/xhtml+xml', maxBytes = 1_500_000, timeout = 7000 } = {}) {
  const signal = AbortSignal.timeout(timeout);
  let u = parseHttpUrl(value);
  for (let hop = 0; u && hop < 6; hop++) {
    const r = await once(u, { accept, maxBytes, signal });
    if (!r.redirect) return { ...r, url: u.toString() };
    u = parseHttpUrl(new URL(r.redirect, u).toString());
  }
  throw new Error('Link non consentito');
}
