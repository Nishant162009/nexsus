import type { ReactNode } from 'react'

export function PageShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col px-8 pb-4 pt-7">
      <header className="mb-5 flex shrink-0 items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4 pr-1">{children}</div>
    </div>
  )
}
