import { QRCodeSVG } from 'qrcode.react'
import { useLobby } from '../hooks/useLobby'
import { useTvRoom } from '../hooks/useTvRoom'
import { secondsSince } from '../lib/identity'
import { Die, PlayerCard, Sticker } from '../components/ui'

const GAME_SECONDS = 180

export function TvScreen() {
  const { room, error } = useTvRoom()
  const lobby = useLobby(room, null)

  if (error) {
    return (
      <div className="felt felt-texture flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
        <Sticker className="text-2xl">OLATA! PLOBLEMA</Sticker>
        <p className="card-3d max-w-xl rounded-2xl p-6 text-3xl font-bold text-ink">{error}</p>
      </div>
    )
  }
  if (!room) {
    return (
      <div className="felt felt-texture flex min-h-screen items-center justify-center">
        <p className="font-display text-3xl text-cream/80">Si prepara il tavolo…</p>
      </div>
    )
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
