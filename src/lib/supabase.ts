import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.SUPABASE_URL
const anonKey = import.meta.env.SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error('Configurazione Supabase mancante')
}

export const supabase = createClient(url, anonKey, {
  realtime: { params: { eventsPerSecond: 10 } },
})
