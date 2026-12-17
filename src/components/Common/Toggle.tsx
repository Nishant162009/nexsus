import { cn } from '@/lib/cn'

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-[background-color,box-shadow] duration-200',
        checked ? 'bg-accent shadow-[0_0_14px_-2px_var(--color-accent)]' : 'bg-fg/[0.16]'
      )}
    >
      <span
        className={cn(
          'absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-md transition-[left,transform] duration-200 [transition-timing-function:cubic-bezier(.3,1.4,.5,1)]',
          checked ? 'left-[23px]' : 'left-[3px]'
        )}
      />
    </button>
  )
}
