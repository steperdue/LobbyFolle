# Project memory

## Product intent & audience

- Party game "LobbyFolle" (rinominato da "Spifferata"): TV screen (big display) + phones as controllers, lobby supports 4–12 players joining via QR/link (`/?c=CODICE`).
- Fully static hosting (Netlify/Vercel, `npm run build` → `dist`); Node server removed — Supabase handles realtime and persistence.

## Brand personality & voice

- Theme: gioco da tavolo con carte tra amici (tavolo da gioco, carte, dadi); sostituisce il precedente stile "dossier confidenziale" (rimasti timbri rossi inclinati come accento).
- All user-facing copy, error messages and loading texts in Italian, short and themed ("Si prepara il tavolo…", "Ci distribuiscono le carte…").

## Visual design & UX direction

- Global: table-top look — green felt table background with wood-grain borders; players rendered as cream playing cards with suits (cuori/quadri rossi, picche/fiori neri).
- Typography: Titan One for titles, Nunito for body; 3D buttons with pressed effect.
- TV page at `/tv` (or `tv.html`): room title, large 4-letter room code and QR inside a wooden frame; player list as cards; up to 4 empty seats shown as face-down cards with "?"; two decorative dice during the start countdown.
- Phone view: registration inside a large card ("Prendi posto al tavolo"); waiting room shows players arranged like a hand of cards; "PRONTO" stamp animation on ready; code pre-filled from link, nickname (max 12 chars, unique), gender choice (maschile/femminile), cancelable "Sono pronto" toggle.
- Room code: 4 letters excluding I, O, 0, 1 (QR-safe).

## Decisions, constraints & rationale

- Stack: Vite + React; Supabase for lobby sync, presence, and persistence.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (set in hosting settings; values in `.env`, never commit secrets).
- Supabase: RLS enabled with policies and permissions verified.
- Presence rules: same player ID auto-rejoins after reload; offline players removed after 30s in lobby; room expires after 4h inactivity (TV heartbeat keeps it alive); max 12 players; entry locked once game starts.
- Host ("Capo stanza") can start only with ≥4 players all ready.
- Verified error messages from DB: "Codice non trovato", "Nickname già preso", "Stanza piena", "La partita è già iniziata".
- Renamed to LobbyFolle across UI, package name, README, and migration title; no residual references to the old name (verified). Lobby logic unchanged by the restyle.
- Removed legacy `server.js` and `play.html`; game theme/content migrated from old code.

## Open questions & assumptions

- In-game (post-lobby) flow not yet confirmed — next phase likely.
- Possible future polish: custom card backs, cartoon deck, card-dealing animation at start.
- Testing assumes 4 phones or 4 browser windows (one incognito for distinct identity).