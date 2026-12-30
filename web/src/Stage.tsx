import { createEffect, createMemo, createSignal, onCleanup, onSettled, untrack } from 'solid-js'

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

/** A way to talk with a game in a frame. */
export function useGame() {
  const [last, setLast] = createSignal<Told>()
  const [wanted, setWanted] = createSignal('')
  const [trouble, setTrouble] = createSignal('')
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
    there,
    /** Whether it says anything at all. */
    awake,
    say,
    go: (at: string) => {
      setWanted(decodeURIComponent(at.split('?')[0] ?? ''))
      setSent((n) => n + 1)
      say(`go ${at}`)
    },
    /** Takes a frame that begins to load a game. */
    hold: (el: HTMLIFrameElement | undefined) => {
      frame = el
      setLast(undefined)
      setSent(0)
      setTrouble('')
    },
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

/** A game in a closed frame, at one address of its sandbox. The frame stays when only the address changes. */
export function Stage(props: { of: Game; page: string; address: string; title: string }) {
  let frame!: HTMLIFrameElement
  let knock: ReturnType<typeof setInterval> | undefined
  const game = untrack(() => props.of)
  const hear = (e: MessageEvent) => game.hear(e)
  addEventListener('message', hear)
  onCleanup(() => {
    clearInterval(knock)
    removeEventListener('message', hear)
    game.hold(undefined)
  })
  const go = () => {
    const [, at] = props.address.split('#')
    if (at) game.go(at)
  }
  const begin = () => {
    clearInterval(knock)
    game.hold(frame)
    if (untrack(address))
      knock = setInterval(() => (untrack(game.awake) ? clearInterval(knock) : game.say('outside')), KNOCK)
  }
  onSettled(() => begin())
  // The project is loaded anew at each change in it. Only another place or a game that wakes up is a reason to go there.
  const page = createMemo(() => props.page)
  const address = createMemo(() => props.address)
  createEffect(page, (_, before) => {
    if (before !== undefined) begin()
  })
  createEffect(
    () => (game.awake() ? address() : ''),
    (to) => {
      if (to) go()
    },
  )
  return (
    <iframe
      ref={frame}
      src={`/look/${page()}/index.html?${AS_WIDE}`}
      title={props.title}
      sandbox="allow-scripts allow-pointer-lock"
      allow="autoplay; gamepad; fullscreen"
    />
  )
}
