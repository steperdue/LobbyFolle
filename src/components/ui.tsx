const SUITS = ['♠', '♥', '♦', '♣'] as const

export function suitFor(index: number): { symbol: string; red: boolean } {
  const symbol = SUITS[index % SUITS.length]
  return { symbol, red: symbol === '♥' || symbol === '♦' }
}

export function Sticker({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-block -rotate-2 rounded-md bg-gold px-3 py-1 font-display text-sm tracking-wide text-ink shadow-md ${className}`}
    >
      {children}
    </span>
  )
}

export function BigButton({
  children,
  onClick,
  disabled,
  variant = 'gold',
  className = '',
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'gold' | 'green' | 'ghost'
  className?: string
}) {
  const styles = {
    gold: 'bg-gold text-ink border-b-[6px] border-wood-800 hover:brightness-105',
    green: 'bg-ok text-white border-b-[6px] border-felt-900 hover:brightness-105',
    ghost: 'bg-transparent text-cream border-2 border-cream/40',
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-xl px-4 py-4 font-display text-lg tracking-wide transition active:translate-y-[3px] active:border-b-0 disabled:translate-y-0 disabled:opacity-40 disabled:active:border-b-[6px] ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function PlayerCard({
  nickname,
  ready,
  online,
  isMe,
  index,
  size = 'md',
}: {
  nickname: string
  ready: boolean
  online: boolean
  isMe?: boolean
  index: number
  size?: 'md' | 'lg'
}) {
  const { symbol, red } = suitFor(index)
  return (
    <div
      className={`card-3d-sm relative flex flex-col items-center justify-center gap-1 border-b-4 border-wood-600 text-center transition ${
        online ? '' : 'opacity-45 grayscale'
      } ${size === 'lg' ? 'min-h-28 p-3' : 'min-h-24 p-2'}`}
    >
      <span className={`absolute left-2 top-1 text-lg leading-none ${red ? 'text-stamp' : 'text-ink'}`}>
        {symbol}
      </span>
      <span className="px-1 font-display text-sm leading-tight break-all text-ink">
        {nickname}
        {isMe && <span className="block text-[10px] font-body font-bold text-stamp">(tu)</span>}
      </span>
      {ready ? (
        <span className="stamp-in stamp text-[10px]">PRONTO</span>
      ) : (
        <span className="text-[11px] font-semibold text-wood-600">
          {online ? 'non pronto' : 'offline'}
        </span>
      )}
    </div>
  )
}

export function Die({ n, className = '' }: { n: number; className?: string }) {
  const dots: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  }
  return (
    <span
      className={`grid aspect-square w-full grid-cols-3 gap-[8%] rounded-lg bg-cream p-[10%] shadow-md ${className}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`rounded-full bg-ink ${dots[n]?.includes(i) ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
    </span>
  )
}
