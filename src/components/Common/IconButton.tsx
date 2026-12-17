import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

interface Props {
  icon: LucideIcon
  label: string
  onClick?: () => void
  disabled?: boolean
}

export function IconButton({ icon: Icon, label, onClick, disabled }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'app-no-drag grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors',
        disabled ? 'cursor-default opacity-40' : 'hover:bg-fg/[0.06] hover:text-fg'
      )}
    >
      <Icon size={16} strokeWidth={1.75} />
    </button>
  )
}
