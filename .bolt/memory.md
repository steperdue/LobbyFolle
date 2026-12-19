# Project memory

## Product intent & audience

- Party game "LobbyFolle": TV screen (big display) + phones as controllers, lobby supports 4–12 players joining via QR/link (`/?c=CODICE`).
- Fully static hosting (Netlify/Vercel, `npm run build` → `dist`); Supabase handles realtime and persistence.

## Brand personality & voice

- Theme: gioco da tavolo con carte tra amici (tavolo da gioco, carte, dadi); timbri rossi inclinati come accento.
- All user-facing copy, error messages and loading texts in Italian, short and themed ("Si prepara il tavolo…", "Ci distribuiscono le carte…").

## Visual design & UX direction

- Global: table-top look — green felt table background with wood-grain borders; players rendered as cream playing cards with suits (cuori/quadri rossi, picche/fiori neri).
- Typography: Titan One for titles, Nunito for body; 3D buttons with pressed effect.
- Entry flow (both TV and phone): initial "Crea o Entra" screen → "Crea una nuova partita" (generates code immediately; on phone shows the code large so host can share it; TV can then "Mostra questa partita" entering the same code to display it with QR) or "Entra con un codice" (code + nickname + gender form).
- QR entry short-circuits the choice screen: phone goes directly to the join form with code pre-filled.
- TV page at `/tv`: room title, large 4-letter room code and QR inside a wooden frame; player list as cards; up to 4 empty seats as face-down cards with "?"; two decorative dice during start countdown.
- Phone view: registration inside a large card ("Prendi posto al tavolo"); waiting room shows players as a hand of cards; "PRONTO" stamp animation on ready; nickname max 12 chars, unique, gender choice, cancelable "Sono pronto" toggle.
- Room code: 4 letters excluding I, O, 0, 1 (QR-safe).

## Decisions, constraints & rationale

- Stack: Vite + React; Supabase for lobby sync, presence, and persistence. Env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` set in hosting settings; never commit secrets.
- Supabase RLS enabled with policies verified.
- Presence: same player ID auto-rejoins after reload; presence renewed via client-side heartbeat every ~8s (phones previously dropped offline after ~15s and were removed after 30s — fixed). Offline players removed after 30s in lobby; room expires after 4h inactivity (TV heartbeat keeps it alive); max 12 players; entry locked once game starts.
- Host ("Capo stanza") can start only with ≥4 players all ready.
- Static hosting must serve SPA routes: redirect rules added for `/tv` and `/tv.html` on both Netlify and Vercel (was 404 on static hosting).
- No automatic URL-rewriting scripts; page must stay static once loaded (state must persist on reload where possible).
- Verified DB error messages: "Codice non trovato", "Nickname già preso", "Stanza piena", "La partita è già iniziata". Live-tested backend flows (create, join, realtime, presence) work correctly with the app's key.
- Renamed to LobbyFolle across UI, package name, README, migrations; no residual old-name references.
- Legacy `server.js` and `play.html` removed; game theme/content migrated.

## Open questions & assumptions

- In-game (post-lobby) flow not yet confirmed — next phase likely.
- User reported "non funziona"; two root causes identified and fixed (presence heartbeat, `/tv` routing). Await user confirmation that the fix resolves it; if not, need exact symptom and screen (TV vs phone, create vs join).
- Possible future polish: custom card backs, cartoon deck, card-dealing animation at start.
- Testing assumes 4 phones or 4 browser windows (one incognito for distinct identity).