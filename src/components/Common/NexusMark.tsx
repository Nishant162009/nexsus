/** The NEXUS "N" logo, drawn in the theme's accent colour. */
export function NexusMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <path d="M148 372V140l216 232V140" fill="none" stroke="var(--color-accent)" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="148" cy="140" r="34" fill="var(--color-accent)" />
      <circle cx="364" cy="372" r="34" fill="var(--color-accent)" opacity="0.6" />
    </svg>
  )
}
