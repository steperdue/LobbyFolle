# Project memory

## Product intent & audience

- Party game "Spifferata": TV screen (big display) + phones as controllers, lobby supports 4–12 players joining via QR/link (`/?c=CODICE`).
- Fully static hosting (Netlify/Vercel, `npm run build` → `dist`); Node server removed — Supabase handles realtime and persistence.

## Brand personality & voice

- Theme: "dossier confidenziale" (secret-file aesthetic), carried over from previous version.
- All user-facing copy and error messages in Italian, short and direct.

## Visual design & UX direction

- TV page at `/tv` (or `tv.html`): shows room title, large 4-letter room code, QR code pointing to `/?c=CODICE`, live player list with "pronto / non pronto / offline" states.
- Phone view: code pre-filled from link, nickname input (max 12 chars, unique), gender choice (maschile/femminile), live player list, cancelable "Sono pronto" toggle.
- Room code: 4 letters excluding I, O, 0, 1 (QR-safe).

## Decisions, constraints & rationale

- Stack: Vite + React; Supabase for lobby sync, presence, and persistence.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (set in hosting settings; values in `.env`, never commit secrets).
- Supabase: RLS enabled with policies and permissions verified.
- Presence rules: same player ID auto-rejoins after reload; offline players removed after 30s in lobby; room expires after 4h inactivity (TV heartbeat keeps it alive); max 12 players; entry locked once game starts.
- Host ("Capo stanza") can start only with ≥4 players all ready.
- Verified error messages from DB: "Codice non trovato", "Nickname già preso", "Stanza piena", "La partita è già iniziata".
- Removed legacy `server.js` and `play.html`; game theme/content migrated from old code.

## Open questions & assumptions

- In-game (post-lobby) flow not yet confirmed in this session — next phase likely.
- Testing assumes 4 phones or 4 browser windows (one incognito for distinct identity).