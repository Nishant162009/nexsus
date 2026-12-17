/**
 * Runs INSIDE a web page (through executeJavaScript) and returns its readable text.
 * The page is hostile: this script never trusts or evaluates anything it reads, and the main
 * process treats the result as untrusted again (see shared/aiPrompt.ts).
 * It does not modify the page. It is a plain string so it can be tested in a real browser.
 */
export const EXTRACT_PAGE_SCRIPT = String.raw`(() => {
  const MAX_TOTAL = 400000
  const MAX_SELECTION = 20000
  const SKIP = 'nav, footer, aside, form, header[role="banner"], [role="navigation"], [role="banner"], [role="contentinfo"], [aria-hidden="true"], script, style, noscript, template, svg, canvas, iframe, select, button'
  const BLOCKS = 'h1, h2, h3, h4, h5, h6, p, li, pre, blockquote, td, th, figcaption, dt, dd, summary'
  const visible = (el) => {
    try { return typeof el.checkVisibility === 'function' ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true } catch { return true }
  }
  const text = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
  const root = document.querySelector('article') || document.querySelector('main, [role="main"]') || document.body
  const out = []
  let total = 0
  if (root) {
    const seen = new Set()
    for (const el of root.querySelectorAll(BLOCKS)) {
      if (total > MAX_TOTAL) break
      if (el.closest(SKIP) || !visible(el)) continue
      // A list item that holds a paragraph would otherwise be counted twice.
      let nested = false
      for (let p = el.parentElement; p && p !== root; p = p.parentElement) { if (seen.has(p)) { nested = true; break } }
      if (nested) continue
      const t = text(el)
      if (t.length < 2) continue
      seen.add(el)
      const tag = el.tagName
      const line = /^H[1-6]$/.test(tag) ? '#'.repeat(Number(tag[1])) + ' ' + t : (tag === 'LI' ? '- ' + t : t)
      out.push(line)
      total += line.length + 1
    }
  }
  let body = out.join('\n')
  // Pages built from plain divs: fall back to everything that is visible.
  if (body.length < 200 && document.body) body = (document.body.innerText || '').slice(0, MAX_TOTAL)
  let selection = ''
  try { selection = String(window.getSelection ? window.getSelection().toString() : '').slice(0, MAX_SELECTION) } catch { selection = '' }
  return { title: String(document.title || '').slice(0, 300), url: String(location.href || '').slice(0, 2048), text: body.slice(0, MAX_TOTAL), selection }
})()`
