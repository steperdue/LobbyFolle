import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fetchPlayers, type Player, type Room } from '../lib/api'

const ONLINE_WINDOW_MS = 15000
const OFFLINE_REMOVE_MS = 30000
const POLL_MS = 5000

export interface LobbyView {
  players: Player[]
  onlineKeys: Set<string>
  isOnline: (player: Player) => boolean
}

// Sincronizzazione lobby: lista giocatori dal database, presenza via Realtime.
// `playerKey` = chiave di presenza da trasmettere (i telefoni); null = solo ascolto (la TV),
// e in più la TV rimuove i giocatori offline da più di 30 secondi finché si è in lobby.
export function useLobby(room: Room | null, playerKey: string | null): LobbyView {
  const [players, setPlayers] = useState<Player[]>([])
  const [onlineKeys, setOnlineKeys] = useState<Set<string>>(new Set())
  const lastSeenRef = useRef<Map<string, number>>(new Map())
  const roomId = room?.id ?? null
  const roomCode = room?.code ?? null
  const phase = room?.phase ?? 'lobby'

  const load = useCallback(async () => {
    if (!roomId) return
    try {
      const rows = await fetchPlayers(roomId)
      setPlayers(rows)
    } catch {
      // la presenza in tempo reale copre nel frattempo; il polling riproverà
    }
  }, [roomId])

  useEffect(() => {
    if (!roomId) return
    load()
    const iv = setInterval(load, POLL_MS)
    return () => clearInterval(iv)
  }, [roomId, load])

  useEffect(() => {
    if (!roomId) return
    const ch = supabase
      .channel(`players-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${roomId}` },
        () => {
          load()
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [roomId, load])

  useEffect(() => {
    if (!roomCode) return
    const channel = supabase.channel(`presence-${roomCode}`, {
      config: { presence: { key: playerKey ?? 'tv' } },
    })
    channel.on('presence', { event: 'sync' }, () => {
      const now = Date.now()
      for (const key of Object.keys(channel.presenceState())) {
        lastSeenRef.current.set(key, now)
      }
    })
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED' && playerKey) {
        channel.track({ at: Date.now() })
      }
    })
    // I telefoni rinnovano la presenza: senza questo, dopo poco tutti apparirebbero offline
    let heartbeat: number | undefined
    if (playerKey) {
      heartbeat = window.setInterval(() => {
        channel.track({ at: Date.now() })
      }, 8000)
    }
    const iv = setInterval(() => {
      const now = Date.now()
      setOnlineKeys(
        new Set(
          [...lastSeenRef.current.entries()]
            .filter(([, t]) => now - t < ONLINE_WINDOW_MS * 2)
            .map(([k]) => k),
        ),
      )
    }, 3000)
    return () => {
      clearInterval(iv)
      if (heartbeat !== undefined) clearInterval(heartbeat)
      supabase.removeChannel(channel)
    }
  }, [roomCode, playerKey])

  // Solo TV: rimuove i giocatori offline da oltre 30 secondi, finché la partita non è iniziata
  useEffect(() => {
    if (playerKey !== null || roomId === null || phase !== 'lobby') return
    const iv = setInterval(async () => {
      const now = Date.now()
      const stale = players.filter((p) => {
        const seen = lastSeenRef.current.get(p.player_key)
        return seen !== undefined && now - seen > OFFLINE_REMOVE_MS
      })
      if (!stale.length) return
      await supabase.from('players').delete().in(
        'id',
        stale.map((p) => p.id),
      )
    }, 5000)
    return () => clearInterval(iv)
  }, [playerKey, roomId, phase, players])

  const isOnline = useCallback(
    (p: Player) => p.player_key === playerKey || onlineKeys.has(p.player_key),
    [playerKey, onlineKeys],
  )

  return { players, onlineKeys, isOnline }
}
