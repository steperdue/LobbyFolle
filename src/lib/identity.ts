const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

export function getPlayerKey(): string {
  let key = localStorage.getItem('spifferata_player_key')
  if (!key) {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    localStorage.setItem('spifferata_player_key', key)
  }
  return key
}

export function roomCodeFromUrl(): string {
  const c = new URLSearchParams(location.search).get('c') || ''
  return c.toUpperCase().replace(new RegExp(`[^${ALPHABET}]`, 'g'), '').slice(0, 4)
}

export function cleanNickname(raw: string): string {
  return raw.trim().slice(0, 12)
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((ch) => ALPHABET.includes(ch))
    .slice(0, 4)
    .join('')
}

export function secondsSince(iso: string | null): number {
  if (!iso) return 0
  return Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
}
