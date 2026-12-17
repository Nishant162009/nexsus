/**
 * Turns a stream of touchpad scroll deltas into one "swipe" per gesture.
 * Pure (no Electron), so it can be tested. Windows keeps sending small "inertia" events after the fingers
 * lift, so after a swipe fires we stay quiet until the stream has paused.
 */
export type SwipeDirection = 'start' | 'end'

export const SWIPE_DISTANCE = 220 // px of sideways movement that counts as a swipe
export const SWIPE_RATIO = 2.2 // must be mostly sideways, not a diagonal scroll
const GAP_MS = 160 // a pause this long ends a gesture
const QUIET_AFTER_FIRE_MS = 300

export class SwipeDetector {
  private x = 0
  private y = 0
  private last = 0
  private fired = false

  /**
   * deltaX is Blink's wheel delta: positive when the content is pushed to the right, which is the way
   * a "go back" swipe moves it. Returns a direction once per gesture, otherwise null.
   */
  feed(deltaX: number, deltaY: number, now: number): SwipeDirection | null {
    const gap = this.last === 0 ? Infinity : now - this.last
    this.last = now
    if (this.fired) {
      if (gap < QUIET_AFTER_FIRE_MS) return null
      this.fired = false
    }
    if (gap > GAP_MS) {
      this.x = 0
      this.y = 0
    }
    this.x += deltaX
    this.y += deltaY
    if (Math.abs(this.x) >= SWIPE_DISTANCE && Math.abs(this.x) > Math.abs(this.y) * SWIPE_RATIO) {
      const direction: SwipeDirection = this.x > 0 ? 'start' : 'end'
      this.x = 0
      this.y = 0
      this.fired = true
      return direction
    }
    return null
  }
}
