// Unbothered / 情绪稳定 (stack.integ.life): a capybara in a hot bath at dusk, mandarins stacked on its flat head,
// each with something written on it in marker. It does not react.
import { useEffect, useRef, useState } from 'react'
import { Hint } from './components/Hint'
import { MoreMenu } from './components/MoreMenu'
import { applyMeta, list, t, tx } from './i18n'
import { startAnalytics, track } from './analytics'
import { arrive, landing, live, parseWords, stats, syncWordsToUrl, trackLanding, wordsFromUrl } from './share'
import { Tag } from './components/Tag'
import { type GameApi, startGame } from './game'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const OG = SHOT === 'og'
const MAX = 12
const OWN = 6

/** The sender's best height (?e=, 1 or 2 digits), when this visit is a recipient's. Read here so the main bundle
 *  need not load cards.ts (the same rule as stackRival there). */
function rivalOf(): number | null {
  if (!landing.recipient && SHOT !== 'rival') return null
  const m = /^\d{1,2}$/.exec(Q.get('e') || '')
  return m ? Number(m[0]) : null
}

type Line = { text: string; id: number; ms: number }

/** dark pills (stack keeps the dark ones in the shared MoreMenu) */
const PILL = 'inline-flex min-h-[34px] items-center rounded-full border border-white/12 bg-[#1C2433]/70 px-[14px] text-[15px] font-medium leading-none text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_4px_14px_rgba(0,0,0,.25)] backdrop-blur-md'

/** Where the hint goes: its default place (80 px from the bottom, centred) is white text on the snowy rocks and runs
 *  into the bucket of oranges, the thing it says to press. It goes on the open water, on a cream pill, to the left
 *  of the bucket (`right` narrows the strip it is centred in). */
const hintTopFor = (): { top: number; right: number } => {
  // the same fit as game.ts: design px (390 x 844) to CSS px
  const W = window.innerWidth
  const H = window.innerHeight
  const desktop = W > H * 1.1
  const s = desktop ? Math.min(1.4, H / 640) : Math.min(W / 390, H / 844)
  const ox = desktop ? W / 2 - 240 * s : (W - 390 * s) / 2
  const oy = H - 844 * s
  // centred on design x 150 (the bucket starts at about 314), top edge at design y 655 (the water runs 612 to 735)
  return { top: Math.round(oy + 655 * s), right: Math.max(0, Math.round(W - 2 * (ox + 150 * s))) }
}

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null)
  const game = useRef<GameApi | null>(null)
  const [initial] = useState(() => wordsFromUrl(MAX).slice(0, OWN))
  const [text, setText] = useState(() => initial.join(', '))
  const [n, setN] = useState(0)
  const [touched, setTouched] = useState(false)
  const [hintTop, setHintTop] = useState(hintTopFor)
  useEffect(() => {
    const on = () => setHintTop(hintTopFor())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const [line, setLine] = useState<Line | null>(null)
  const [card, setCard] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const urlTimer = useRef<number | undefined>(undefined)
  const gaTimer = useRef<number | undefined>(undefined)
  const [rival] = useState(rivalOf)

  const labelsFor = (own: string[]) => [...own.slice(0, OWN), ...list('stack_labels')]

  useEffect(() => {
    applyMeta('stack')
    stats.words = initial
    if (!SHOT) {
      startAnalytics('stack')
      trackLanding({ words: initial.length })
      // a portal visit (pack's mandarins, the ones that did not fit in the boot): a tag below the count (top-[54px])
      // and the line toasts and rival tag (top-[96px]), on the rival tag's paper. arrive() shows it once per page.
      void arrive('stack', ['top-[140px]', 'bg-[#FBF6EA] text-[#2B1C10] font-medium'])
    }
    const g = startGame(
      ref.current!,
      {
        onCount: (k) => setN(k),
        onReady: () => {
          if (SHOT === 'card') {
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('stack', { snap: live.snap?.() ?? null, data: live.data?.() ?? { n: 6, f: 0, y: 0 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          document.body.dataset.ready = '1'
        },
        onFirst() {
          setTouched(true)
        },
        onLine(key, vars, ms) {
          if (!key) return setLine(null)
          setLine({ text: tx(key, vars), id: performance.now(), ms })
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setLine(null), ms)
        },
      },
      labelsFor(initial),
      initial.length,
    )
    game.current = g
    return () => g.dispose()
  }, [])

  const onText = (value: string) => {
    setText(value)
    const words = parseWords(value, MAX).slice(0, OWN)
    stats.words = words
    game.current?.setLabels(labelsFor(words), words.length)
    window.clearTimeout(urlTimer.current)
    urlTimer.current = window.setTimeout(() => syncWordsToUrl(words), 300)
    window.clearTimeout(gaTimer.current)
    if (words.length) gaTimer.current = window.setTimeout(() => track('labels_set', { count: words.length }), 2000)
  }

  const ui = !OG && SHOT !== 'card' && !Q.has('bare')

  return (
    <>
      <canvas ref={ref} />
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#232C3B] object-contain" />}
      {ui && (
        <>
          <input
            value={text}
            maxLength={120}
            placeholder={t('stack_input')}
            enterKeyHint="done"
            aria-label={t('stack_input')}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="fixed left-1/2 top-3 z-20 w-80 max-w-[86vw] -translate-x-1/2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-center text-base text-white placeholder-white/45 placeholder:text-sm outline-none backdrop-blur-md focus:border-white/40 focus:bg-white/20"
          />
          <div className="pointer-events-none fixed inset-x-0 top-[54px] z-10 flex justify-center select-none">
            <span className={`${PILL} tabular-nums`}>{t('stack_count', { n })}</span>
          </div>
        </>
      )}
      {line && ui && (
        <div key={line.id} className="pointer-events-none fixed inset-x-0 top-[96px] z-10 flex justify-center px-6 select-none">
          <span className="max-w-[320px] rounded-2xl bg-[#FBF6EA]/94 px-3.5 py-1.5 text-center text-[15px] font-medium tracking-wide text-[#2B1C10] shadow-[0_4px_14px_rgba(0,0,0,.3)]">{line.text}</span>
        </div>
      )}
      {ui && rival !== null && <Tag text={t('stack_rival', { e: rival })} className="top-[96px]" paper="bg-[#FBF6EA] text-[#2B1C10]" />}
      {!SHOT && <Hint text={t('hint_stack')} hidden={touched} light {...hintTop} />}
      {ui && <MoreMenu current="stack" />}
    </>
  )
}
