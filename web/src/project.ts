import type { IconNode } from 'bloodicons/nodes'
import { AudioLines, Box, Clapperboard, Gamepad2, Grid3x3, Palette, Sun } from 'bloodicons/nodes'
import { createSignal, onCleanup } from 'solid-js'
import { get, type Outside, type Part, post, Refused, type State, type Version, type Whole, why } from './api'
import { pick } from './me'
import { tell as say } from './ui'

/** The kinds of parts, in the order of the menu. */
export const KINDS: { kind: string; one: string; many: string; icon: IconNode }[] = [
  { kind: 'mechanic', one: 'Mechanic', many: 'Mechanics', icon: Gamepad2 },
  { kind: 'scene', one: 'Scene', many: 'Scenes', icon: Clapperboard },
  { kind: 'model', one: 'Model', many: 'Models', icon: Box },
  { kind: 'material', one: 'Material', many: 'Materials', icon: Palette },
  { kind: 'texture', one: 'Texture', many: 'Textures', icon: Grid3x3 },
  { kind: 'sound', one: 'Sound', many: 'Sounds', icon: AudioLines },
  { kind: 'look', one: 'Light and sky', many: 'Light and sky', icon: Sun },
]
/** Whether a part is a file of the game, such as a sound. What moves on its page then is only for looking. */
export const isFile = (part: Part) => part.owns.includes((part.address.split('#')[1] ?? '').split('?')[0] ?? '')
/** What is no part, but has versions like one: each of them adds parts to the game. */
export const isSearch = (part: Part) => part.kind === 'search'

export const kindOf = (kind: string) => KINDS.find((k) => k.kind === kind)

/** So many milliseconds until it listens again. */
const AGAIN = 3000

/** So many milliseconds until it looks at the folder again. */
const LOOK = 6000

/** Somebody took it off the list in another window, or it is not for this person any more. */
const isOff = (error: unknown) => error instanceof Refused && error.status === 404
const OFF = 'This game is not in your list any more.'

/** A project that is open. The server says when something changed, and then all of it is loaded again. */
export function open(id: string) {
  const [now, setNow] = createSignal<Whole>()
  const [lost, setLost] = createSignal('')
  /** How far the clock of the server is ahead of ours. */
  const [ahead, setAhead] = createSignal(0)
  let asks: Promise<void> | undefined
  let more = false
  let left = false
  /** Loads it, and ends when what is here is as new as this question. Several changes in a moment are one question. */
  const again = () => {
    if (asks) {
      more = true
      return asks
    }
    asks = (async () => {
      do {
        more = false
        try {
          const next = await get<Whole>(`/projects/${id}`)
          // Whoever left it meanwhile may be in another workspace by now.
          if (left) return
          setLost('')
          const known = now()?.outside.at
          if (known !== undefined && next.outside.at > known) say(cameIn(next.outside))
          setAhead(next.now - Date.now())
          setNow(() => next)
          pick(next.workspace)
        } catch (error) {
          if (isOff(error)) leave()
          setLost(isOff(error) ? OFF : why(error))
        }
      } while (more)
      asks = undefined
    })()
    return asks
  }
  let line: EventSource | undefined
  let later: ReturnType<typeof setTimeout> | undefined
  const listen = () => {
    line = new EventSource(`/api/projects/${id}/live`)
    line.onopen = () => again()
    line.addEventListener('changed', () => again())
    // The browser tries again by itself, but not after a wrong answer, such as that of a proxy while the studio starts.
    line.onerror = () => {
      // It says whether the studio is gone, and the line above every page then tells.
      again()
      if (left || line?.readyState !== EventSource.CLOSED) return
      clearTimeout(later)
      later = setTimeout(listen, AGAIN)
    }
  }
  listen()
  // Whoever comes back from their editor wants to see at once what they did there.
  const look = () => {
    if (document.visibilityState === 'visible' && now() && may())
      post(`/projects/${id}/look`).catch((error) => {
        if (isOff(error)) again()
      })
  }
  const looking = setInterval(look, LOOK)
  addEventListener('focus', look)
  document.addEventListener('visibilitychange', look)
  const leave = () => {
    left = true
    clearInterval(looking)
    removeEventListener('focus', look)
    document.removeEventListener('visibilitychange', look)
    clearTimeout(later)
    line?.close()
  }
  onCleanup(leave)
  again().then(look)
  /** Asks the server to do something, and ends when the page shows what came of it. So nobody can press the same button twice in between. */
  const tell = async <T = unknown>(path: string, body?: unknown) => {
    const got = await post<T>(path, body)
    await again()
    return got
  }

  const portrait = (part: string) => now()?.portraits.find((p) => p.part === part)?.picture ?? ''
  const versions = (part: string) => now()?.versions.filter((v) => v.part === part && v.state !== 'out') ?? []
  /** Whether one may change something here, and not only look. */
  const may = () => now()?.role !== 'viewer'
  /** Whether one may decide about the project itself. */
  const leads = () => now()?.role === 'owner' || now()?.role === 'admin'
  return { id, now, lost, again, tell, ahead, portrait, versions, may, leads }
}
export type Project = ReturnType<typeof open>

const cameIn = (o: Outside) => {
  if (o.new === 0) return 'The game is in another state now: somebody changed that outside.'
  return o.new === 1 ? `“${o.came[0]?.words}” came in from outside.` : `${o.new} changes came in from outside.`
}

/** Words that go along to the page of a part, where the person can still change them. The idea on the list is done when they are asked for. */
export const wish: { now: { part: string; words: string; idea: string } | undefined } = { now: undefined }

export const pictureAt = (name: string) => `/pictures/${name}`
export const partAt = (project: string, part: string, version = '') =>
  `/p/${project}/part/${encodeURIComponent(part)}${version ? `/${version}` : ''}`

/** What a part wants from the person: `busy` while something is made, `wants` when a version waits for a decision. */
export const wants = (all: Version[]): '' | 'busy' | 'wants' =>
  all.some((v) => v.state === 'making' || v.state === 'going in')
    ? 'busy'
    : all.some((v) => v.state === 'new' && !v.trouble)
      ? 'wants'
      : ''

export const nameOf = (p: Whole | undefined, part: string): Part | undefined => p?.parts.find((one) => one.id === part)

export const HELPERS: Record<string, string> = {
  own: 'Your own helper',
  claude: 'Claude Code',
  codex: 'Codex',
  session: 'Claude Code',
}
export const helperName = (kind: string, place = '') => `${HELPERS[kind] ?? 'The helper'}${place && ` on ${place}`}`
/** What somebody asked, and who it was when it was not you. */
export const askedBy = (v: Version) => (v.mine || !v.by ? 'What you asked' : `What ${v.by} asked`)
/** The same for one that somebody can choose. */
export const helperOf = (id: string, computers: State['computers'] = []) => {
  const [kind = '', place] = id.split('@')
  return helperName(kind, computers.find((c) => c.id === place)?.name)
}

/** Minutes and seconds, such as 4:05. */
export const span = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
