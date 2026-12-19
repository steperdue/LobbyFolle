export function Tape({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`inline-block -rotate-2 bg-tape px-3 py-1 font-display text-ink shadow-sm ${className}`}
    >
      {children}
    </span>
  )
}

export function BigButton({
  children,
  onClick,
  disabled,
  variant = 'tape',
  className = '',
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'tape' | 'ghost' | 'ok'
  className?: string
}) {
  const styles = {
    tape: 'bg-tape text-ink',
    ok: 'bg-ok text-white',
    ghost: 'bg-transparent text-white border-2 border-mut',
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded px-4 py-4 font-display text-lg transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  )
}
