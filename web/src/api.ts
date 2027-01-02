import { createSignal } from 'solid-js'

export type Role = 'viewer' | 'editor' | 'admin' | 'owner'
export type Workspace = { id: string; name: string; role: Role }
export type Me = {
  inside: boolean
  /** Nobody has made the first account yet. */
  fresh: boolean
  /** Whether these say who somebody is. Without any there are passwords. */
  google: boolean
  github: boolean
  /** Whether anybody may make an account. */
  open: boolean
  user: { id: string; name: string; email: string } | null
  /** Whether this is who runs the studio, and whether they may have workspaces of their own. */
  runs: boolean
  begins: boolean
  /** Whether others may change games on this server. */
  safe: boolean
  workspaces: Workspace[]
  csrf: string
  local: boolean
  version: string
  contact: string
  papers: ('privacy' | 'imprint')[]
}
/** Who is in a workspace, and who was invited. */
export type People = Workspace & {
  people: { id: string; email: string; name: string; role: Role }[]
  invites: { id: string; email: string; role: Role; expires: number }[]
}
export type Project = {
  id: string
  name: string
  kind: 'game' | 'video'
  /** The folder or address that somebody gave. */
  from: string
  trouble: string
  opened: number
  /** How many versions wait for a decision. */
  waiting: number
  picture: string
  parts: { kind: string; many: number }[]
}
/** Whether the studio is connected with GitHub, as whom, and where one says there what it may see. */
export type GitHubState = { connected: boolean; login: string; at: string }
/** The games on this computer that are no project yet, and where new ones go. `looked`: whether the studio has searched. */
export type Games = { looked: boolean; places: string[]; start: string; games: { folder: string; name: string }[] }
/** `runner`: how long ago it asked for work, in milliseconds, or -1. `helpers`: which ones that computer has, `known` once it said so. `fence`: on a server, whether helpers can be kept in. */
export type State = {
  runner: number
  known: boolean
  helpers: string[]
  helper: string
  model: string
  fence: '' | 'on' | 'off'
  /** Those of this person whose helpers work for this studio. A helper there is called `claude@ID`. `desk` is the folder there in which they start Claude Code. */
  computers: { id: string; name: string; near: boolean; desk: string }[]
  /** How many bytes of its disk are free, or -1. `tight`: so few that somebody should do something. */
  room: number
  tight: boolean
  /** Whether the computers of people build the games, and not the server. */
  builds_elsewhere: boolean
  /** The same folder on the computer with the studio, when that is their own. */
  desk: string
}

export type Part = { id: string; kind: string; name: string; about: string; address: string; owns: string[] }
export type Step = { id: number; at: number; words: string; page: string; picture: string; trouble: string }
export type Held = { id: string; at: number; file: string; what: string; state: 'held' | 'allowed' | 'out' }
export type Kept = { name: string; from_: string; to: string; in_game: boolean; place: string }
export type Version = {
  id: string
  part: string
  number: number
  kind: 'numbers' | 'ask'
  state: 'making' | 'new' | 'going in' | 'in' | 'was in' | 'out' | 'broken'
  words: string
  told: string
  helper: string
  /** Who asked for it, and whether that is you. */
  by: string
  mine: boolean
  /** The computer of somebody on which the helper works. Empty: the one with the studio. */
  place: string
  page: string
  address: string
  picture: string
  trouble: string
  cost: number
  begun: number
  until: number
  ended: number
  ready: boolean
  old: boolean
  kept: Kept[]
  /** The parts that it would add to the game, when it looked for some. */
  finds: Part[]
  steps: Step[]
  held: Held[]
}
export type Idea = { id: string; part: string; words: string; state: string; at: number; by: string }
/** Something that the studio does or is about to do. `step_until` is 0 when nobody knows how long it may take, and `computer` is empty for the one of the studio. */
export type Doing = {
  id: string
  kind: string
  state: string
  about: string
  at: number
  began: number
  step: string
  step_at: number
  step_until: number
  computer: string
}
/** All of a project. `now` is the time of the server. */
export type Whole = {
  id: string
  workspace: string
  /** What you may do in it. */
  role: Role
  name: string
  folder: string
  /** The commit that the studio knows as the game. */
  head: string
  page: string
  program: string
  trouble: string
  old_engine: boolean
  /** Whether something cannot go on before a computer is there that builds it. */
  waits: boolean
  now: number
  parts: Part[]
  code: { file: string; names: string[] }[]
  versions: Version[]
  ideas: Idea[]
  work: Doing[]
  /** What did not work lately and has words of a build, the newest first. */
  failed: { id: string; trouble: string }[]
  portraits: { part: string; picture: string }[]
  /** What the person wrote down about the game, for all who work on it. */
  idea: string
  look: string
  /** The page with the whole game. Empty until somebody wanted to play it. */
  play: string
  play_trouble: string
  /** Which parts are not in the game yet. */
  drafts: string[]
  /** The states of the game, the newest first. `at` is in seconds, `version` the one that made it, or empty. */
  past: { commit: string; words: string; at: number; version: string }[]
  /** Where the game came from, such as GitHub. Empty: it lies here. `unsent` is how many changes that place does not have, `away` what did not work there. */
  at: string
  unsent: number
  away: string
  /** The address of changes that could not go in directly. */
  aside: string
  /** Why something newer there is not here yet, or empty. */
  apart: string
  may_send: boolean
  outside: Outside
  /** Whether you see the files of the folder that are not kept yet, and may keep them. */
  may_keep: boolean
}
/** A file of the folder that is not in the history as it is there. The last three cannot be kept. */
export type Loose = { file: string; how: 'new' | 'changed' | 'gone' | 'large' | 'history' | 'engine' }
export type Came = { commit: string; words: string; by: string; at: number }
/** What the studio knows of the folder of the game. `looked` and `at` are when it last looked, and when something last came in, or 0. `new` is how many came in then. */
export type Outside = {
  looked: number
  branch: string
  /** Why nothing can come in now, such as Git in the middle of something. */
  busy: string
  loose: Loose[]
  many: number
  /** Something that somebody wanted did not happen, because of the folder. */
  why: string
  at: number
  new: number
  came: Came[]
  /** What the game had, and has no more since then. */
  gone: Came[]
}
/** A file as text, or why it is not shown. */
export type Text = { how: 'text' | 'change' | 'binary' | 'large'; size: number; text: string }

export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

const words: Record<number, string> = {
  0: 'There is no connection to the studio.',
  401: 'Log in first.',
  403: 'You may not do that here.',
  404: 'This does not exist.',
  408: 'The studio did not answer in time. Check the connection and try again.',
  409: 'Something else is going on there. Try again in a moment.',
  413: 'This is too large.',
  429: 'That was too often. Wait a moment.',
}

/** A proxy in between may answer with a page of its own. */
const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text || 'null')
  } catch {
    throw new Refused(502, 'Something between here and the studio gave a wrong answer. Try again.')
  }
}

const said = (status: number, text: string): string => {
  if (status !== 422) return words[status] ?? 'Something went wrong in the studio. Try again.'
  const first = (parsed(text) as { fields?: { field: string; message: string }[] } | null)?.fields?.[0]
  return first?.message ?? 'Something in there is not right.'
}

const PATIENCE = 30_000

let out = () => {}
/** What to do when the server does not know somebody any more. */
export const whenOut = (look: () => void) => {
  out = look
}

let csrf = ''
export const trust = (token: string) => {
  csrf = token
}

/** Whether the last question found no studio at all. */
const [gone, setGone] = createSignal(false)

export { gone }

/** Asks the server. What comes back is what the server's own types say. */
export async function ask<T>(method: string, path: string, body?: unknown): Promise<T> {
  const stop = AbortSignal.timeout(PATIENCE)
  let res: Response
  let text: string
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
      signal: stop,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    text = await res.text()
    setGone(false)
  } catch {
    const status = stop.aborted ? 408 : 0
    if (status === 0) setGone(true)
    throw new Refused(status, words[status] ?? '')
  }
  if (res.status === 401) out()
  if (!res.ok) throw new Refused(res.status, said(res.status, text))
  return parsed(text) as T
}

export const get = <T>(path: string) => ask<T>('GET', path)
export const post = <T = unknown>(path: string, body: unknown = {}) => ask<T>('POST', path, body)
export const patch = <T = unknown>(path: string, body: unknown) => ask<T>('PATCH', path, body)
export const remove = <T = unknown>(path: string) => ask<T>('DELETE', path, {})

export const why = (error: unknown): string => (error instanceof Error ? error.message : 'Something went wrong.')

export const ago = (at: number): string => {
  const minutes = Math.round((Date.now() - at) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
