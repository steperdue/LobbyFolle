import { QRCodeSVG } from 'qrcode.react'
import { useLobby } from '../hooks/useLobby'
import { useTvRoom } from '../hooks/useTvRoom'
import { normalizeCode, secondsSince } from '../lib/identity'
import { BigButton, Die, PlayerCard } from '../components/ui'
import { useState } from 'react'

const GAME_SECONDS = 180

function TvSetup({
  error,
  enterRoom,
  createAndEnter,
  clearError,
}: {
  error: string | null
  enterRoom: (code: string) => Promise<void>
  createAndEnter: () => Promise<void>
  clearError: () => void
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setLocalError(null)
    clearError()
    try {
      await fn()
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Errore di connessione. Riprova.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="felt felt-texture flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="flex items-center gap-4">
        <span className="text-6xl">🃏</span>
        <h1 className="font-display text-6xl text-gold drop-shadow-[0_4px_0_rgba(0,0,0,0.4)]">
          LobbyFolle
        </h1>
      </div>
      <p className="text-2xl font-bold text-cream/85">Bene, questo è il tavolo. Cosa facciamo?</p>

      <div className="wood w-full max-w-md rounded-3xl p-8">
        <div className="card-3d flex flex-col gap-6 rounded-2xl p-6">
          <button
            onClick={() => run(createAndEnter)}
            disabled={busy}
            className="w-full rounded-xl bg-ok px-4 py-5 font-display text-xl text-white shadow-md transition active:translate-y-[3px] disabled:opacity-40"
          >
            Crea una nuova partita
          </button>
          <div className="text-center text-sm font-bold text-wood-600">oppure</div>
          <label className="block font-bold text-ink">
            Ho già un codice (creato da un telefono)
            <input
              value={code}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              maxLength={4}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABCD"
              className="mt-1 w-full rounded-lg border-2 border-wood-600 bg-white px-3 py-3 text-center text-3xl uppercase tracking-[0.35em] text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-gold"
            />
          </label>
          <BigButton
            onClick={() => code.trim() && run(() => enterRoom(code.trim()))}
            disabled={busy || code.trim().length !== 4}
          >
            Mostra questa partita
          </BigButton>
        </div>
      </div>
      {(localError || error) && (
        <p className="max-w-md text-center text-xl font-bold text-stamp">{localError || error}</p>
      )}
    </div>
  )
}

export function TvScreen() {
  const { room, booted, error, enterRoom, createAndEnter, clearError } = useTvRoom()
  const lobby = useLobby(room, null)

  if (!booted) {
    return (
      <div className="felt felt-texture flex min-h-screen items-center justify-center">
        <p className="font-display text-3xl text-cream/80">Si prepara il tavolo…</p>
      </div>
    )
  }

  if (!room) {
    return <TvSetup error={error} enterRoom={enterRoom} createAndEnter={createAndEnter} clearError={clearError} />
  }

  const joinUrl = `${location.origin}/?c=${room.code}`

  if (room.phase === 'started') {
    const elapsed = secondsSince(room.started_at)
    const left = Math.max(0, GAME_SECONDS - elapsed)
    return (
      <main className="felt felt-texture min-h-screen p-[3vw]">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8">
          <span className="stamp stamp-in bg-cream px-6 py-2 text-4xl">SI GIOCA!</span>
          <div className="wood flex items-center gap-6 rounded-3xl px-[4vw] py-[2vw]">
            <Die n={3} className="w-[6vw]" />
            <p className="font-display text-[11vw] leading-none text-gold">{left}</p>
            <Die n={5} className="w-[6vw]" />
          </div>
          <div className="flex flex-wrap justify-center gap-[1.5vw]">
            {lobby.players.map((p, i) => (
              <div key={p.id} className="w-[13vw] min-w-28">
                <PlayerCard nickname={p.nickname} ready={p.ready} online={lobby.isOnline(p)} index={i} size="lg" />
              </div>
            ))}
          </div>
          <p className="text-[1.8vw] font-semibold text-cream/80">
            Ogni giocatore guardi il proprio telefono: la partita procede lì.
          </p>
        </div>
      </main>
    )
  }

  const everyoneReady = lobby.players.length > 0 && lobby.players.every((p) => p.ready)
  const enough = lobby.players.length >= 4

  return (
    <main className="felt felt-texture min-h-screen p-[3vw]">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6">
        <div className="flex w-full flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[6.5vw] leading-none text-gold drop-shadow-[0_4px_0_rgba(0,0,0,0.4)]">
              LobbyFolle
            </h1>
            <p className="mt-2 text-[1.8vw] font-bold text-cream/85">
              Il gioco di carte dove gli amici si sbalzano le pulci
            </p>
          </div>
          <span className="stamp bg-cream px-4 py-1 text-xl">CONFIDENZIALE</span>
        </div>

        <div className="wood mt-2 flex w-full flex-wrap items-center justify-center gap-[4vw] rounded-3xl p-[2.5vw]">
          <div className="text-center">
            <p className="text-[1.6vw] font-bold text-cream/85">Entra dal telefono con il codice</p>
            <p className="font-display text-[11vw] leading-none tracking-widest text-gold drop-shadow-[0_4px_0_rgba(0,0,0,0.4)]">
              {room.code}
            </p>
          </div>
          <div className="rounded-2xl bg-cream p-4 shadow-xl">
            <QRCodeSVG value={joinUrl} size={210} bgColor="#fbf3e0" fgColor="#2a1d0e" />
          </div>
          <p className="max-w-[22ch] text-[1.7vw] font-semibold text-cream/85">
            oppure apri{' '}
            <b className="text-gold">
              {location.host}/?c={room.code}
            </b>
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-[1.2vw] sm:grid-cols-3 lg:grid-cols-6">
          {lobby.players.map((p, i) => (
            <PlayerCard
              key={p.id}
              nickname={p.nickname}
              ready={p.ready}
              online={lobby.isOnline(p)}
              index={i}
              size="lg"
            />
          ))}
          {Array.from(
            { length: Math.max(0, Math.min(4, 4 - lobby.players.length)) },
            (_, i) => (
              <div
                key={`empty-${i}`}
                className="flex min-h-28 items-center justify-center rounded-[10px] border-2 border-dashed border-cream/30 p-2"
              >
                <span className="text-3xl text-cream/35">?</span>
              </div>
            ),
          )}
        </div>

        <p
          className={`rounded-full px-6 py-2 text-[1.9vw] font-bold ${
            enough && everyoneReady ? 'bg-ok text-white' : 'bg-wood-800 text-cream/85'
          }`}
        >
          {enough && everyoneReady
            ? 'Tutti pronti: il Capo tavolo può premere «Inizia la partita»!'
            : `Servono almeno 4 giocatori, tutti pronti. (${lobby.players.length}/12 al tavolo)`}
        </p>
      </div>
    </main>
  )
}
