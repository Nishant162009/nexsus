import { EyeOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Workspace } from '../../../shared/tabs'

/** Round-cornered badge of a workspace: its icon (or first letter) on its colour. */
export function WorkspaceAvatar({ workspace, active, size = 28, className }: { workspace: Workspace; active: boolean; size?: number; className?: string }) {
  const coloured = workspace.color !== ''
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-lg font-display font-semibold transition-colors',
        !coloured && (active ? 'bg-accent text-accent-fg' : 'bg-fg/[0.08] text-muted'),
        coloured && !active && 'opacity-70',
        className
      )}
      style={{ width: size, height: size, fontSize: size * 0.46, ...(coloured ? { backgroundColor: workspace.color, color: '#0b0b0d' } : {}) }}
    >
      {workspace.private ? <EyeOff size={size * 0.5} strokeWidth={1.75} /> : workspace.icon || workspace.name.charAt(0).toUpperCase()}
    </span>
  )
}
