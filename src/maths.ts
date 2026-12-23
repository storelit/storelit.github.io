export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** How far `x` is on its way from `a` to `b`, 0 to 1. */
export const part = (x: number, a: number, b: number) => clamp((x - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const easeIn = (t: number) => t * t * t
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2)
/** Goes a little too far and comes back. */
export const settle = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2
export const RAD = Math.PI / 180
/** Moves towards a goal at the same pace whatever the frame rate. */
export const damp = (from: number, to: number, pace: number, seconds: number) =>
  mix(from, to, 1 - Math.exp(-pace * seconds))
/** Always the same "random" number for the same n. */
export const chance = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
