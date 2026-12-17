import type { Rect } from '../../shared/tabs'

/** Never trust renderer input, even from our own UI: validate every argument. */
const invalid = (): never => {
  throw new Error('Invalid argument')
}

export function asString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' || value.length > maxLength) return invalid()
  return value
}

export function asBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') return invalid()
  return value
}

export function asInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return invalid()
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function asNumber(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return invalid()
  return Math.min(max, Math.max(min, value))
}

export function asOneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) return invalid()
  return value as T
}

export function asObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid()
  return value as Record<string, unknown>
}

export function asRect(value: unknown): Rect | null {
  if (value === null) return null
  const { x, y, width, height } = asObject(value)
  if (![x, y, width, height].every((n) => typeof n === 'number' && Number.isFinite(n))) return invalid()
  const rect = { x: x as number, y: y as number, width: width as number, height: height as number }
  if (rect.width < 0 || rect.height < 0 || rect.width > 20000 || rect.height > 20000) return invalid()
  return rect
}
