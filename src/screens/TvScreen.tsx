import { QRCodeSVG } from 'qrcode.react'
import { useLobby } from '../hooks/useLobby'
import { useTvRoom } from '../hooks/useTvRoom'
import { secondsSince } from '../lib/identity'
import { Tape } from '../components/ui'

const GAME_SECONDS = 180

export function TvScreen() {
  const { room, error } = useTvRoom()
  const lobby = useLobby(room, null)

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <Tape>ERRORE</Tape>
        <p className="text-3xl">{error}</p>
      </div>
    )
  }
  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-3xl text-mut">Creazione stanza…</p>
      </div>
    )
  }

  const joinUrl = `${location.origin}/?c=${room.code}`

  if (room.phase === 'started') {
    const elapsed = secondsSince(room.started_at)
    const left = Math.max(0, GAME_SECONDS - elapsed)
    return (
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 p-[3vw]">
        <span className="self-start">
          <Tape className="text-4xl">PARTITA INIZIATA</Tape>
        </span>
        <p className="font-display text-[10vw] leading-none text-tape">{left}</p>
        <div className="flex flex-wrap gap-[1.5vw]">
          {lobby.players.map((p) => (
            <span
              key={p.id}
              className="rounded-full border-2 border-mut px-[1.2vw] py-[0.3vw] text-[2vw]"
            >
              {p.nickname}
            </span>
          ))}
        </div>
        <p className="text-[2vw] text-mut">Guardate i telefoni: il gioco procede lì.</p>
      </main>
    )
  }

  const everyoneReady = lobby.players.length > 0 && lobby.players.every((p) => p.ready)
  const enough = lobby.players.length >= 4

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-[3vw]">
      <span className="self-start">
        <Tape className="text-3xl">CONFIDENZIALE</Tape>
      </span>
      <h1 className="font-display text-[7vw] leading-none">Spifferata</h1>
      <div className="flex flex-wrap items-center gap-[4vw]">
        <div>
          <p className="text-[2vw] text-mut">Entra dal telefono con il codice</p>
          <p className="font-display text-[14vw] leading-none tracking-wide text-tape">
            {room.code}
          </p>
        </div>
        <div className="rounded-lg bg-white p-3">
          <QRCodeSVG value={joinUrl} size={220} />
        </div>
        <p className="max-w-[20ch] text-[2vw]">
          oppure apri <b className="text-tape">{location.host}/?c={room.code}</b>
        </p>
      </div>

      <div className="flex flex-wrap gap-[1vw]">
        {lobby.players.length === 0 && (
          <span className="rounded-full border-2 border-mut px-[1.2vw] py-[0.4vw] text-[1.8vw] text-mut">
            Nessuno è ancora entrato
          </span>
        )}
        {lobby.players.map((p) => (
          <span
            key={p.id}
            className={`rounded-full border-2 px-[1.2vw] py-[0.4vw] text-[1.8vw] ${
              lobby.isOnline(p) ? (p.ready ? 'border-ok bg-ok' : 'border-mut') : 'border-mut opacity-40'
            }`}
          >
            {p.nickname} {p.ready ? '✓ pronto' : lobby.isOnline(p) ? '· non pronto' : '· offline'}
          </span>
        ))}
      </div>

      <p className={`text-[2.2vw] ${enough && everyoneReady ? 'text-ok' : 'text-mut'}`}>
        {enough && everyoneReady
          ? 'Tutti pronti: il Capo stanza può premere «Inizia la partita».'
          : `Servono almeno 4 giocatori, tutti pronti. (${lobby.players.length}/12 in attesa)`}
      </p>
    </main>
  )
}
