import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { joinRoom, leaveRoom, setReady, startGame, createRoom, fetchRoomByCode, type Room } from '../lib/api'
import { useLobby } from '../hooks/useLobby'
import { getPlayerKey, normalizeCode } from '../lib/identity'
import { BigButton, PlayerCard, Sticker } from '../components/ui'

interface Session {
  roomId: string
  playerId: string
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem('spifferata_session')
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function saveSession(s: Session | null) {
  if (s) localStorage.setItem('spifferata_session', JSON.stringify(s))
  else localStorage.removeItem('spifferata_session')
}

export function PhoneScreen() {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [fatal, setFatal] = useState<string | null>(null)

  if (fatal) {
    return (
      <div className="felt felt-texture flex min-h-screen flex-col items-center justify-center gap-5 p-6 text-center">
        <Sticker>LOBBYFOLLE</Sticker>
        <p className="card-3d rounded-2xl p-5 font-semibold text-ink">{fatal}</p>
        <div className="w-full max-w-xs">
          <BigButton
            onClick={() => {
              saveSession(null)
              setSession(null)
              setFatal(null)
            }}
          >
            Torna all'ingresso
          </BigButton>
        </div>
      </div>
    )
  }

  if (!session) return <JoinForm onJoined={setSession} />
  return <LobbyPhone session={session} onFatal={setFatal} onExit={() => setSession(null)} />
}

function JoinForm({ onJoined }: { onJoined: (s: Session) => void }) {
  const [mode, setMode] = useState<'choose' | 'enter' | 'creating'>(() =>
    new URLSearchParams(location.search).get('c') ? 'enter' : 'choose',
  )
  const [createdRoom, setCreatedRoom] = useState<Room | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  if (mode === 'creating') {
    return (
      <div className="felt felt-texture flex min-h-screen items-center justify-center">
        <p className="font-display text-xl text-cream/80">Si prepara il tavolo…</p>
      </div>
    )
  }

  if (mode === 'choose') {
    return (
      <div className="felt felt-texture min-h-screen p-5 pb-10">
        <div className="mx-auto flex max-w-md flex-col items-stretch gap-4">
          <div className="flex items-center justify-between pt-2">
            <h1 className="font-display text-4xl leading-tight text-gold drop-shadow-[0_3px_0_rgba(0,0,0,0.4)]">
              LobbyFolle
            </h1>
            <span className="rotate-3 text-4xl">🃏</span>
          </div>
          <p className="font-semibold text-cream/85">
            Un gioco di carte da tavolo, i telefoni sono le vostre mani.
          </p>
          <div className="card-3d mt-2 flex flex-col gap-4 rounded-2xl p-5">
            <button
              onClick={async () => {
                setMode('creating')
                try {
                  const code = await createRoom()
                  const created = await fetchRoomByCode(code)
                  if (!created) throw new Error('Errore di connessione. Riprova.')
                  history.replaceState(null, '', `/?c=${code}`)
                  setCreatedRoom(created)
                  setMode('enter')
                } catch (e) {
                  setJoinError(e instanceof Error ? e.message : 'Errore di connessione. Riprova.')
                  setMode('choose')
                }
              }}
              className="w-full rounded-xl bg-ok px-4 py-5 font-display text-xl text-white shadow-md transition active:translate-y-[3px]"
            >
              Crea una nuova partita
            </button>
            <div className="text-center text-sm font-bold text-wood-600">oppure</div>
            <BigButton onClick={() => setMode('enter')} variant="gold">
              Entra con un codice
            </BigButton>
          </div>
          {joinError && <p className="min-h-6 text-center font-bold text-stamp">{joinError}</p>}
        </div>
      </div>
    )
  }

  return (
    <EnterForm
      onJoined={onJoined}
      initialCode={normalizeCode(new URLSearchParams(location.search).get('c') || '')}
      isHost={createdRoom !== null}
      hostCode={createdRoom?.code ?? null}
      onBack={() => {
        setCreatedRoom(null)
        setMode('choose')
      }}
    />
  )
}

function EnterForm({
  onJoined,
  initialCode,
  isHost,
  hostCode,
  onBack,
}: {
  onJoined: (s: Session) => void
  initialCode: string
  isHost: boolean
  hostCode: string | null
  onBack: () => void
}) {
  const [code, setCode] = useState(initialCode || hostCode || '')
  const [nickname, setNickname] = useState('')
  const [gender, setGender] = useState<'m' | 'f'>('m')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function join() {
    if (!code.trim()) {
      setError('Scrivi il codice della partita.')
      return
    }
    if (!nickname.trim()) {
      setError('Scegli un nickname.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const playerKey = getPlayerKey()
      const roomId = await joinRoom(code.trim(), playerKey, nickname, gender)
      const playerId = await getMyPlayerId(roomId, playerKey)
      const s = { roomId, playerId }
      saveSession(s)
      onJoined(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore di connessione. Riprova.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="felt felt-texture min-h-screen p-5 pb-10">
      <div className="mx-auto flex max-w-md flex-col items-stretch gap-4">
        <div className="flex items-center justify-between pt-2">
          <h1 className="font-display text-4xl leading-tight text-gold drop-shadow-[0_3px_0_rgba(0,0,0,0.4)]">
            LobbyFolle
          </h1>
          <span className="rotate-3 text-4xl">🃏</span>
        </div>
        {isHost ? (
          <div className="card-3d rounded-2xl p-5 text-center">
            <p className="font-bold text-ink">Partita creata! Il tuo codice è</p>
            <p className="font-display text-5xl tracking-widest text-ink">{hostCode}</p>
            <p className="mt-2 text-sm font-semibold text-wood-600">
              Scrivilo anche sulla TV (oppure apri lì il sito e scegli «Mostra questa partita»), poi
              iscriviti qui sotto con il tuo nickname.
            </p>
          </div>
        ) : (
          <p className="font-semibold text-cream/85">
            Un gioco di carte da tavolo, i telefoni sono le vostre mani. Entra con il codice della
            partita.
          </p>
        )}

        <div className="card-3d mt-2 flex flex-col gap-4 rounded-2xl p-5">
          <label className="block font-bold text-ink">
            Codice partita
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

          <label className="block font-bold text-ink">
            Il tuo nickname
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value.slice(0, 12))}
              maxLength={12}
              autoComplete="off"
              placeholder="max 12 caratteri"
              className="mt-1 w-full rounded-lg border-2 border-wood-600 bg-white px-3 py-3 text-lg text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-gold"
            />
          </label>

          <p className="font-bold text-ink">Gli altri parlano di te al…</p>
          <div className="flex gap-3">
            {(['m', 'f'] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGender(g)}
                className={`flex-1 rounded-lg border-2 py-3 font-bold transition ${
                  gender === g
                    ? 'border-wood-800 bg-gold text-ink shadow-md'
                    : 'border-wood-600 bg-white/60 text-ink'
                }`}
              >
                {g === 'm' ? 'maschile' : 'femminile'}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="min-h-6 text-center font-bold text-stamp">{error}</p>}
        <BigButton onClick={join} disabled={busy}>
          {busy ? 'Attendi…' : 'Prendi posto al tavolo'}
        </BigButton>
        {!isHost && (
          <button
            className="text-sm font-semibold text-cream/70 underline"
            onClick={onBack}
          >
            Torna indietro
          </button>
        )}
      </div>
    </div>
  )
}

async function getMyPlayerId(roomId: string, playerKey: string): Promise<string> {
  const { data, error } = await supabase
    .from('players')
    .select('id')
    .eq('room_id', roomId)
    .eq('player_key', playerKey)
    .maybeSingle()
  if (error || !data) throw new Error('Errore di connessione. Riprova.')
  return data.id
}

function LobbyPhone({
  session,
  onFatal,
  onExit,
}: {
  session: Session
  onFatal: (m: string) => void
  onExit: () => void
}) {
  const playerKey = useMemo(() => getPlayerKey(), [])
  const [room, setRoom] = useState<Room | null>(null)
  const [roomMissing, setRoomMissing] = useState(false)
  const lobby = useLobby(room, playerKey)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('rooms')
      .select('*')
      .eq('id', session.roomId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        if (data) setRoom(data as Room)
        else setRoomMissing(true)
      })
    return () => {
      cancelled = true
    }
  }, [session.roomId])

  useEffect(() => {
    if (!room) return
    const ch = supabase
      .channel(`room-phone-${room.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
        (payload) => setRoom(payload.new as Room),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [room?.id])

  const me = lobby.players.find((p) => p.player_key === playerKey)
  const iAmHost = useMemo(() => {
    if (!lobby.players.length) return false
    const online = lobby.players.filter((p) => lobby.isOnline(p))
    const pool = online.length ? online : lobby.players
    return pool[0].player_key === playerKey
  }, [lobby.players, lobby.isOnline, playerKey])

  const enough = lobby.players.length >= 4
  const allReady = lobby.players.every((p) => p.ready || !lobby.isOnline(p))

  useEffect(() => {
    if (roomMissing) {
      saveSession(null)
      onFatal('La stanza non esiste più. Chiedi alla TV un nuovo codice.')
    }
  }, [roomMissing, onFatal])

  if (!room) {
    return (
      <div className="felt felt-texture flex min-h-screen items-center justify-center">
        <p className="font-display text-xl text-cream/80">Ci distribuiscono le carte…</p>
      </div>
    )
  }

  if (room.phase === 'started') {
    return (
      <div className="felt felt-texture flex min-h-screen flex-col items-center justify-center gap-5 p-6 text-center">
        <span className="stamp stamp-in bg-cream px-6 py-2 text-3xl">SI GIOCA!</span>
        <p className="card-3d rounded-2xl p-5 text-xl font-bold text-ink">
          Partita iniziata. Tieni d'occhio il telefono: arrivano le carte.
        </p>
      </div>
    )
  }

  return (
    <div className="felt felt-texture min-h-screen p-5 pb-10">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <div className="flex items-center justify-between pt-2">
          <h2 className="font-display text-2xl text-gold drop-shadow-[0_3px_0_rgba(0,0,0,0.4)]">
            Al tavolo · {room.code}
          </h2>
          <span className="text-3xl">🃏</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {lobby.players.map((p, i) => (
            <PlayerCard
              key={p.id}
              nickname={p.nickname}
              ready={p.ready}
              online={lobby.isOnline(p)}
              isMe={p.player_key === playerKey}
              index={i}
            />
          ))}
        </div>

        <p className="text-center text-sm font-semibold text-cream/80">
          Servono almeno 4 giocatori, tutti pronti. ({lobby.players.length}/12)
        </p>

        {me && (
          <BigButton
            variant={me.ready ? 'green' : 'gold'}
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await setReady(me.id, !me.ready)
              } catch (e) {
                onFatal(e instanceof Error ? e.message : 'Errore di connessione.')
              } finally {
                setBusy(false)
              }
            }}
          >
            {me.ready ? 'Pronto ✓ (tocca per annullare)' : 'Sono pronto'}
          </BigButton>
        )}

        {iAmHost && (
          <BigButton
            variant="green"
            disabled={!enough || !allReady || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await startGame(session.roomId, playerKey)
              } catch (e) {
                onFatal(e instanceof Error ? e.message : 'Errore di connessione.')
              } finally {
                setBusy(false)
              }
            }}
          >
            Inizia la partita
          </BigButton>
        )}
        {iAmHost && (!enough || !allReady) && (
          <p className="text-center text-sm font-semibold text-cream/80">
            {enough ? 'Manca ancora qualcuno pronto.' : 'Servono almeno 4 giocatori.'}
          </p>
        )}

        <button
          className="mt-2 text-sm font-semibold text-cream/70 underline"
          onClick={async () => {
            await leaveRoom(session.roomId, playerKey)
            saveSession(null)
            onExit()
          }}
        >
          Alzati dal tavolo
        </button>
      </div>
    </div>
  )
}
