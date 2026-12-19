/*
# Lobby Spifferata: stanze, giocatori e funzioni di servizio

1. Nuove tabelle
- `rooms`: una riga per stanza di gioco.
  - `code`: codice di 4 lettere maiuscole (alfabeto senza I, O, 0, 1), univoco.
  - `phase`: 'lobby' o 'started' (la partita è iniziata).
  - `started_at`: quando è iniziata la partita (per il timer da 180 secondi).
  - `last_active_at`: aggiornato a ogni ingresso/inizio, per considerare scadute le stanze inattive da più di 4 ore.
  - `created_at`.
- `players`: una riga per giocatore, collegata alla sua stanza.
  - `player_key`: ID anonimo salvato sul telefono, permette il rientro automatico dopo un ricaricamento.
  - `nickname` (max 12 caratteri) e `gender` ('m' | 'f').
  - `ready`: pronto / non pronto.
  - `joined_at`: ora di ingresso, usata per decidere chi è il Capo stanza (il più anziano).
  - Vincolo univoco (room_id, player_key) per il rientro, indice univoco su (room_id, lower(trim(nickname))) per evitare omonimi.

2. Sicurezza
- RLS attivo su entrambe le tabelle.
- App senza account (giocatori anonimi): policy pubbliche `TO anon, authenticated`. I dati sono condivisi di natura (gioco di gruppo in cui tutti vedono la stanza), quindi le policy usano USING/WITH CHECK (true); l'accesso in scrittura è comunque mediato dalle funzioni SECURITY DEFINER qui sotto per le operazioni critiche.
- Grant SELECT/INSERT/UPDATE/DELETE su entrambe le tabelle a anon e authenticated.
- Funzioni SECURITY DEFINER (con messaggi d'errore in italiano):
  - `create_room()`: crea una stanza con codice univoco di 4 lettere.
  - `join_room(...)`: ingresso atomico con controlli: codice non trovato, stanza scaduta (oltre 4 ore), partita già iniziata, stanza piena (max 12), nickname già preso. Rientro automatico con lo stesso player_key.
  - `start_game(...)`: inizia la partita solo se ci sono almeno 4 giocatori e tutti sono pronti; imposta phase='started' e started_at.

3. Realtime
- Le due tabelle sono aggiunte alla pubblicazione `supabase_realtime` così i client ricevono gli eventi postgres_changes.
*/

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  phase text NOT NULL DEFAULT 'lobby' CHECK (phase IN ('lobby', 'started')),
  started_at timestamptz,
  last_active_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  player_key text NOT NULL,
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 1 AND 12),
  gender text NOT NULL DEFAULT 'm' CHECK (gender IN ('m', 'f')),
  ready boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, player_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS players_room_nickname_idx
  ON public.players (room_id, lower(trim(nickname)));

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.players TO anon, authenticated;

-- Gioco di gruppo senza account: i dati delle stanze sono condivisi per natura
DROP POLICY IF EXISTS "rooms_select" ON public.rooms;
CREATE POLICY "rooms_select" ON public.rooms FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rooms_insert" ON public.rooms;
CREATE POLICY "rooms_insert" ON public.rooms FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "rooms_update" ON public.rooms;
CREATE POLICY "rooms_update" ON public.rooms FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "rooms_delete" ON public.rooms;
CREATE POLICY "rooms_delete" ON public.rooms FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "players_select" ON public.players;
CREATE POLICY "players_select" ON public.players FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "players_insert" ON public.players;
CREATE POLICY "players_insert" ON public.players FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "players_update" ON public.players;
CREATE POLICY "players_update" ON public.players FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "players_delete" ON public.players;
CREATE POLICY "players_delete" ON public.players FOR DELETE
TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.create_room()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  new_code text;
BEGIN
  LOOP
    new_code := '';
    FOR i IN 1..4 LOOP
      new_code := new_code || substr(alphabet, floor(random() * 24)::int + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rooms WHERE code = new_code);
  END LOOP;
  INSERT INTO public.rooms (code) VALUES (new_code);
  RETURN new_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_room(p_code text, p_player_key text, p_nickname text, p_gender text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.rooms;
  pid uuid;
  cnt int;
BEGIN
  p_gender := CASE WHEN p_gender IN ('m', 'f') THEN p_gender ELSE 'm' END;

  SELECT * INTO r FROM public.rooms WHERE code = upper(trim(p_code));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Codice non trovato. Controlla il codice sulla TV.';
  END IF;

  IF r.last_active_at < now() - interval '4 hours' THEN
    RAISE EXCEPTION 'Stanza scaduta: la TV deve crearne una nuova.';
  END IF;

  -- Rientro automatico con lo stesso ID anonimo (anche a partita iniziata)
  SELECT id INTO pid FROM public.players WHERE room_id = r.id AND player_key = p_player_key;
  IF pid IS NOT NULL THEN
    RETURN pid;
  END IF;

  IF r.phase <> 'lobby' THEN
    RAISE EXCEPTION 'La partita è già iniziata: non puoi entrare ora.';
  END IF;

  SELECT count(*) INTO cnt FROM public.players WHERE room_id = r.id;
  IF cnt >= 12 THEN
    RAISE EXCEPTION 'Stanza piena: massimo 12 giocatori.';
  END IF;

  IF char_length(trim(p_nickname)) < 1 THEN
    RAISE EXCEPTION 'Scrivi un nickname.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.players
    WHERE room_id = r.id AND lower(trim(nickname)) = lower(trim(p_nickname))
  ) THEN
    RAISE EXCEPTION 'Nickname già preso in questa stanza.';
  END IF;

  INSERT INTO public.players (room_id, player_key, nickname, gender)
  VALUES (r.id, p_player_key, trim(p_nickname), p_gender)
  RETURNING id INTO pid;

  UPDATE public.rooms SET last_active_at = now() WHERE id = r.id;
  RETURN pid;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid, p_player_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.rooms;
BEGIN
  SELECT * INTO r FROM public.rooms WHERE id = p_room_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stanza non trovata.';
  END IF;

  IF r.phase = 'started' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = r.id AND player_key = p_player_key) THEN
    RAISE EXCEPTION 'Solo i giocatori della stanza possono iniziare la partita.';
  END IF;

  IF (SELECT count(*) FROM public.players WHERE room_id = r.id) < 4 THEN
    RAISE EXCEPTION 'Servono almeno 4 giocatori per iniziare.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.players WHERE room_id = r.id AND NOT ready) THEN
    RAISE EXCEPTION 'Non tutti i giocatori sono pronti.';
  END IF;

  UPDATE public.rooms
  SET phase = 'started', started_at = now(), last_active_at = now()
  WHERE id = r.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_room() TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.join_room(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text, text) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.start_game(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_game(uuid, text) TO anon, authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
