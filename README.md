# LobbyFolle

Party game da tavolo con carte, per telefoni + TV. La TV è il tavolo di gioco: mostra codice, QR e i giocatori seduti; i telefoni sono le carte in mano. La sincronizzazione è su Supabase: nessun server da gestire, funziona pubblicato come sito statico.

## Come pubblicare il sito

1. Carica il progetto su GitHub (tutti i file tranne `node_modules` e `dist`).
2. Su Netlify (o Vercel, o Cloudflare Pages): "Add new site" → "Import an existing project" → scegli il repository.
3. Comando di build: `npm run build` · Cartella da pubblicare: `dist`.
4. Le chiavi di Supabase (già presenti nel file `.env` del progetto) vanno inserite anche nelle impostazioni del sito, come `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. Al termine ottieni un indirizzo tipo `https://spifferata.netlify.app`.

## Come aprire la TV

- Apri `https://indirizzo-del-sito/tv` sul browser della TV (o `https://indirizzo-del-sito/tv.html`).
- Compare subito il codice di 4 lettere e il QR: non serve configurare nulla.
- Il codice resta nell'indirizzo (`/tv?room=ABCD`), quindi se la TV si ricarica la stanza non cambia.

## Come testare con 4 telefoni (o 4 schede del browser)

1. Ogni telefono inquadra il QR mostrato sulla TV (o apre l'indirizzo del sito e scrive il codice).
2. In ogni telefono: nickname (max 12 caratteri, non due uguali nella stessa stanza) e scelta maschile/femminile.
3. Ognuno preme «Sono pronto». Servono almeno 4 giocatori, tutti pronti.
4. Il primo entrato è il Capo stanza: sul suo telefono compare «Inizia la partita», attivo solo con almeno 4 giocatori tutti pronti.
5. Se non hai 4 telefoni: apri la stessa pagina in 4 finestre del browser. Per simulare telefoni diversi usa una finestra in incognito (ha un'identità separata).

## Regole della lobby

- Se un telefono si disconnette, il giocatore appare «offline» e dopo 30 secondi viene rimosso (finché la partita non è iniziata).
- Ricaricando la pagina si rientra automaticamente con lo stesso identità.
- Le stanze inattive da più di 4 ore sono scadute: la TV deve crearne una nuova.
- Massimo 12 giocatori. Dopo l'inizio non si può più entrare.

## Grafica

Stile gioco da tavolo: tavolo verde feltro, bordo legno, carte color crema con semi e bottoni 3D. Font "Titan One" per i titoli, "Nunito" per il testo (Google Fonts).

## Struttura del codice

- `tv.html` + `src/main-tv.tsx` → schermo TV. `index.html` + `src/main-phone.tsx` → telefono.
- `src/screens/` → le due schermate. `src/hooks/` → sincronizzazione in tempo reale (stanze, giocatori, presenza).
- `src/lib/` → client Supabase, chiamate al database, identità anonima in localStorage.
- `supabase/migrations/` → tabelle `rooms` e `players` con policy di sicurezza e funzioni lato database (creazione stanza, ingresso con controlli, inizio partita).

Giocatori: da 4 a 12. L'iterazione successiva aggiungerà il gioco vero e proprio dopo l'inizio.
