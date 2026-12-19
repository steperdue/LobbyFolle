# Spifferata

Party game per telefoni + TV. Nessuna dipendenza: serve solo Node 18+.

## Provarlo sul PC (2 minuti)
1. `node server.js`
2. Sulla TV/portatile apri http://localhost:3000/tv
3. I telefoni (stessa Wi-Fi) aprono http://IP-DEL-PC:3000 e inseriscono il codice.

## Metterlo online gratis (Render)
1. Crea un account su github.com e un nuovo repository vuoto (es. `spifferata`).
2. Nel repository: "Add file" → "Upload files" e carica TUTTO il contenuto di questa cartella (server.js, package.json, la cartella public con i due file). Conferma con "Commit".
3. Vai su render.com, registrati (anche con GitHub) → "New +" → "Web Service" → scegli il repository.
4. Imposta: Runtime **Node**, Build Command lasciato vuoto (o `npm install`), Start Command `npm start`, Instance Type **Free**. Premi "Create Web Service".
5. Dopo 1–2 minuti ottieni un indirizzo tipo `https://spifferata.onrender.com`.
6. La TV apre `https://spifferata.onrender.com/tv`: compare codice e QR. Gli amici inquadrano il QR dal telefono.

## Da sapere
- Il piano gratuito di Render si "addormenta" dopo 15 minuti senza visite: apri /tv 5 minuti prima della festa, la prima apertura può metterci circa un minuto.
- Lo stato delle partite è in memoria: se il servizio si riavvia, la stanza si perde. Basta crearne una nuova.
- Il QR code usa il servizio api.qrserver.com, quindi la TV deve avere internet.
- Giocatori: da 4 a 12. Durata circa 25 minuti.
