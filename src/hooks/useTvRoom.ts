import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { createRoom, fetchRoomByCode, touchRoom, type Room } from '../lib/api'

// Crea (o riusa) una stanza per la TV. Il codice resta nell'URL, così basta ricaricare.
export function useTvRoom(): { room: Room | null; error: string | null } {
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const codeFromUrl = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? null

    async function boot() {
      try {
        let existing: Room | null = null
        if (codeFromUrl) existing = await fetchRoomByCode(codeFromUrl)
        if (cancelled) return
        if (existing) {
          setRoom(existing)
          history.replaceState(null, '', `/tv?room=${existing.code}`)
          return
        }
        const code = await createRoom()
        if (cancelled) return
        history.replaceState(null, '', `/tv?room=${code}`)
        const created = await fetchRoomByCode(code)
        if (cancelled) return
        setRoom(created)
      } catch {
        if (!cancelled) setError('Errore di connessione. Ricarica la pagina.')
      }
    }
    boot()
    return () => {
      cancelled = true
    }
  }, [])

  // Se la stanza svanisce (scaduta), la TV ne crea una nuova
  useEffect(() => {
    if (!room) return
    const ch = supabase
      .channel(`room-${room.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
        (payload) => {
          const fresh = payload.new as Room
          setRoom(fresh)
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [room?.id])

  // Finché la TV è aperta, la stanza resta "viva" (non scade mai finché qualcuno la guarda)
  useEffect(() => {
    if (!room) return
    touchRoom(room.id)
    const iv = setInterval(() => touchRoom(room.id), 10 * 60 * 1000)
    return () => clearInterval(iv)
  }, [room?.id])

  return { room, error }
}
