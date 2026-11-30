/** Ricerca nei negozi: si apre il sito del negozio in una nuova scheda. Nessun servizio esterno, nessuna chiave. */
const e = encodeURIComponent;
export const SHOPS = [
  { id: 'galaxus', label: 'Galaxus', url: (q) => `https://www.galaxus.ch/it/search?q=${e(q)}` },
  { id: 'manor', label: 'Manor', url: (q) => `https://www.manor.ch/it/search?query=${e(q)}` },
  { id: 'interdiscount', label: 'Interdiscount', url: (q) => `https://www.interdiscount.ch/it/search?search=${e(q)}` },
  { id: 'zalando', label: 'Zalando', url: (q) => `https://it.zalando.ch/catalogo/?q=${e(q)}` },
  { id: 'google', label: 'Altri negozi (Google)', url: (q) => `https://www.google.ch/search?udm=28&hl=it&gl=ch&q=${e(q)}` },
];

/** Il primo link dentro un testo incollato (anche "Guarda qui: https://…"). */
export function findLink(text) {
  const s = String(text || '').trim();
  const full = s.match(/https?:\/\/\S+/i)?.[0];
  if (full) return full;
  return s.match(/(?:^|\s)((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*)/i)?.[1] || null;
}
