import { createEffect, createMemo, createSignal, onCleanup, onSettled, Show, untrack } from 'solid-js'
import { lack } from './graphics'

export type Knob = {
  name: string
  kind: 'number' | 'yes' | 'choice' | 'press'
  value: string
  first: string
  low: number
  high: number
  all: string[]
}
/** What the sandbox in the game says of itself. */
export type Told = {
  case: string
  address: string
  about: string
  facts: string
  /** How many times it went where it was sent. Older engines do not say it. */
  gone?: number
  still: boolean
  seconds: number
  knobs: Knob[]
  faults: string[]
}

const OURS = 'sandbox '
/** So often a game that starts is asked whether it listens already. */
const KNOCK = 200
/** After so many milliseconds without a word one may begin it again. */
const LATE = 60_000

/** A way to talk with a game in a frame. */
export function useGame() {
  const [last, setLast] = createSignal<Told>()
  const [wanted, setWanted] = createSignal('')
  const [trouble, setTrouble] = createSignal('')
  const [late, setLate] = createSignal(false)
  /** How many times somebody began it again. */
  const [round, setRound] = createSignal(0)
  let frame: HTMLIFrameElement | undefined
  const say = (words: string) => frame?.contentWindow?.postMessage({ bloodbit: OURS + words }, '*')
  /** How many times this frame was sent somewhere. */
  const [sent, setSent] = createSignal(0)
  /** It begins with its first case, which nobody asked for. Until it is where it was sent it counts as not there, or a slider that somebody moves meanwhile would be lost. */
  const told = createMemo(() => {
    const now = last()
    return now && now.case === wanted() && (now.gone ?? sent()) === sent() ? now : undefined
  })
  const there = createMemo(() => told() !== undefined)
  const awake = createMemo(() => last() !== undefined)
  return {
    told,
    trouble,
    late,
    setLate,
    there,
    /** Whether it says anything at all. */
    awake,
    say,
    go: (at: string) => {
      setWanted(decodeURIComponent(at.split('?')[0] ?? ''))
      setSent((n) => n + 1)
      setTrouble('')
      say(`go ${at}`)
    },
    round,
    /** Takes a frame that begins to load a game. */
    hold: (el: HTMLIFrameElement) => {
      frame = el
      setLast(undefined)
      setSent(0)
      setTrouble('')
      setLate(false)
    },
    /** A frame is gone. The next one may be there already. */
    leave: (el: HTMLIFrameElement) => {
      if (frame !== el) return
      frame = undefined
      setLast(undefined)
      setSent(0)
    },
    /** Loads it anew. */
    again: () => setRound((n) => n + 1),
    hear: (e: MessageEvent) => {
      if (!frame || e.source !== frame.contentWindow) return
      const words = (e.data as { bloodbit?: unknown } | null)?.bloodbit
      if (typeof words !== 'string' || !words.startsWith(OURS)) return
      try {
        // It comes from the game, which is a stranger: it is only ever shown as text.
        const said = JSON.parse(words.slice(OURS.length)) as Told | { error: string }
        if ('error' in said) setTrouble(String(said.error))
        else setLast(() => said)
      } catch {
        // Not for us.
      }
    },
  }
}
export type Game = ReturnType<typeof useGame>

/** The menus of the game look as in a window of this width, only smaller. Otherwise they would lie over each other. */
const AS_WIDE = 'BLOODBIT_LAID=1280'

/** Marks the game that has the keys. In CSS a frame has no focus any more as soon as something in it does. */
const markKeys = () => {
  for (const frame of document.querySelectorAll('.stage > iframe'))
    frame.classList.toggle('keys', frame === document.activeElement)
}
// The window loses the keys to a frame just before the page knows which one it is.
const markSoon = () => setTimeout(markKeys)
addEventListener('blur', markSoon)
addEventListener('focus', markSoon)
document.addEventListener('focusin', markSoon)

type Place = { of: Game; page: string; address: string; title: string }

/** A game in a closed frame, at one address of its sandbox. The frame stays when only the address changes. Another program gets another frame: in the same one the game
 * from before still answers while the next one loads, and nobody would ask that one any more. */
export function Stage(props: Place) {
  const which = createMemo(() => props.page && `${props.page} ${props.of.round()}`)
  return (
    <Show when={which()} keyed>
      {(_) => <Framed of={props.of} page={untrack(() => props.page)} address={props.address} title={props.title} />}
    </Show>
  )
}

function Framed(props: Place) {
  let frame!: HTMLIFrameElement
  let knock: ReturnType<typeof setInterval> | undefined
  const game = untrack(() => props.of)
  const hear = (e: MessageEvent) => game.hear(e)
  addEventListener('message', hear)
  onCleanup(() => {
    clearInterval(knock)
    clearTimeout(wait)
    removeEventListener('message', hear)
    game.leave(frame)
  })
  const go = () => {
    const [, at] = props.address.split('#')
    if (at) game.go(at)
  }
  let wait: ReturnType<typeof setTimeout> | undefined
  onSettled(() => {
    game.hold(frame)
    wait = setTimeout(() => game.setLate(true), LATE)
    if (untrack(address))
      knock = setInterval(() => (untrack(game.awake) ? clearInterval(knock) : game.say('outside')), KNOCK)
  })
  // The project is loaded anew at each change in it. Only another place or a game that wakes up is a reason to go there.
  const address = createMemo(() => props.address)
  createEffect(
    () => (game.awake() ? address() : ''),
    (to) => {
      if (to) go()
    },
  )
  return (
    <>
      <Enter />
      <iframe
        ref={frame}
        src={`/look/${props.page}/index.html?${AS_WIDE}`}
        title={props.title}
        sandbox="allow-scripts allow-pointer-lock"
        allow="autoplay; gamepad; fullscreen"
      />
    </>
  )
}

/** The Tab key goes past a game, because nothing in it takes the keys by itself. So this lies before each, and shows itself to those who come by keyboard. */
export function Enter() {
  return (
    <button
      type="button"
      class="btn enter"
      onClick={(e) => e.currentTarget.parentElement?.querySelector('iframe')?.focus()}
    >
      Play with the keys
    </button>
  )
}

/** What lies over a game that does not show itself yet: that it comes, or why not. */
export function Begins(props: { of: Game }) {
  const stuck = () => props.of.trouble() || (props.of.late() ? 'It takes longer than usual.' : '')
  return (
    <Show
      when={lack() || stuck()}
      fallback={
        <p class="over" role="status" data-over-picture="">
          <i class="spin" /> It begins in a moment
        </p>
      }
    >
      {(why) => (
        <div class="over" role="alert" data-over-picture="">
          {why()}
          <Show when={!lack()}>
            <button type="button" class="btn" onClick={() => props.of.again()}>
              Begin again
            </button>
          </Show>
        </div>
      )}
    </Show>
  )
}
