# CLAUDE.md — Regole fisse del progetto Secret Santa di Famiglia

## Stack
- Next.js 16 (App Router, **JavaScript**, niente TypeScript), React 19
- **CSS puro** con variabili in `app/globals.css` (niente Tailwind, niente CSS-in-JS)
- Supabase: Auth, PostgreSQL + RLS, Storage (`avatars`, `gifts`), Realtime (`messages`)
- `sharp` (foto), ricerca regali nei negozi senza chiavi (`lib/shops.js`)
- `web-push` (notifiche), `canvas-confetti` (celebrazioni)
- Deploy: GitHub privato → Vercel (con Cron). **Mai GitHub Pages.**

## Regole di privacy (inviolabili)
1. Il proprietario di una wishlist **non legge mai** i `claims` sui propri oggetti (policy RLS `claims_select`).
2. `draws` è scritta e letta **solo lato server** con `SUPABASE_SERVICE_ROLE_KEY`; il destinatario è **cifrato** (AES-256-GCM, `DRAW_SECRET`). Nessuna API restituisce abbinamenti altrui prima di `reveal_at`. Niente `console.log` di abbinamenti.
3. Santa Mail: modello a "casella postale" (due copie per messaggio, `owner_id` + `box` + `sender_role`). **Nessuna colonna mittente.** I messaggi si scrivono solo via `/api/messages`.
4. Payload delle notifiche push: **mai nomi** di abbinamenti.
5. `SUPABASE_SERVICE_ROLE_KEY`, `DRAW_SECRET`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` solo in Route Handlers (`lib/server.js` importa `server-only`). Mai prefisso `NEXT_PUBLIC_`.
6. `profiles` non è modificabile dal client (niente auto-promozione `is_admin`): si passa da `/api/profile` e `/api/admin/*`.
7. Le prenotazioni anonime non rivelano il nome: si leggono con la funzione `wishlist_claims` (niente Realtime su `claims`).
8. `relationship_blocks` solo lato server.
9. Il server scarica pagine e foto esterne **solo** con `safeGet` (`lib/safeFetch.js`); le foto si salvano con `lib/images.js`.
10. **Solo servizi gratuiti**: niente API a pagamento o con chiave per la ricerca. Si aprono i negozi in una nuova scheda; il server legge solo il link incollato, con un User-Agent che dice chi è.
11. Collette e regali divisi: il proprietario **non legge mai** i `pledges` sulle proprie (RLS); gli altri li leggono con la funzione `wishlist_pledges` (anonimi senza nome, niente Realtime). Nessun pagamento passa dall'app.

## Database
- `supabase/001_schema.sql` è già stato eseguito: **non modificarlo**.
- Ogni modifica va in un nuovo file numerato: `supabase/002_descrizione.sql`, `003_...`.
- `supabase/900_test_privacy.sql` va rieseguito dopo ogni modifica alle policy.

## Design system "aurora natalizia" (versione chiara)
- Tema chiaro (`const THEME = 'light'` in `app/layout.js`). Sfondo a sfumature morbide rosso/verde (`components/Aurora.js`), niente neve.
- Solo rosso e verde come colori; gerarchie, font, spazi e layout della versione minimale restano invariati.
- Vetro con bordo luminoso su barre, fogli e card in evidenza. Testo ≥ 16px, contrasto AA.
- Nessun logo, icona o immagine di Apple.
- Rispettare `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`.

## Web prima di tutto
- Si usa dal browser (Safari e Chrome, telefono e computer). Niente App Store. L'installazione sulla Home è sempre facoltativa.

## Niente di coperto (regola inviolabile)
- Fogli e finestre si agganciano a `document.body` (vedi `Sheet`).
- Il pulsante principale di un foglio sta in `.sheet-actions`.
- Rispettare aree sicure, tastiera (`ViewportFix`: `--kb`, `--vvh`, `.kb-open`) e spazio in fondo alla pagina.
- Prezzi con `chf()`, touch target ≥ 44×44 px, `aria-label` sui bottoni a icona.

## Convenzioni
- Pagine utente in `app/(app)/…` (protette + tab bar); accesso in `app/(auth)/…`.
- Chiamate alle API interne con `api()` di `lib/supabaseClient.js` (aggiunge il Bearer token).
- Prima di ogni commit: `npm run build` senza errori. Commit in italiano.
