export const REL_TYPES = [
  { id: 'partner', label: 'Fidanzato/a o partner', emoji: '❤️' },
  { id: 'genitore', label: 'Mamma o papà', emoji: '👨‍👩‍👧' },
  { id: 'figlio', label: 'Figlio/a', emoji: '🧒' },
  { id: 'fratello', label: 'Fratello o sorella', emoji: '🤝' },
  { id: 'nonno', label: 'Nonno/a', emoji: '👵' },
  { id: 'nipote', label: 'Nipote', emoji: '🧸' },
  { id: 'zio', label: 'Zio/a', emoji: '🎩' },
  { id: 'cugino', label: 'Cugino/a', emoji: '🎈' },
  { id: 'amico', label: 'Amico/a', emoji: '✨' },
  { id: 'altro', label: 'Altro', emoji: '🎁' },
];
export const REL_LABEL = Object.fromEntries(REL_TYPES.map((r) => [r.id, r.label]));
/** Etichetta di un legame: il nome personalizzato (es. "suocera") oppure quello standard. */
export const relLabel = (r) => (r?.custom_label || REL_LABEL[r?.rel_type] || '');
export const DEFAULT_EXCLUSIONS = ['partner', 'genitore', 'figlio', 'fratello'];
/** Il "nucleo": coniugi/partner, genitori e figli. */
export const NUCLEUS_TYPES = ['partner', 'genitore', 'figlio'];

// "nipote" non ha un inverso unico (può essere nonno o zio): lo decidono le altre regole.
const INVERSE = {
  partner: 'partner', genitore: 'figlio', figlio: 'genitore', fratello: 'fratello',
  nonno: 'nipote', zio: 'nipote', cugino: 'cugino', amico: 'amico', altro: 'altro',
};

export const pairId = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Completa le relazioni inserite a mano con quelle deducibili.
 * rel(a, b, t) significa: "per a, b è <t>".
 *
 * - quelle scritte a mano non vengono mai sovrascritte
 * - le coppie in `blocks` (eliminate da qualcuno) non vengono più dedotte né usate
 * - una persona non riceve più di due genitori per deduzione
 * - i genitori si condividono solo tra fratelli dichiarati, non tra fratelli
 *   dedotti da un genitore in comune (fratellastri)
 *
 * @returns {{user_id:string, other_id:string, rel_type:string, auto:boolean}[]}
 */
export function inferRelations(manual = [], blocks = []) {
  const blocked = new Set(blocks.map((b) => pairId(b.user_a, b.user_b)));
  const facts = new Map(); // "a>b" → { a, b, t, auto, declared }
  const parents = new Map(); // figlio → Set(genitori)
  const parentsOf = (x) => parents.get(x) || new Set();

  function put(a, b, t, auto, declared = false) {
    const k = `${a}>${b}`;
    if (a === b || facts.has(k)) return false;
    if (auto) {
      if (blocked.has(pairId(a, b))) return false;
      const back = facts.get(`${b}>${a}`);
      // non contraddire ciò che l'altra persona ha scritto a mano
      if (back && !back.auto && INVERSE[back.t] && INVERSE[back.t] !== t) return false;
      if (t === 'genitore' && !parentsOf(a).has(b) && parentsOf(a).size >= 2) return false;
      if (t === 'figlio' && !parentsOf(b).has(a) && parentsOf(b).size >= 2) return false;
    }
    facts.set(k, { a, b, t, auto, declared });
    const [child, parent] = t === 'genitore' ? [a, b] : t === 'figlio' ? [b, a] : [];
    if (child) { if (!parents.has(child)) parents.set(child, new Set()); parents.get(child).add(parent); }
    return true;
  }

  const sorted = [...manual].sort((x, y) => `${x.user_id}${x.other_id}`.localeCompare(`${y.user_id}${y.other_id}`));
  for (const r of sorted) put(r.user_id, r.other_id, r.rel_type, false, true);
  // inversi di ciò che è scritto a mano (hanno la precedenza sulle altre deduzioni)
  for (const r of sorted) {
    const inv = INVERSE[r.rel_type];
    if (inv) put(r.other_id, r.user_id, inv, true, true);
  }

  let changed = true;
  for (let round = 0; changed && round < 12; round++) {
    changed = false;
    const add = (a, b, t, declared) => {
      if (put(a, b, t, true, declared)) {
        changed = true;
        const inv = INVERSE[t];
        if (inv) put(b, a, inv, true, declared);
      }
    };
    const list = [...facts.values()];
    const sib = list.filter((f) => f.t === 'fratello');
    const siblingsOf = (x) => sib.filter((f) => f.a === x).map((f) => f.b);

    // i fratelli dichiarati condividono i genitori
    for (const f of sib) if (f.declared) for (const p of [...parentsOf(f.a)]) add(f.b, p, 'genitore');
    // fratelli di fratelli
    for (const f of sib) for (const c of siblingsOf(f.b)) add(f.a, c, 'fratello', f.declared && facts.get(`${f.b}>${c}`)?.declared);
    // stesso genitore → fratelli
    const kids = new Map();
    for (const [child, ps] of parents) for (const p of ps) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(child); }
    for (const group of kids.values()) {
      const g = [...group].sort();
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) add(g[i], g[j], 'fratello');
    }
    // nonni, zii (e quindi nipoti), cugini
    for (const [child, ps] of [...parents]) {
      for (const p of [...ps]) {
        for (const gp of [...parentsOf(p)]) add(child, gp, 'nonno');
        for (const u of siblingsOf(p)) {
          add(child, u, 'zio');
          for (const [cousin, qs] of parents) if (qs.has(u)) add(child, cousin, 'cugino');
        }
      }
    }
  }
  return [...facts.values()].map((f) => ({ user_id: f.a, other_id: f.b, rel_type: f.t, auto: f.auto }));
}

/** Coppie escluse (bidirezionali) a partire dalle relazioni e dai tipi bloccanti. */
export function excludedPairs(relationships, types) {
  const set = new Set();
  const list = [];
  // prima quelle scritte a mano, così l'elenco mostra quelle come motivo
  const ordered = [...relationships].sort((a, b) => Number(!!a.auto) - Number(!!b.auto));
  for (const r of ordered) {
    if (!types.includes(r.rel_type)) continue;
    const k = [r.user_id, r.other_id].sort().join('|');
    if (set.has(k)) continue;
    set.add(k);
    list.push({ a: r.user_id, b: r.other_id, rel_type: r.rel_type, auto: !!r.auto });
  }
  return { set, list };
}
