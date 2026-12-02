// Unbothered / 情绪稳定: the stack model (spec new-1.md section 3). Pure: no DOM, no randomness, so the unit test
// runs it as the designer's script did. Units are design px (CSS px at 390 x 844) and seconds.
//
// The head is level 0 at x = 0. Mandarins are levels 1..n, each 30 px above the last. x[k] is each one's resting x.
// One lean value phi for the whole stack and its rate w; level k is drawn at x[k] + phi * 30 * k.

export const LEVEL = 30
export const STEP = 1 / 240
export const MISS = 30
export const CAP = 12
/** a joint slides when the mean of the levels above it is more than this from the one under it */
export const LIMIT = 13
export const LIMIT_HEAD = 18

export type Drop = { kind: 'miss'; o: number } | { kind: 'land'; o: number; n: number }
export type Slide = { from: number; lost: number[]; side: number; kept: number }

export class Stack {
  /** resting x of levels 0..n (x[0] = 0, the head) */
  x: number[] = [0]
  phi = 0
  w = 0
  /** each level's fill ratio of its joint (0..1+), for the shiver warning; joint[j] for j = 1..n */
  load: number[] = [0]

  get n() {
    return this.x.length - 1
  }

  omega() {
    return (2 * Math.PI) / (0.9 + 0.08 * this.n)
  }

  /** where level k is drawn, relative to the head's centre */
  drawnX(k: number) {
    return this.x[k] + this.phi * LEVEL * k
  }

  /** a mandarin arrives `o` px from the one it lands on (the head for the first) */
  drop(o: number): Drop {
    if (Math.abs(o) > MISS) {
      this.w += 0.004 * Math.sign(o)
      return { kind: 'miss', o }
    }
    const n = this.n
    this.x.push(this.x[n] + o)
    this.load.push(0)
    this.w += (0.0016 * o) / (1 + 0.15 * n)
    return { kind: 'land', o, n: n + 1 }
  }

  /** one 1/240 s step; returns the slide if a joint gave way this step */
  step(): Slide | null {
    const W = this.omega()
    // semi-implicit Euler: the rate first, then the lean with the new rate
    this.w += (-W * W * this.phi - 2 * 0.12 * W * this.w) * STEP
    this.phi += this.w * STEP
    return this.check()
  }

  /** stability, from the head up: the first joint past its limit takes everything above it */
  check(): Slide | null {
    const n = this.n
    for (let j = 1; j <= n; j++) {
      let s = 0
      for (let k = j; k <= n; k++) s += this.x[k] + this.phi * LEVEL * (k - j + 1)
      const d = s / (n - j + 1) - this.x[j - 1]
      const lim = j === 1 ? LIMIT_HEAD : LIMIT
      this.load[j] = Math.abs(d) / lim
      if (Math.abs(d) > lim) return this.slide(j, Math.sign(d))
    }
    return null
  }

  /** levels j..n leave toward `side`; the lean is damped */
  slide(j: number, side: number): Slide {
    const lost: number[] = []
    for (let k = j; k <= this.n; k++) lost.push(this.drawnX(k))
    this.x.length = j
    this.load.length = j
    this.phi *= 0.3
    this.w *= 0.3
    return { from: j, lost, side, kept: this.n }
  }

  /** advance t seconds, collecting slides */
  run(t: number, out?: Slide[]) {
    const steps = Math.round(t / STEP)
    for (let i = 0; i < steps; i++) {
      const s = this.step()
      if (s && out) out.push(s)
    }
  }

  reset() {
    this.x = [0]
    this.load = [0]
    this.phi = 0
    this.w = 0
  }
}
