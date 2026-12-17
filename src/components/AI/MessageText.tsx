import type { ReactNode } from 'react'

/**
 * Renders a model reply as PLAIN structure only: paragraphs, lists, **bold**, `code` and code blocks.
 * Deliberately no links and no images, and never HTML: a reply influenced by a hostile page must not
 * be able to make NEXUS load an address (a markdown image would leak data to its server) or run markup.
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i} className="font-semibold text-fg">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i} className="rounded bg-fg/[0.09] px-1 py-px font-mono text-[0.92em]">{part.slice(1, -1)}</code>
    return part
  })
}

function paragraph(block: string, key: number): ReactNode {
  const lines = block.split('\n')
  const isList = lines.every((l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l))
  if (isList) {
    return (
      <ul key={key} className="my-1.5 space-y-1">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="shrink-0 text-muted">{/^\s*\d+/.test(l) ? l.trim().match(/^\d+/)?.[0] + '.' : '•'}</span>
            <span className="min-w-0">{inline(l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ''))}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <p key={key} className="my-1.5 whitespace-pre-wrap">
      {lines.map((l, i) => {
        const heading = /^#{1,6}\s+(.*)$/.exec(l)
        return (
          <span key={i}>
            {i > 0 && '\n'}
            {heading ? <strong className="font-semibold text-fg">{inline(heading[1] ?? '')}</strong> : inline(l)}
          </span>
        )
      })}
    </p>
  )
}

export function MessageText({ text }: { text: string }) {
  const parts = text.split(/```[^\n]*\n?/)
  return (
    <div className="select-text break-words leading-relaxed">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="my-2 overflow-x-auto rounded-md bg-fg/[0.07] p-2.5 font-mono text-[12px] leading-snug">{part.replace(/\n$/, '')}</pre>
        ) : (
          part.split(/\n{2,}/).filter((b) => b.trim() !== '').map((block, j) => paragraph(block, i * 1000 + j))
        )
      )}
    </div>
  )
}
