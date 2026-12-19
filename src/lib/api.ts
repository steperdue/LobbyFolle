import { supabase } from './supabase'

export type Phase = 'lobby' | 'started'

export interface Room {
  id: string
  code: string
  phase: Phase
  started_at: string | null
  last_active_at: string
  created_at: string
}

export interface Player {
  id: string
  room_id: string
  player_key: string
  nickname: string
  gender: 'm' | 'f'
  ready: boolean
  joined_at: string
}

export class GameError extends Error {}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export async function createRoom(): Promise<string> {
  const { data, error } = await supabase.rpc('create_room')
  if (error) throw new GameError('Impossibile creare la stanza. Riprova.')
  return data as string
}

export async function joinRoom(
  code: string,
  playerKey: string,
  nickname: string,
  gender: 'm' | 'f',
): Promise<string> {
  const { data, error } = await supabase.rpc('join_room', {
    p_code: code,
    p_player_key: playerKey,
    p_nickname: nickname,
    p_gender: gender,
  })
  if (error) {
    const raw = error.message.replace(/^error:\s*/i, '').trim()
    let msg = raw
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { message?: string }
        if (parsed.message) msg = parsed.message
      } catch {
        // messaggio già in chiaro
      }
    }
    throw new GameError(msg || 'Errore di connessione. Riprova.')
  }
  return data as string
}

export async function startGame(roomId: string, playerKey: string): Promise<void> {
  const { error } = await supabase.rpc('start_game', {
    p_room_id: roomId,
    p_player_key: playerKey,
  })
  if (error) {
    const msg = error.message.replace(/^error:\s*/i, '').trim()
    throw new GameError(msg || 'Non sono riuscito ad avviare la partita.')
  }
}

export async function setReady(playerId: string, ready: boolean): Promise<void> {
  const { error } = await supabase
    .from('players')
    .update({ ready })
    .eq('id', playerId)
  if (error) throw new GameError('Errore di connessione. Riprova.')
}

export async function touchRoom(roomId: string): Promise<void> {
  await supabase.from('rooms').update({ last_active_at: new Date().toISOString() }).eq('id', roomId)
}

export async function leaveRoom(roomId: string, playerKey: string): Promise<void> {
  // rimozione immediata solo se in lobby; a partita iniziata il giocatore resta in lista
  const { data: room } = await supabase
    .from('rooms')
    .select('phase')
    .eq('id', roomId)
    .maybeSingle()
  if (room && room.phase !== 'lobby') return
  await supabase.from('players').delete().eq('room_id', roomId).eq('player_key', playerKey)
}

export async function fetchRoomByCode(code: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code.toUpperCase())
    .maybeSingle()
  if (error) throw new GameError('Errore di connessione. Riprova.')
  return (data as Room) ?? null
}

export async function fetchPlayers(roomId: string): Promise<Player[]> {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('room_id', roomId)
    .order('joined_at', { ascending: true })
  if (error) throw new GameError('Errore di connessione. Riprova.')
  return (data as Player[]) ?? []
}

export async function retry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (e) {
      last = e
      if (e instanceof GameError) throw e
      await delay(300 * (i + 1))
    }
  }
  throw last
}
