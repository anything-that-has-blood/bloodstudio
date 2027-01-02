import {
  ArrowUp,
  Check,
  Columns2,
  Lock,
  Maximize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
} from 'bloodicons/nodes'
import type { Element as Piece } from 'solid-js'
import { createEffect, createMemo, createSignal, For, onCleanup, Show, untrack } from 'solid-js'
import { type Held, type Part, patch, post, type Step, type Version, type Whole } from '../api'
import { draft } from '../draft'
import { lack } from '../graphics'
import { me } from '../me'
import { askedBy, helperName, isFile, isSearch, kindOf, type Project, partAt, pictureAt, span, wish } from '../project'
import { go, onward } from '../route'
import { Shell } from '../Shell'
import { Begins, type Game, type Knob, Stage, useGame } from '../Stage'
import { Act, Icon, Sheet, Trouble, tell, tellWhy, useWork, type Work } from '../ui'
import { InClaude, useClaude } from './claude'
import { Compare } from './compare'
import { Behind, Now } from './doing'
import { Newest } from './github'
import { HelperNote, useHelper } from './helper'
import { Bar, Doing, menuOf, NoComputer, PartList, Wrong } from './project'

/** The game as it is counts as a version, too. */
export type Shown = {
  id: string
  name: string
  state: string
  page: string
  address: string
  picture: string
  version?: Version | undefined
}

const STATES: Record<Version['state'], string> = {
  making: 'Being made',
  new: 'New',
  'going in': 'Going into the game',
  in: 'In the game',
  'was in': 'Was in the game',
  out: 'Thrown away',
  broken: 'Does not work',
}

/** All that one can look at for a part, the newest first. */
export const shownOf = (project: Project, part: Part): Shown[] => {
  const p = project.now() as Whole
  const all = project.versions(part.id)
  const inside = all.find((v) => v.state === 'in')
  const game: Shown = {
    id: 'game',
    name: 'In the game',
    state: inside ? inside.words : 'As it is now',
    page: p.page,
    address: part.address,
    picture: project.portrait(part.id),
    version: inside,
  }
  const rest = all
    .filter((v) => v.state !== 'in')
    .map((v) => ({
      id: v.id,
      name: `Version ${v.number}`,
      state: v.state === 'new' ? v.words : STATES[v.state],
      page: v.page,
      address: v.address,
      picture: v.picture,
      version: v,
    }))
  // A new part is not in the game before one of its versions is.
  return p.drafts.includes(part.id) ? rest : [...rest, game]
}

export function PartPage(props: { of: Project; part: Part; at: string[] }) {
  const all = createMemo(() => shownOf(props.of, props.part))
  const picked = createMemo(() => {
    const id = props.at[0]
    const same = id && all().find((s) => s.id === id || s.version?.id === id)
    if (same) return same
    // Without a wish: what waits for the person, and else the game.
    return (
      all().find((s) => s.version && ['making', 'going in', 'new'].includes(s.version.state)) ?? (all().at(-1) as Shown)
    )
  })
  /** The address names a version that is not among them. Another one in its place would mislead. */
  const missing = createMemo(() => {
    const id = props.at[0]
    return id && picked().id !== id && picked().version?.id !== id ? id : undefined
  })
  const compared = createMemo(() => (props.at[1] === 'with' ? all().find((s) => s.id === props.at[2]) : undefined))
  const making = () => picked().version?.state === 'making'
  return (
    <Show
      when={compared()}
      fallback={
        <Show when={!missing()} fallback={<Gone of={props.of} part={props.part} id={missing() ?? ''} />}>
          <Show
            when={making() && picked().version?.id}
            keyed
            fallback={<Look of={props.of} part={props.part} all={all()} now={picked()} />}
          >
            {(_) => <Making of={props.of} part={props.part} v={picked().version as Version} />}
          </Show>
        </Show>
      }
    >
      {(other) => <Compare of={props.of} part={props.part} left={other()} right={picked()} />}
    </Show>
  )
}

/** A version that somebody threw away, or that never was. */
function Gone(props: { of: Project; part: Part; id: string }) {
  const bringing = useWork()
  const v = () => props.of.now()?.versions.find((one) => one.id === props.id)
  return (
    <Shell
      title={props.part.name}
      bar={<Bar of={props.of} />}
      menu={menuOf(props.of)}
      list={isSearch(props.part) ? undefined : <PartList of={props.of} kind={props.part.kind} />}
    >
      <p>
        {v() ? `Version ${v()?.number} is thrown away.` : 'This version does not exist.'}{' '}
        <a href={partAt(props.of.id, props.part.id)}>Go to {props.part.name}</a>
      </p>
      <Show when={v() && props.of.may()}>
        <Act
          of={bringing}
          what="back"
          text="Bring it back"
          now="Bringing it back"
          do={() => props.of.tell(`/versions/${props.id}/back`)}
        />
      </Show>
      <Trouble of={bringing} />
    </Shell>
  )
}

const about = (part: Part, now: Shown) => {
  if (isSearch(part) && now.id === 'game') return 'What a helper found in this game'
  const kind = isSearch(part) ? 'Found by a helper' : (kindOf(part.kind)?.one ?? 'Part')
  if (now.id === 'game') return `${kind}, as it is in the game`
  return `${kind}, ${now.name.toLowerCase()}, ${STATES[now.version?.state ?? 'new'].toLowerCase()}`
}

/** One version of a part: play it, change its numbers, and decide. */
function Look(props: { of: Project; part: Part; all: Shown[]; now: Shown }) {
  const game = useGame()
  // Why one version did not go in says nothing about the next one.
  const at = createMemo(() => `${props.part.id} ${props.now.id}`)
  const deciding = createMemo(() => at() && useWork())
  const v = () => props.now.version
  const finds = () => v()?.finds ?? []
  const [opened, setOpened] = createSignal<string>()
  const one = () => finds().find((f) => f.id === opened()) ?? finds()[0]
  const now = createMemo(() => ({ ...props.now, address: one()?.address ?? props.now.address }))
  const isNew = () => props.now.id !== 'game' && v()?.state === 'new'
  const other = () => props.all.find((s) => s.id !== props.now.id && s.page)
  const isDraft = () => props.of.now()?.drafts.includes(props.part.id)
  const compare = () => {
    const to = props.now.id === 'game' || isDraft() ? other() : props.all.at(-1)
    return to && partAt(props.of.id, props.part.id, `${props.now.id}/with/${to.id}`)
  }
  return (
    <Shell
      title={props.part.name}
      about={about(props.part, props.now)}
      menu={menuOf(props.of)}
      bar={<Bar of={props.of} />}
      list={isSearch(props.part) ? undefined : <PartList of={props.of} kind={props.part.kind} />}
      actions={
        <>
          <Show when={props.of.may() && (isNew() || v()?.state === 'broken')}>
            <Act
              of={deciding() as Work}
              what="out"
              text="Throw it away"
              now="Throwing it away"
              do={async () => {
                const gone = v() as Version
                const on = onward()
                await post(`/versions/${gone.id}/out`)
                tell(`Version ${gone.number} is thrown away.`, {
                  text: 'Bring it back',
                  now: 'Bringing it back',
                  do: async () => {
                    await props.of.tell(`/versions/${gone.id}/back`)
                    go(partAt(props.of.id, props.part.id, gone.id))
                  },
                })
                on(isDraft() && props.all.length < 2 ? `/p/${props.of.id}` : partAt(props.of.id, props.part.id))
                await props.of.again()
              }}
            />
          </Show>
          <Show when={other() && compare()}>
            {(to) => (
              <a class="btn" href={to()}>
                Compare
              </a>
            )}
          </Show>
          <Show when={props.of.may() && (isNew() || v()?.state === 'was in' || v()?.state === 'going in')}>
            <Act
              of={deciding() as Work}
              what="in"
              class="btn main"
              text={v()?.state === 'going in' ? 'Going into the game' : 'Put it in the game'}
              now="Putting it in"
              disabled={!v()?.ready || v()?.state === 'going in'}
              do={() => props.of.tell(`/versions/${(v() as Version).id}/put`)}
            />
          </Show>
        </>
      }
      right={<Right of={props.of} part={props.part} now={props.now} game={game} />}
    >
      <div class="look">
        <Trouble of={deciding() as Work} />
        <Show when={v()?.trouble}>
          <div class="note stack" role="alert">
            <p>{v()?.trouble}</p>
            <Behind of={props.of} trouble={v()?.trouble} />
            <Amiss v={v() as Version} may={props.of.may()} />
          </div>
        </Show>
        <Show when={v()?.state === 'going in' && !props.of.now()?.waits}>
          <p class="row quiet" role="status">
            <i class="spin" />
            The game is built with this version, and its own checks run. Then it goes in.
          </p>
          <Show when={props.of.now()?.work.find((w) => w.kind === 'put' && w.about === v()?.id)}>
            {(w) => <Now of={props.of} work={w()} />}
          </Show>
        </Show>
        <Wrong of={props.of} />
        <Show when={!props.of.now()?.page} fallback={<NoComputer of={props.of} />}>
          <Doing of={props.of} />
        </Show>
        <Theatre
          of={props.of}
          now={now()}
          game={game}
          title={`${one()?.name ?? props.part.name}, ${props.now.name.toLowerCase()}`}
          compare={compare()}
        />
        <Show when={finds().length > 0}>
          <Finds of={props.of} v={v() as Version} now={one()?.id} open={setOpened} />
        </Show>
        <Show when={(v()?.held.length ?? 0) > 0}>
          <HeldBack of={props.of} v={v() as Version} may={props.of.may()} />
        </Show>
        <Show when={(v()?.steps.length ?? 0) > 0}>
          <section class="stack">
            <h2>How it came about</h2>
            <Strip steps={(v() as Version).steps} begun={(v() as Version).begun} />
          </section>
        </Show>
        <Versions of={props.of} part={props.part} all={props.all} now={props.now} />
      </div>
    </Shell>
  )
}

/** The parts that a helper found. One looks at each of them before they go into the game. */
function Finds(props: { of: Project; v: Version; now: string | undefined; open: (id: string) => void }) {
  return (
    <section class="stack">
      <h2>What it found</h2>
      <p class="quiet">
        {props.v.state === 'in' ? (
          <>
            These are parts of the game now. <a href={`/p/${props.of.id}`}>Go to the overview</a> to work on one.
          </>
        ) : (
          'Look at each of them. When you put them in the game, they stand on the overview, and you can work on them.'
        )}
      </p>
      <ul class="finds">
        <For each={props.v.finds} keyed={(f) => f.id}>
          {(f) => (
            <li>
              <button
                type="button"
                class="find"
                aria-pressed={f().id === props.now ? 'true' : 'false'}
                onClick={() => props.open(f().id)}
              >
                <strong>{f().name}</strong>
                <span class="quiet">{f().about}</span>
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  )
}

/** What the studio says when the game does not hold with a version. A helper can mend that. */
const FAILED = ['The game has its own checks,', 'The game with this version does not build.']
/** What the program of the helper says when nobody has signed in there. */
const NO_LOGIN = /not logged in/i

/** What somebody can do about a version with trouble. The words go into the field beside it, where one can still change them. */
function Amiss(props: { v: Version; may: boolean }) {
  const mend = () => props.v.state !== 'broken' && FAILED.some((begin) => props.v.trouble.startsWith(begin))
  const place = () => (props.v.place ? `the computer “${props.v.place}”` : me()?.local ? 'this computer' : '')
  const write = (words: string) => setAgain({ part: props.v.part, words })
  return (
    <>
      <Show when={props.v.state === 'broken' && NO_LOGIN.test(props.v.trouble) && place()}>
        <p>
          Open a terminal on {place()}, start <span class="mono">{props.v.helper}</span> there and sign in. Then ask
          again.
        </p>
      </Show>
      <Show when={props.may && (mend() || (props.v.state === 'broken' && props.v.kind === 'ask'))}>
        <div class="row">
          <button
            type="button"
            class="btn"
            onClick={() =>
              write(
                mend()
                  ? `${props.v.words.split('\n')[0]}\nMend what goes wrong with it: ${props.v.trouble}`
                  : props.v.words,
              )
            }
          >
            {mend() ? 'Ask a helper to mend it' : 'Ask for the same again'}
          </button>
        </div>
      </Show>
    </>
  )
}

const PACES: [string, string][] = [
  ['0.25', '1/4'],
  ['0.5', '1/2'],
  ['1', '1'],
]

/** Shows a game as large as the screen. An iPhone cannot do that, so there is no button there. */
export function Fill(props: { stage: () => HTMLElement }) {
  return (
    <Show when={document.fullscreenEnabled}>
      <button
        type="button"
        class="btn plain icon"
        aria-label="Fill the screen"
        title="Fill the screen"
        onClick={async () => {
          await props.stage().requestFullscreen().catch(tellWhy)
          // The keys belong to the game then, and not to this button.
          props.stage().querySelector('iframe')?.focus()
        }}
      >
        <Icon of={Maximize2} />
      </button>
    </Show>
  )
}

/** The game, and what one does with its time. */
function Theatre(props: { of: Project; now: Shown; game: Game; title: string; compare?: string | undefined }) {
  let stage!: HTMLDivElement
  return (
    <section class="theatre" aria-label="The part alone">
      <div class="stage" ref={stage}>
        <Show
          when={props.now.page}
          fallback={
            <Show
              when={props.of.now()?.trouble || props.of.now()?.waits || props.now.version?.trouble}
              fallback={
                <p class="over" role="status">
                  <i class="spin" /> The game is being built
                </p>
              }
            >
              <p class="over">There is nothing to show yet</p>
            </Show>
          }
        >
          {(page) => (
            <Show when={!lack()}>
              <Stage of={props.game} page={page()} address={props.now.address} title={props.title} />
            </Show>
          )}
        </Show>
        <Show when={props.now.page && (lack() || (props.now.address && !props.game.there()))}>
          <Show when={props.now.picture}>
            <img class="cover" src={pictureAt(props.now.picture)} alt="" />
          </Show>
          <Begins of={props.game} />
        </Show>
      </div>
      <Clock games={[props.game]}>
        <Show when={props.compare}>
          {(to) => (
            <a
              class="btn plain icon"
              href={to()}
              aria-label="Compare with another version"
              title="Compare with another version"
            >
              <Icon of={Columns2} />
            </a>
          )}
        </Show>
        <Fill stage={() => stage} />
      </Clock>
    </section>
  )
}

/** Play, stand still, begin again and go slower, for one game or for two at once. `moved`: somebody pressed one of them. */
export function Clock(props: { games: Game[]; moved?: () => void; children?: Piece }) {
  const [pace, setPace] = createSignal('1')
  const say = (words: string) => {
    for (const game of props.games) game.say(words)
  }
  const move = (words: string) => {
    say(words)
    props.moved?.()
  }
  const still = () => props.games[0]?.told()?.still ?? false
  const off = createMemo(() => !props.games.every((g) => g.there()))
  // Another version is another game, which begins with the usual speed.
  createEffect(off, (now) => {
    if (!now && pace() !== '1') say(`pace ${pace()}`)
  })
  return (
    <div class="row clock">
      <button
        type="button"
        class="btn plain icon"
        disabled={off()}
        aria-label={still() ? 'Go on' : 'Stand still'}
        title={still() ? 'Go on' : 'Stand still'}
        onClick={() => move(still() ? 'still no' : 'still')}
      >
        <Icon of={still() ? Play : Pause} />
      </button>
      <button
        type="button"
        class="btn plain icon"
        disabled={off()}
        aria-label="One step on"
        title="One step on"
        onClick={() => move('step')}
      >
        <Icon of={SkipForward} />
      </button>
      <button
        type="button"
        class="btn plain icon"
        disabled={off()}
        aria-label="From the beginning"
        title="From the beginning"
        onClick={() => move('again')}
      >
        <Icon of={RotateCcw} />
      </button>
      <span class="quiet small push">Speed</span>
      <fieldset class="pick" aria-label="Speed">
        <For each={PACES}>
          {([to, text]) => (
            <button
              type="button"
              disabled={off()}
              aria-pressed={pace() === to ? 'true' : 'false'}
              onClick={() => {
                setPace(to)
                say(`pace ${to}`)
              }}
            >
              {text}
            </button>
          )}
        </For>
      </fieldset>
      {props.children}
    </div>
  )
}

function Versions(props: { of: Project; part: Part; all: Shown[]; now: Shown }) {
  return (
    <section class="versions stack">
      <h2>Versions</h2>
      <ul class="strip">
        <For each={props.all} keyed={(s) => s.id}>
          {(s) => (
            <li>
              <a
                href={partAt(props.of.id, props.part.id, s().id)}
                aria-current={s().id === props.now.id ? 'true' : undefined}
              >
                <Show when={s().picture} fallback={<span class="shot" />}>
                  <img class="shot" src={pictureAt(s().picture)} alt="" />
                </Show>
                <span class="row">
                  <strong>{s().name}</strong>
                  <Show when={s().id !== 'game' && s().version?.state === 'new'}>
                    <i class="dot wants" role="img" aria-label="waits for you" />
                  </Show>
                </span>
                <span class="quiet small cut">{s().state}</span>
              </a>
            </li>
          )}
        </For>
      </ul>
    </section>
  )
}

/** What one sees of a step in the strip. */
function OneStep(props: { s: Step; begun: number }) {
  return (
    <>
      <Show when={props.s.picture} fallback={<span class="shot" />}>
        <img class="shot" src={pictureAt(props.s.picture)} alt="" />
      </Show>
      <strong>{span(props.s.at - props.begun)}</strong>
      <span class={`small cut ${props.s.trouble ? 'wrong' : 'quiet'}`}>
        {props.s.trouble ? (props.s.page ? 'No picture' : 'Does not build yet') : props.s.words || 'A step'}
      </span>
    </>
  )
}

/** One picture for each step of a helper. With `pick` one can look at each of them. */
function Strip(props: { steps: Step[]; begun: number; picked?: number | undefined; pick?: (id: number) => void }) {
  // One that builds and has trouble all the same could not be shown.
  const unseen = () => {
    const last = props.steps.at(-1)
    return last?.page ? last.trouble : ''
  }
  return (
    <>
      <ol class="strip film">
        <For each={props.steps} keyed={(s) => s.id}>
          {(s) => (
            <li>
              <Show
                when={props.pick}
                fallback={
                  <div class="step">
                    <OneStep s={s()} begun={props.begun} />
                  </div>
                }
              >
                <button
                  type="button"
                  class="step"
                  aria-pressed={props.picked === s().id ? 'true' : 'false'}
                  onClick={() => props.pick?.(s().id)}
                >
                  <OneStep s={s()} begun={props.begun} />
                </button>
              </Show>
            </li>
          )}
        </For>
      </ol>
      <Show when={unseen()}>
        <p class="note">{unseen()}</p>
      </Show>
    </>
  )
}

/** The names in a file that it is about, or nothing when it is about the whole file. */
const inside = (h: Held) =>
  ['the file', 'a new file', 'the file was taken away'].includes(h.what) ? '' : `${h.what} in `

/** What a helper changed without being asked. It is out until somebody with `may` lets it in. */
function HeldBack(props: { of: Project; v: Version; may: boolean }) {
  const deciding = useWork()
  const [asked, setAsked] = createSignal(false)
  const open = createMemo(() => props.v.held.filter((h) => h.state === 'held'))
  const places = createMemo(() => props.v.held.filter((h) => h.what === 'an address'))
  const done = createMemo(() => props.v.held.filter((h) => h.state !== 'held' && h.what !== 'an address'))
  return (
    <section class="held" aria-label="Held back">
      <For each={open()} keyed={(h) => h.id}>
        {(h) => (
          <div class="row">
            <Icon of={ShieldAlert} size={16} />
            <div>
              <strong>Held back after {span(h().at - props.v.begun)}</strong>
              <p>
                It began to{' '}
                {h().what === 'a new file' ? 'make' : h().what === 'the file was taken away' ? 'take away' : 'change'}{' '}
                {inside(h())}
                <span class="mono">{h().file}</span>. Nobody asked for that.
              </p>
            </div>
            <div class="row push" hidden={!props.may}>
              <Act
                of={deciding}
                what={`${h().id} in`}
                text="Allow it"
                now="Allowing"
                do={() => props.of.tell(`/held/${h().id}`, { allow: true })}
              />
              <Act
                of={deciding}
                what={`${h().id} out`}
                text="Keep it out"
                now="Keeping it out"
                do={() => props.of.tell(`/held/${h().id}`, { allow: false })}
              />
            </div>
          </div>
        )}
      </For>
      <Show when={places().length > 0}>
        <div class="row">
          <Icon of={ShieldAlert} size={16} />
          <div>
            <strong>Not let out</strong>
            <p>
              It wanted to reach{' '}
              <For each={places()} keyed={(h) => h.id}>
                {(h, i) => (
                  <>
                    {i() > 0 ? ', ' : ''}
                    <span class="mono">{h().file}</span>
                  </>
                )}
              </For>
              . A helper reaches only its model and what a game is built from.
            </p>
          </div>
        </div>
      </Show>
      <Trouble of={deciding} />
      <Show when={done().length > 0}>
        <button
          type="button"
          class="btn plain"
          aria-expanded={asked() ? 'true' : 'false'}
          onClick={() => setAsked(!asked())}
        >
          {done().length === 1 ? 'One change was decided' : `${done().length} changes were decided`}
        </button>
        <Show when={asked()}>
          <ul>
            <For each={done()} keyed={(h) => h.id}>
              {(h) => (
                <li class="quiet small">
                  {h().state === 'allowed' ? 'Let in: ' : 'Kept out: '}
                  {inside(h())}
                  <span class="mono">{h().file}</span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
    </section>
  )
}

// ── The right side ──

function Right(props: { of: Project; part: Part; now: Shown; game: Game }) {
  return (
    <>
      <Show when={!isSearch(props.part) && `${props.part.id} ${props.now.id}`} keyed>
        {(_) => <Settings of={props.of} part={props.part} now={props.now} game={props.game} />}
      </Show>
      <Show when={props.game.told()?.facts}>
        <section>
          <h2>What it says</h2>
          <p class="quiet">{props.game.told()?.facts}</p>
        </section>
      </Show>
      <Show when={(props.game.told()?.faults.length ?? 0) > 0}>
        <section>
          <h2>What went wrong in it</h2>
          <For each={props.game.told()?.faults ?? []}>{(f) => <p class="wrong">{f}</p>}</For>
        </section>
      </Show>
      <Show when={props.now.version?.kept.length}>
        <Numbers v={props.now.version as Version} />
      </Show>
      <Show when={props.now.version?.told}>
        <section>
          <h2>What the helper says</h2>
          <p class="quiet">{props.now.version?.told}</p>
        </section>
      </Show>
      <Show when={props.of.may()}>
        <Show when={props.part.id} keyed>
          {(_) => <Ask of={props.of} part={props.part} now={props.now} />}
        </Show>
      </Show>
      <Show when={!isSearch(props.part)}>
        <MadeOf of={props.of} part={props.part} />
      </Show>
    </>
  )
}

/** Where the numbers of a version went. */
function Numbers(props: { v: Version }) {
  return (
    <section>
      <h2>What is different</h2>
      <dl class="facts">
        <For each={props.v.kept}>
          {(k) => (
            <>
              <dt>{k.name}</dt>
              <dd>
                {k.from_} → {k.to}
                <Show when={!k.in_game}>
                  <span class="quiet"> only here, not in the game</span>
                </Show>
              </dd>
            </>
          )}
        </For>
      </dl>
      <Show when={props.v.kept.every((k) => !k.in_game)}>
        <p class="quiet">The game itself has no such number. Ask a helper to give it one.</p>
      </Show>
    </section>
  )
}

const short = (value: string) => {
  const n = Number(value)
  return value !== '' && Number.isFinite(n) ? String(Math.round(n * 1000) / 1000) : value
}

/** All of a knob that does not change while somebody moves it. */
const keyOf = (k: Knob) => [k.kind, k.name, k.low, k.high, ...k.all].join('\n')

const SLIDERS = 'Give this part sliders for the numbers that change how it feels. Leave the numbers as they are.'

/** The sliders of the part. The game follows at once, and only a click keeps them. */
function Settings(props: { of: Project; part: Part; now: Shown; game: Game }) {
  const keeping = useWork()
  const knobs = () => props.game.told()?.knobs ?? []
  const names = createMemo(() => knobs().map(keyOf), {
    equals: (a: string[] | undefined, b: string[]) => a?.join('\n') === b.join('\n'),
  })
  /** What the address of this version says already is no change. */
  const given = createMemo(
    () =>
      new Map(
        (props.now.address.split('?')[1] ?? '')
          .split('&')
          .filter(Boolean)
          .map((one) => one.split('=').map(decodeURIComponent) as [string, string]),
      ),
  )
  // The place in a clip moves by itself, and nothing of it is a number of the game.
  const changed = createMemo(() =>
    isFile(props.part)
      ? []
      : knobs().filter((k) => k.kind !== 'press' && short(k.value) !== short(given().get(k.name) ?? k.first)),
  )
  const back = () => {
    for (const k of changed()) props.game.say(`set ${k.name} ${given().get(k.name) ?? k.first}`)
  }
  const keep = async () => {
    const on = onward()
    const values = changed().map((k) => ({ name: k.name, value: short(k.value) }))
    const made = await props.of.tell<{ id: string }>(
      `/projects/${props.of.id}/parts/${encodeURIComponent(props.part.id)}/keep`,
      {
        from: props.now.id === 'game' ? '' : props.now.id,
        values,
        words: values.map((v) => `${v.name} ${v.value}`).join(', '),
      },
    )
    on(partAt(props.of.id, props.part.id, made.id))
  }
  return (
    <section>
      <div class="row">
        <h2>{isFile(props.part) ? 'Look closer' : 'Settings'}</h2>
        <Show when={changed().length > 0}>
          <button type="button" class="btn plain push" onClick={back}>
            Back to {props.now.id === 'game' ? 'the game' : props.now.name.toLowerCase()}
          </button>
        </Show>
      </div>
      <Show
        when={names().length > 0}
        fallback={
          <>
            <p class="quiet">
              {!props.now.address
                ? 'This game shows no part alone, so there are no sliders. Here one sees the whole game.'
                : props.game.there()
                  ? isFile(props.part)
                    ? 'There is nothing to set here. Say below what should be different.'
                    : 'This part has no sliders. A helper can give it some.'
                  : lack()
                    ? 'They need the game, which this browser cannot show.'
                    : 'They come with the game.'}
            </p>
            <Show when={props.now.address && props.game.there() && !isFile(props.part) && props.of.may()}>
              <button type="button" class="btn" onClick={() => setAgain({ part: props.part.id, words: SLIDERS })}>
                Ask for sliders
              </button>
            </Show>
          </>
        }
      >
        <div class="knobs">
          <For each={names()} keyed={(n) => n}>
            {(n) => <Slider knob={() => knobs().find((k) => keyOf(k) === n())} say={props.game.say} />}
          </For>
        </div>
      </Show>
      <Show when={changed().length > 0 && props.of.may()}>
        <div class="stack">
          <Act of={keeping} class="btn" text="Keep as a version" now="Keeping" icon={Check} do={keep} />
          <Trouble of={keeping} />
        </div>
      </Show>
    </section>
  )
}

function Slider(props: { knob: () => Knob | undefined; say: (words: string) => void }) {
  const first = untrack(props.knob) as Knob
  const now = () => props.knob() ?? first
  // While somebody drags, the hand counts and not what the game told a moment ago.
  const [held, setHeld] = createSignal<string>()
  let rest: ReturnType<typeof setTimeout> | undefined
  const value = () => held() ?? now().value
  const set = (to: string) => props.say(`set ${first.name} ${to}`)
  const name = first.name.slice(0, 1).toUpperCase() + first.name.slice(1)
  // Round steps: what somebody picks becomes a number in the code.
  const fine = 10 ** Math.floor(Math.log10((first.high - first.low || 1) / 100))
  if (first.kind === 'press')
    return (
      <button type="button" class="btn" onClick={() => props.say(`press ${first.name}`)}>
        {name}
      </button>
    )
  if (first.kind === 'yes')
    return (
      <label class="row">
        <input
          type="checkbox"
          checked={now().value === 'yes' || now().value === 'true'}
          onChange={(e) => set(e.currentTarget.checked ? 'yes' : 'no')}
        />
        {name}
      </label>
    )
  if (first.kind === 'choice')
    return (
      <label class="stack">
        {name}
        <select class="input" onChange={(e) => set(e.currentTarget.value)}>
          <For each={first.all}>
            {(one) => (
              <option value={one} selected={one === now().value}>
                {one}
              </option>
            )}
          </For>
        </select>
      </label>
    )
  return (
    <label class="slider">
      <span class="row">
        <span>{name}</span>
        <output class="push quiet">{short(value())}</output>
      </span>
      <input
        type="range"
        aria-label={name}
        min={first.low}
        max={first.high}
        step={fine}
        value={value()}
        style={{ '--at': `${((Number(value()) - first.low) / (first.high - first.low || 1)) * 100}%` }}
        onInput={(e) => {
          clearTimeout(rest)
          setHeld(e.currentTarget.value)
          set(e.currentTarget.value)
        }}
        onChange={() => {
          clearTimeout(rest)
          rest = setTimeout(() => setHeld(undefined), 300)
        }}
      />
      <span class="row quiet small">
        <span>{short(String(first.low))}</span>
        <span class="push">{short(String(first.high))}</span>
      </span>
    </label>
  )
}

const MINUTES = [5, 10, 20, 40, 60]
let lastMinutes = 20
/** Words for the field of a part, from another place on its page. */
const [again, setAgain] = createSignal<{ part: string; words: string }>()

function Ask(props: { of: Project; part: Part; now: Shown }) {
  const asking = useWork()
  const helper = useHelper()
  const claude = useClaude()
  const brought = untrack(() => (wish.now?.part === props.part.id ? wish.now : undefined))
  wish.now = undefined
  let idea = brought?.idea
  const [written, setWords] = untrack(() => draft(`${props.of.id} ${props.part.id}`))
  if (brought) setWords(brought.words)
  const words = () => written() ?? ''
  const [minutes, setMinutes] = createSignal(lastMinutes)
  let field!: HTMLTextAreaElement
  createEffect(again, (more) => {
    if (more?.part !== props.part.id) return
    setAgain(undefined)
    // What somebody wrote meanwhile stays.
    if (!words().includes(more.words)) setWords([words().trim(), more.words].filter(Boolean).join('\n'))
    field.focus()
    field.scrollIntoView({ block: 'nearest' })
  })
  const may = () => words().trim() !== '' && helper.ready()
  /** One filled button in a view is enough: a version that waits has its own. */
  const isSecond = () => props.now.id !== 'game' && props.now.version?.state === 'new'
  const send = async () => {
    const on = onward()
    const made = await post<{ id: string }>(`/projects/${props.of.id}/parts/${encodeURIComponent(props.part.id)}/ask`, {
      from: props.now.id === 'game' ? '' : props.now.id,
      words: words(),
      minutes: minutes(),
    })
    setWords(undefined)
    if (idea) post(`/ideas/${idea}`, { state: 'done' }).catch(tellWhy)
    idea = undefined
    await props.of.again()
    on(partAt(props.of.id, props.part.id, made.id))
  }
  const keep = async () => {
    if (idea) await props.of.tell(`/ideas/${idea}`, { state: 'new', words: words() })
    else await props.of.tell(`/projects/${props.of.id}/ideas`, { words: words(), part: props.part.id })
    setWords(undefined)
    idea = undefined
    tell('It is on the list for later.')
  }
  return (
    <section>
      <h2>Ask for a change</h2>
      <form
        class="ask"
        onSubmit={(e) => {
          e.preventDefault()
          asking.run(send)
        }}
      >
        <textarea
          ref={field}
          rows={3}
          aria-label="What should be different?"
          placeholder="What should be different?"
          value={words()}
          onInput={(e) => setWords(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && may()) asking.run(send)
          }}
        />
        <div class="row">
          <a class="quiet small" href="/settings">
            {helper.name()}
          </a>
          <select
            class="plain push"
            aria-label="How long it may take"
            onChange={(e) => {
              lastMinutes = Number(e.currentTarget.value)
              setMinutes(lastMinutes)
            }}
          >
            <For each={MINUTES}>
              {(m) => (
                <option value={m} selected={m === minutes()}>
                  {m} min
                </option>
              )}
            </For>
          </select>
          <Act
            of={asking}
            what="later"
            class="btn plain"
            text="Keep it for later"
            now="Keeping it"
            disabled={words().trim() === ''}
            do={keep}
          />
          <Act
            of={asking}
            class={isSecond() ? 'btn icon' : 'btn main icon'}
            text="Ask"
            now="Asking"
            icon={ArrowUp}
            only
            disabled={!may()}
          />
        </div>
      </form>
      <Newest of={props.of} when={props.now.id === 'game' && words().trim() !== ''} />
      <Trouble of={asking} />
      <p class="quiet small">
        <HelperNote of={helper}>
          {isSearch(props.part)
            ? 'It makes another version of what it found. The game stays as it is.'
            : 'It makes a new version of this part. Nothing else changes.'}
        </HelperNote>
      </p>
      <Show when={!isSearch(props.part)}>
        <InClaude
          of={claude}
          words={[
            `Project ${props.of.id}, “${props.of.now()?.name}”. Make a version of the part “${props.part.name}” (${props.part.id})${props.now.id === 'game' ? '' : `, from the version ${props.now.id}`}.`,
            words().trim() ? `What I want: ${words().trim()}` : 'Ask me first what should be different.',
          ].join('\n')}
        />
      </Show>
    </section>
  )
}

/** Which files and pieces of code belong to the part. A person can correct it. */
function MadeOf(props: { of: Project; part: Part }) {
  const [open, setOpen] = createSignal(false)
  return (
    <section>
      <div class="row">
        <h2>What it is made of</h2>
        <Show when={props.of.may()}>
          {' '}
          <button
            type="button"
            class="btn plain icon push"
            aria-label="Correct what it is made of"
            title="Correct what it is made of"
            onClick={() => setOpen(true)}
          >
            <Icon of={Pencil} />
          </button>
        </Show>
      </div>
      <Owns owns={props.part.owns} />
      <Show when={open()}>
        <Correct of={props.of} part={props.part} close={() => setOpen(false)} />
      </Show>
    </section>
  )
}

/** Pieces of code under the name of their file. */
function Owns(props: { owns: string[] }) {
  const files = createMemo(() => {
    const all = new Map<string, string[]>()
    for (const o of props.owns) {
      const [file = '', piece] = o.split('#')
      all.set(file, [...(all.get(file) ?? []), ...(piece ? [piece] : [])])
    }
    return [...all]
  })
  return (
    <ul class="owns">
      <For each={files()}>
        {([file, pieces]) => (
          <li>
            <span class="mono">{file}</span>
            <Show when={pieces.length > 0}>
              <span class="quiet small">{pieces.join(', ')}</span>
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}

function Correct(props: { of: Project; part: Part; close: () => void }) {
  const saving = useWork()
  const [name, setName] = createSignal(untrack(() => props.part.name))
  const [owns, setOwns] = createSignal<string[]>(untrack(() => [...props.part.owns]))
  const turn = (one: string, on: boolean) => setOwns(on ? [...owns(), one] : owns().filter((o) => o !== one))
  const save = async () => {
    await patch(`/projects/${props.of.id}/parts/${encodeURIComponent(props.part.id)}`, { name: name(), owns: owns() })
    await props.of.again()
    tell('It is written down in the project.')
    props.close()
  }
  const box = (one: string, text: string) => (
    <label class="row">
      <input type="checkbox" checked={owns().includes(one)} onChange={(e) => turn(one, e.currentTarget.checked)} />
      <span class="mono">{text}</span>
    </label>
  )
  return (
    <Sheet title={`What ${props.part.name} is made of`} wide close={props.close}>
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          saving.run(save)
        }}
      >
        <p class="quiet">A helper may change only what is ticked here. All else in the game stays as it is.</p>
        <label class="stack">
          Name
          <input class="input" value={name()} maxlength={100} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <div class="choices">
          <For each={props.of.now()?.code ?? []}>
            {(c) => (
              <details open={owns().some((o) => o === c.file || o.startsWith(`${c.file}#`))}>
                <summary class="mono">{c.file}</summary>
                {box(c.file, 'the whole file')}
                <For each={c.names}>{(n) => box(`${c.file}#${n}`, n)}</For>
              </details>
            )}
          </For>
        </div>
        <Trouble of={saving} />
        <div class="row">
          <Act of={saving} class="btn main push" text="Save" now="Saving" />
        </div>
      </form>
    </Sheet>
  )
}

// ── While a helper works ──

/** So many milliseconds a helper has to end after somebody stopped it. */
const ENDS = 45_000

function Making(props: { of: Project; part: Part; v: Version }) {
  const working = useWork()
  const [picked, setPicked] = createSignal<number>()
  const [saying, setSaying] = createSignal(false)
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => setNow(Date.now()), 1000)
  onCleanup(() => clearInterval(timer))
  const time = () => now() + props.of.ahead()
  const step = createMemo(
    () => props.v.steps.find((s) => s.id === picked()) ?? props.v.steps.findLast((s) => s.picture),
  )
  /** A helper on the computer of somebody listens only to them. */
  const listens = () => props.of.may() && (props.v.mine || !props.v.place)
  const waits = () => props.of.now()?.work.find((w) => w.about === props.v.id)?.state === 'waiting'
  const whole = () => props.v.until - props.v.begun
  const gone = () => (waits() ? 0 : Math.min(Math.max(time() - props.v.begun, 0), whole()))
  createEffect(
    () => props.v.steps.length,
    () => setPicked(undefined),
  )
  return (
    <Shell
      title={props.part.name}
      about={`Version ${props.v.number}, being made by ${helperName(props.v.helper, props.v.place)}`}
      menu={menuOf(props.of)}
      bar={<Bar of={props.of} />}
      list={isSearch(props.part) ? undefined : <PartList of={props.of} kind={props.part.kind} />}
      actions={
        <>
          <Show when={listens()}>
            <button type="button" class="btn" onClick={() => setSaying(true)}>
              Say something
            </button>
          </Show>
          <Show when={props.of.may()}>
            <Act
              of={working}
              what="stop"
              class="btn main"
              text="Stop and show me"
              now="Stopping"
              do={async () => {
                await post(`/versions/${props.v.id}/stop`)
                // This page goes away as soon as the helper has ended.
                await new Promise((done) => setTimeout(done, ENDS))
                throw new Error('It has not stopped yet. Try again.')
              }}
            />
          </Show>
        </>
      }
      right={
        <>
          <section>
            <h2>{askedBy(props.v)}</h2>
            <p class="quiet">{props.v.words}</p>
          </section>
          <section>
            <div class="row">
              <h2>Time</h2>
              <Show when={listens()}>
                <Act
                  of={working}
                  what="time"
                  class="btn plain push"
                  text="Add 10 minutes"
                  now="Adding"
                  do={() => props.of.tell(`/versions/${props.v.id}/time`, { minutes: 10 })}
                />
              </Show>
            </div>
            <p>
              {span(gone())} of {Math.round(whole() / 60_000)} minutes
            </p>
            <progress max={whole()} value={gone()} aria-label="Time" />
            <p class="quiet small">Then it stops and shows you what it has.</p>
          </section>
          <section>
            <h2>It may change</h2>
            <Show when={isSearch(props.part)} fallback={<Owns owns={props.part.owns} />}>
              <p class="quiet">Only the list of the parts, and how each one is shown alone</p>
            </Show>
          </section>
          <section>
            <h2>It leaves alone</h2>
            <p class="row quiet">
              <Icon of={Lock} size={14} />
              Everything else in the game
            </p>
          </section>
          <Show when={props.v.told}>
            <section>
              <h2>What it does now</h2>
              <p class="quiet">{props.v.told}</p>
            </section>
          </Show>
        </>
      }
    >
      <div class="look">
        <Trouble of={working} />
        <section class="theatre" aria-label="The newest picture">
          <div class="stage">
            <Show
              when={step()?.picture || props.of.portrait(props.part.id)}
              fallback={<p class="over quiet">There is no picture yet</p>}
            >
              {(name) => (
                <img
                  class="cover"
                  src={pictureAt(name())}
                  alt={
                    step()?.picture
                      ? `The part after ${span((step() as Step).at - props.v.begun)}`
                      : 'The part as it is in the game'
                  }
                />
              )}
            </Show>
            <Show when={step() && !step()?.picture}>
              <p class="over" data-over-picture="">
                This step has no picture. {step()?.trouble}
              </p>
            </Show>
            <Show when={!step()}>
              <p class="over" role="status" data-over-picture="">
                <i class="spin" />{' '}
                {waits()
                  ? props.v.place
                    ? `It begins when the helper on ${props.v.place} is free`
                    : 'It begins when another helper is done'
                  : 'It works. The first picture comes with its first step'}
              </p>
            </Show>
          </div>
        </section>
        <Show when={props.v.held.length > 0}>
          <HeldBack of={props.of} v={props.v} may={listens()} />
        </Show>
        <Show when={props.v.steps.length > 0}>
          <Strip steps={props.v.steps} begun={props.v.begun} picked={step()?.id} pick={setPicked} />
        </Show>
        <Ideas of={props.of} part={props.part.id} />
      </div>
      <Show when={saying()}>
        <Say v={props.v} work={working} close={() => setSaying(false)} />
      </Show>
    </Shell>
  )
}

function Ideas(props: { of: Project; part: string }) {
  const all = createMemo(() => props.of.now()?.ideas.filter((i) => i.part === props.part && i.state === 'new') ?? [])
  return (
    <Show when={all().length > 0}>
      <section class="stack">
        <h2>Ideas it had, kept for you</h2>
        <ul class="lines">
          <For each={all()} keyed={(i) => i.id}>
            {(i) => <li>{i().words}</li>}
          </For>
        </ul>
      </section>
    </Show>
  )
}

function Say(props: { v: Version; work: Work; close: () => void }) {
  const [words, setWords] = createSignal('')
  const send = async () => {
    await post(`/versions/${props.v.id}/say`, { words: words() })
    tell('The helper hears it in a moment.')
    props.close()
  }
  return (
    <Sheet title="Say something to the helper" close={props.close}>
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          props.work.run(send, 'say')
        }}
      >
        <textarea
          class="input"
          rows={4}
          aria-label="What you want to say"
          value={words()}
          onInput={(e) => setWords(e.currentTarget.value)}
        />
        <Trouble of={props.work} />
        <div class="row">
          <Act
            of={props.work}
            what="say"
            class="btn main push"
            text="Send"
            now="Sending"
            disabled={words().trim() === ''}
          />
        </div>
      </form>
    </Sheet>
  )
}
