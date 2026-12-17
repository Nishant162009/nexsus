import type { Input } from 'electron'
import type { KeyInput } from '../../shared/shortcuts'

export function toKeyInput(input: Input): KeyInput {
  return { key: input.key, control: input.control, shift: input.shift, alt: input.alt, meta: input.meta }
}
