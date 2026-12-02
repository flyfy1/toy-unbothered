// Unbothered's sound (spec section 6), all synthesised with the AudioEngine. The capybara is silent: it has no
// voice anywhere in here, not even for the yawn.
import { audio } from './engine/AudioEngine'

const quiet = () => document.hidden
const jit = () => 0.95 + Math.random() * 0.1
let waterAt = -1e9

export const sound = {
  unlock() {
    audio.unlock()
  },
  prewarm() {
    audio.prewarm()
  },
  /** fruit on fur or on fruit: a soft sine falling 140 to 90 Hz over 70 ms, 30 ms of noise low-passed at 600 Hz */
  land() {
    if (quiet()) return
    const k = jit()
    audio.tone({ freq: 140 * k, freqEnd: 90 * k, type: 'sine', dur: 0.07, gain: 0.22, attack: 0.002 })
    audio.noise({ dur: 0.03, gain: 0.06, filter: 'lowpass', freq: 600, attack: 0.002 })
  },
  /** a sine falling 300 to 120 Hz over 90 ms, a noise burst band-passed at 1.2 kHz, then two or three quiet blips */
  plop(k = 1, gain = 1, delay = 0) {
    if (quiet()) return
    const j = jit() * k
    audio.tone({ freq: 300 * j, freqEnd: 120 * j, type: 'sine', dur: 0.09, gain: 0.2 * gain, attack: 0.003, delay })
    audio.noise({ dur: 0.12, gain: 0.07 * gain, filter: 'bandpass', freq: 1200 * j, q: 1.2, attack: 0.004, delay })
    const n = 2 + (Math.random() < 0.5 ? 1 : 0)
    for (let i = 0; i < n; i++) audio.tone({ freq: (500 + Math.random() * 300) * j, type: 'sine', dur: 0.04, gain: 0.035 * gain, attack: 0.003, delay: delay + 0.1 + i * 0.07 + Math.random() * 0.03 })
  },
  /** the ear flick: a 3 ms click at gain 0.02 */
  flick() {
    if (quiet()) return
    audio.noise({ dur: 0.003, gain: 0.02, filter: 'highpass', freq: 2000, attack: 0.0005 })
  },
  /** the bath: noise low-passed at 400 Hz, gain 0.01, always on after the first touch (overlapping 6 s swells) */
  water(now: number) {
    if (quiet() || now - waterAt < 4.5) return
    waterAt = now
    audio.noise({ dur: 6.2, gain: 0.01, filter: 'lowpass', freq: 400, attack: 1.4 })
  },
}
