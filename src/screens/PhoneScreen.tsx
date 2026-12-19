import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { joinRoom, leaveRoom, setReady, startGame, type Room } from '../lib/api'
import { useLobby } from '../hooks/useLobby'
import { getPlayerKey, normalizeCode } from '../lib/identity'
import { BigButton, Tape } from '../components/ui'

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
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <Tape>SPIFFERATA</Tape>
        <p>{fatal}</p>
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
    )
  }

  if (!session) return <JoinForm onJoined={setSession} />
  return <LobbyPhone session={session} onFatal={setFatal} onExit={() => setSession(null)} />
}

function JoinForm({ onJoined }: { onJoined: (s: Session) => void }) {
  const [code, setCode] = useState(() => normalizeCode(new URLSearchParams(location.search).get('c') || ''))
  const [nickname, setNickname] = useState('')
  const [gender, setGender] = useState<'m' | 'f'>('m')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function join() {
    if (!code.trim()) {
      setError('Scrivi il codice che vedi sulla TV.')
      return
    }
    if (!nickname.trim()) {
      setError('Scrivi un nickname.')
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
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-5 pb-10">
      <span className="self-start">
        <Tape>CONFIDENZIALE</Tape>
      </span>
      <h1 className="font-display text-4xl leading-tight">Spifferata</h1>
      <p className="text-mut">Entra con il codice che vedi sulla TV.</p>

      <label className="mt-2 block font-semibold">
        Codice stanza
        <input
          value={code}
          onChange={(e) => setCode(normalizeCode(e.target.value))}
          maxLength={4}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="ABCD"
          className="mt-1 w-full rounded border-2 border-ink2 bg-white px-3 py-3 text-2xl uppercase tracking-widest text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-tape"
        />
      </label>

      <label className="block font-semibold">
        Nickname
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value.slice(0, 12))}
          maxLength={12}
          autoComplete="off"
          placeholder="max 12 caratteri"
          className="mt-1 w-full rounded border-2 border-ink2 bg-white px-3 py-3 text-lg text-ink focus:border-ink focus:outline-none focus:ring-4 focus:ring-tape"
        />
      </label>

      <p className="font-semibold">Gli altri parlano di te al…</p>
      <div className="flex gap-3">
        {(['m', 'f'] as const).map((g) => (
          <button
            key={g}
            onClick={() => setGender(g)}
            className={`flex-1 rounded border-2 py-3 font-semibold transition ${
              gender === g ? 'border-tape bg-tape text-ink' : 'border-mut text-white'
            }`}
          >
            {g === 'm' ? 'maschile' : 'femminile'}
          </button>
        ))}
      </div>

      {error && <p className="min-h-6 text-stamp">{error}</p>}
      <BigButton onClick={join} disabled={busy}>
        {busy ? 'Attendi…' : 'Entra'}
      </BigButton>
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

  // carica la stanza una volta, poi si aggiorna via realtime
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
      <div className="flex min-h-screen items-center justify-center text-mut">
        Caricamento stanza…
      </div>
    )
  }

  if (room.phase === 'started') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <Tape>SI COMINCIA</Tape>
        <p className="text-2xl">Partita iniziata. Tieni d'occhio i prossimi passaggi.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-5 pb-10">
      <span className="self-start">
        <Tape>Stanza {room.code}</Tape>
      </span>
      <h2 className="font-display text-3xl">Sala d'attesa</h2>

      <div className="divide-y divide-ink2 rounded border-2 border-ink2">
        {lobby.players.map((p) => {
          const online = lobby.isOnline(p)
          return (
            <div key={p.id} className={`flex items-center justify-between px-4 py-3 ${online ? '' : 'opacity-40'}`}>
              <span className="font-semibold">
                {p.nickname}
                {p.player_key === playerKey && ' (tu)'}
              </span>
              <span className={p.ready ? 'text-ok' : 'text-mut'}>
                {p.ready ? 'pronto' : online ? 'non pronto' : 'offline'}
              </span>
            </div>
          )
        })}
      </div>

      <p className="text-sm text-mut">Servono almeno 4 giocatori, tutti pronti.</p>

      {me && (
        <BigButton
          variant={me.ready ? 'ok' : 'tape'}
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
        <BigButton disabled={!enough || !allReady || busy} onClick={async () => {
          setBusy(true)
          try {
            await startGame(session.roomId, playerKey)
          } catch (e) {
            onFatal(e instanceof Error ? e.message : 'Errore di connessione.')
          } finally {
            setBusy(false)
          }
        }}>
          Inizia la partita
        </BigButton>
      )}
      {iAmHost && (!enough || !allReady) && (
        <p className="text-center text-sm text-mut">
          {enough ? 'Manca ancora qualcuno pronto.' : 'Servono almeno 4 giocatori.'}
        </p>
      )}

      <button
        className="mt-2 text-sm text-mut underline"
        onClick={async () => {
          await leaveRoom(session.roomId, playerKey)
          saveSession(null)
          onExit()
        }}
      >
        Esci dalla stanza
      </button>
    </div>
  )
}
