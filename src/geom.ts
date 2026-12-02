// Unbothered: the design space and small helpers. Seen from the side, a little above; design px are CSS px on a
// 390 x 844 phone. Dusk light from the upper left; the lantern is the only warm light besides the fruit.

export const DESIGN_W = 390
export const DESIGN_H = 844
/** the flat top of the head: the shelf the mandarins sit on (centre, width) */
export const SHELF = { x: 205, y: 500, w: 80 }
/** water line */
export const WATER_Y = 612
/** the bath's surface, far rim to near rim */
export const BATH = { y0: 588, y1: 772 }
/** level 1's centre sits this far above the shelf line; each level 30 px above the last */
export const FRUIT_W = 52
export const FRUIT_H = 38
export const LEVEL1_Y = SHELF.y - FRUIT_H / 2 + 5
/** the bucket on the near rim, the lantern post, the floating curl of peel */
export const BUCKET = { x: 320, y: 735 }
export const LANTERN = { x: 42, y: 452 }
export const PEEL = { x: 352, y: 706 }
/** the face: a tap target (head below the shelf) */
export const FACE = { x0: 110, x1: 300, y0: 515, y1: 615 }

export interface View {
  /** design px to CSS px */
  s: number
  ox: number
  oy: number
  w: number
  h: number
  dpr: number
  desktop: boolean
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Small seeded RNG so baked textures are the same on every load. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export const ctx2d = (c: HTMLCanvasElement) => c.getContext('2d')!

/** '#RRGGBB' to [h 0..360, s 0..1, l 0..1] */
export function hsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  return [h, s, l]
}

export const hslStr = (h: number, s: number, l: number, a = 1) =>
  `hsla(${h.toFixed(1)},${(s * 100).toFixed(1)}%,${(clamp(l, 0, 1) * 100).toFixed(1)}%,${a})`

/** mix two '#RRGGBB' colours, t of b */
export function mixHex(a: string, b: string, t: number): [number, number, number] {
  const A = parseInt(a.slice(1), 16)
  const B = parseInt(b.slice(1), 16)
  const ch = (v: number, s: number) => (v >> s) & 255
  return [lerp(ch(A, 16), ch(B, 16), t), lerp(ch(A, 8), ch(B, 8), t), lerp(ch(A, 0), ch(B, 0), t)]
}
