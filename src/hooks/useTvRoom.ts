import { useCallback, useEffect, useState } from 'react'
import { createRoom, fetchRoomByCode, touchRoom, GameError, type Room } from '../lib/api'

// La TV può creare una partita nuova oppure mostrare una partita creata da un telefono,
// inserendone il codice. Il codice resta nell'URL, così basta ricaricare.
export function useTvRoom() {
  const [room, setRoom] = useState<Room | null>(null)
  const [booted, setBooted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function boot() {
      const code = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? null
      if (code) {
        try {
          const existing = await fetchRoomByCode(code)
          if (cancelled) return
          if (existing) {
            setRoom(existing)
            setBooted(true)
            return
          }
          setError('Questa partita non esiste più (o è scaduta). Creane una nuova o inserisci di nuovo il codice.')
        } catch {
          if (!cancelled) setError('Errore di connessione. Riprova.')
        }
      }
      if (!cancelled) setBooted(true)
    }
    boot()
    return () => {
      cancelled = true
    }
  }, [])

  const enterRoom = useCallback(async (code: string) => {
    const existing = await fetchRoomByCode(code)
    if (!existing) throw new GameError('Codice non trovato. Controlla sulla TV o su chi ha creato la partita.')
    history.replaceState(null, '', `/tv.html?room=${existing.code}`)
    setRoom(existing)
  }, [])

  const createAndEnter = useCallback(async () => {
    const code = await createRoom()
    history.replaceState(null, '', `/tv.html?room=${code}`)
    const created = await fetchRoomByCode(code)
    if (!created) throw new GameError('Errore di connessione. Riprova.')
    setRoom(created)
  }, [])

  // Finché la TV è aperta, la partita resta "viva" (non scade mai finché qualcuno la guarda)
  useEffect(() => {
    if (!room) return
    touchRoom(room.id)
    const iv = setInterval(() => touchRoom(room.id), 10 * 60 * 1000)
    return () => clearInterval(iv)
  }, [room?.id])

  // Aggiornamenti in tempo reale della partita (es. fase iniziata)
  useEffect(() => {
    if (!room) return
    const ch = supabaseChannel(room.id, setRoom)
    return () => {
      supabaseRemove(ch)
    }
  }, [room?.id])

  return { room, booted, error, enterRoom, createAndEnter, clearError: () => setError(null) }
}

import { supabase } from '../lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

function supabaseChannel(roomId: string, onUpdate: (r: Room) => void): RealtimeChannel {
  return supabase
    .channel(`room-${roomId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      (payload) => onUpdate(payload.new as Room),
    )
    .subscribe()
}

function supabaseRemove(ch: RealtimeChannel) {
  supabase.removeChannel(ch)
}
