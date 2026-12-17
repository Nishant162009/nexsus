import { useState } from 'react'
import { cn } from '@/lib/cn'

type Op = '+' | '−' | '×' | '÷'
interface Calc { display: string; acc: number | null; op: Op | null; fresh: boolean }

const apply = (a: number, op: Op, b: number): number => (op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b)
const show = (n: number): string => (Number.isFinite(n) ? String(Number(n.toPrecision(12))) : 'Error')
const START: Calc = { display: '0', acc: null, op: null, fresh: true }

function press(c: Calc, key: string): Calc {
  if (/^\d$/.test(key)) {
    if (c.display === 'Error') return { ...START, display: key, fresh: false }
    const display = c.fresh || c.display === '0' ? key : c.display.length < 14 ? c.display + key : c.display
    return { ...c, display, fresh: false }
  }
  if (key === '.') {
    if (c.fresh || c.display === 'Error') return { ...c, display: '0.', fresh: false }
    return c.display.includes('.') ? c : { ...c, display: c.display + '.' }
  }
  if (key === 'C') return START
  if (c.display === 'Error') return START
  if (key === '±') return { ...c, display: c.display.startsWith('-') ? c.display.slice(1) : c.display === '0' ? '0' : '-' + c.display }
  if (key === '%') return { ...c, display: show(Number(c.display) / 100), fresh: true }
  if (key === '=') {
    if (c.acc === null || !c.op) return { ...c, fresh: true }
    return { display: show(apply(c.acc, c.op, Number(c.display))), acc: null, op: null, fresh: true }
  }
  // an operator: finish any pending operation first
  const value = Number(c.display)
  const acc = c.acc !== null && c.op && !c.fresh ? apply(c.acc, c.op, value) : value
  return { display: show(acc), acc: Number.isFinite(acc) ? acc : null, op: key as Op, fresh: true }
}

const KEYS = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '=']

export function CalculatorWidget() {
  const [calc, setCalc] = useState<Calc>(START)
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="truncate rounded-md bg-fg/[0.06] px-3 py-1.5 text-right font-display text-[26px] font-light tabular-nums" aria-live="polite">
        {calc.display}
      </div>
      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {KEYS.map((key) => {
          const isOp = '÷×−+='.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCalc((c) => press(c, key))}
              className={cn(
                'rounded-md transition-colors',
                key === '0' && 'col-span-2',
                isOp ? 'bg-accent font-medium text-accent-fg hover:opacity-90' : 'bg-fg/[0.07] hover:bg-fg/[0.14]'
              )}
            >
              {key}
            </button>
          )
        })}
      </div>
    </div>
  )
}
