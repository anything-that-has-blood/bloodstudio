import {
  History as Clock,
  FileCode,
  Folder,
  Play as Go,
  Hammer,
  LayoutDashboard,
  Lightbulb,
  ListTodo,
  Plus,
  RotateCw,
  Search,
} from 'bloodicons/nodes'
import type { Element as Piece } from 'solid-js'
import { createEffect, createMemo, createSignal, For, Match, onCleanup, Show, Switch } from 'solid-js'
import { gone, type Part, remove, type Version, type Whole } from '../api'
import { helperName, KINDS, kindOf, nameOf, open, type Project, partAt, pictureAt, wants } from '../project'
import { go, path } from '../route'
import { type Place, Shell, Wait } from '../Shell'
import { Act, Icon, Trouble, tell, useWork } from '../ui'
import { InClaude, NoClaude, useClaude } from './claude'
import { Behind, Now } from './doing'
import { Sending } from './github'
import { History } from './history'
import { HOME } from './home'
import { IdeaPage } from './idea'
import { LaterPage } from './later'
import { MoreParts } from './more'
import { NewPart } from './new'
import { PartPage } from './part'
import { Play } from './play'
import { Refused, Source, Unkept } from './source'

/** Somebody may have typed an address that is none. */
const plain = (piece: string) => {
  try {
    return decodeURIComponent(piece)
  } catch {
    return piece
  }
}

/** Says what became of a version while somebody was busy with something else. */
function useNews(project: Project) {
  let before: Map<string, Version['state']> | undefined
  createEffect(
    () => project.now()?.versions,
    (all) => {
      if (!all) return
      for (const v of all) {
        const was = before?.get(v.id)
        const name = `${nameOf(project.now(), v.part)?.name}, version ${v.number},`
        const isSeen = path().startsWith(partAt(project.id, v.part))
        const look = {
          text: 'Look at it',
          now: 'Opening it',
          do: async () => go(partAt(project.id, v.part, v.id)),
        }
        if (was === 'going in' && v.state === 'in') tell(`${name} is in the game.`)
        else if (was === 'going in' && v.state !== was && v.trouble && !isSeen) tell(`${name} did not go in.`, look)
        else if (was === 'making' && v.mine && !isSeen && (v.state === 'new' || v.state === 'broken'))
          tell(v.state === 'new' ? `${name} is ready.` : `${name} does not work.`, look)
      }
      before = new Map(all.map((v) => [v.id, v.state]))
    },
  )
}

export function ProjectPage(props: { id: string }) {
  const project = open(props.id)
  useNews(project)
  const at = createMemo(() => path().split('/').slice(3).filter(Boolean).map(plain))
  const part = createMemo(() => (at()[0] === 'part' ? nameOf(project.now(), at()[1] ?? '') : undefined))
  return (
    <Show
      when={project.now()?.id}
      fallback={
        <Shell title="Project" menu={HOME()}>
          <Wait what="Opening the project" lost={project.lost()} again={project.again} />
        </Shell>
      }
    >
      <Switch fallback={<Nothing of={project} />}>
        <Match when={at().length === 0}>
          <Overview of={project} />
        </Match>
        <Match when={at()[0] === 'part' && part()?.id}>
          <PartPage of={project} part={part() as Part} at={at().slice(2)} />
        </Match>
        <Match when={at()[0] === 'made'}>
          <Made of={project} />
        </Match>
        <Match when={at()[0] === 'play'}>
          <Play of={project} />
        </Match>
        <Match when={at()[0] === 'idea'}>
          <IdeaPage of={project} />
        </Match>
        <Match when={at()[0] === 'later'}>
          <LaterPage of={project} />
        </Match>
        <Match when={at()[0] === 'history'}>
          <History of={project} />
        </Match>
        <Match when={at()[0] === 'source'}>
          <Source of={project} at={at().slice(1)} />
        </Match>
        <Match when={at().length === 1 && kindOf(at()[0] ?? '')?.kind}>
          {(kind) => <Kind of={project} kind={kind()} />}
        </Match>
      </Switch>
    </Show>
  )
}

const busy = (p: Whole | undefined) => p?.versions.filter((v) => v.state === 'making') ?? []

export const menuOf = (project: Project): Place[] => {
  const p = project.now()
  const home = `/p/${project.id}`
  const kinds = KINDS.map((k) => ({ ...k, count: p?.parts.filter((one) => one.kind === k.kind).length ?? 0 })).filter(
    (k) => k.count > 0,
  )
  return [
    { text: 'Overview', icon: LayoutDashboard, to: home },
    { text: 'Idea', icon: Lightbulb, to: `${home}/idea` },
    {
      text: 'For later',
      icon: ListTodo,
      to: `${home}/later`,
      count: p?.ideas.filter((i) => i.state === 'new').length ?? 0,
    },
    'line',
    ...kinds.map((k) => ({ text: k.many, icon: k.icon, to: `${home}/${k.kind}`, count: k.count })),
    'line',
    { text: 'Being made', icon: Hammer, to: `${home}/made`, count: busy(p).length },
    { text: 'History', icon: Clock, to: `${home}/history` },
    { text: 'Source', icon: FileCode, to: `${home}/source`, ...(p?.outside.many ? { count: p.outside.many } : {}) },
  ]
}

/** Its address or folder was wrong, so there is no game in it. */
const neverCame = (p: Whole | undefined) => !!p?.trouble && !p.program && !p.old_engine && p.parts.length === 0

/** What the bar above says: which project, and what is going on in it. */
export function Bar(props: { of: Project }) {
  const p = () => props.of.now()
  const made = createMemo(() => busy(p()))
  return (
    <>
      <span class="quiet" aria-hidden="true">
        /
      </span>
      <a class="btn plain name" href={`/p/${props.of.id}`}>
        <span class="cut">{p()?.name}</span>
      </a>
      <Show when={!gone() && props.of.lost()}>
        <span class="wrong" role="alert">
          {props.of.lost()}
        </span>
      </Show>
      <Show when={made()[0]}>
        {(first) => (
          <a class="btn plain push busy" href={partAt(props.of.id, first().part, first().id)}>
            <Icon of={Hammer} />
            <span class="cut">
              {made().length > 1
                ? `${made().length} parts are being made`
                : `${nameOf(p(), first().part)?.name}, being made`}
            </span>
          </a>
        )}
      </Show>
      <Show when={p() && !props.of.may()}>
        <span class="quiet small push cut">You can look and play here</span>
      </Show>
      <Show when={!neverCame(p())}>
        <a class="btn play" href={`/p/${props.of.id}/play`}>
          <Icon of={Go} />
          Play
        </a>
      </Show>
    </>
  )
}

/** A picture of a part, or a quiet place for one that has none yet. */
export function Portrait(props: { of: Project; part: string; picture?: string }) {
  const name = () => props.picture || props.of.portrait(props.part)
  return (
    <Show when={name()} fallback={<span class="portrait" />}>
      <img class="portrait" src={pictureAt(name())} alt="" loading="lazy" />
    </Show>
  )
}

/** The other parts of the same kind, below the menu. */
export function PartList(props: { of: Project; kind: string }) {
  const parts = createMemo(() => props.of.now()?.parts.filter((p) => p.kind === props.kind) ?? [])
  return (
    <section class="parts">
      <h2 class="quiet small">{kindOf(props.kind)?.many}</h2>
      <ul>
        <For each={parts()} keyed={(p) => p.id}>
          {(p) => (
            <li>
              <a
                href={partAt(props.of.id, p().id)}
                aria-current={path().startsWith(partAt(props.of.id, p().id)) ? 'page' : undefined}
              >
                <Portrait of={props.of} part={p().id} />
                <span class="text">{p().name}</span>
                <State of={wants(props.of.versions(p().id))} />
              </a>
            </li>
          )}
        </For>
      </ul>
    </section>
  )
}

export function State(props: { of: '' | 'busy' | 'wants' }) {
  return (
    <Show when={props.of}>
      <i
        class={`dot ${props.of}`}
        role="img"
        aria-label={props.of === 'busy' ? 'being made' : 'a version waits for you'}
      />
    </Show>
  )
}

export function Frame(props: {
  of: Project
  title: string
  about?: string
  actions?: Piece
  right?: Piece
  children: Piece
}) {
  return (
    <Shell
      title={props.title}
      about={props.about}
      menu={menuOf(props.of)}
      bar={<Bar of={props.of} />}
      actions={props.actions}
      right={props.right}
    >
      {props.children}
    </Shell>
  )
}

function Cards(props: { of: Project; parts: Part[] }) {
  return (
    <ul class="cards">
      <For each={props.parts} keyed={(p) => p.id}>
        {(p) => (
          <li>
            <a href={partAt(props.of.id, p().id)}>
              <Portrait of={props.of} part={p().id} />
              <span class="row">
                <strong>{p().name}</strong>
                <State of={wants(props.of.versions(p().id))} />
              </span>
              <span class="quiet small">
                {props.of.now()?.drafts.includes(p().id) ? 'Not in the game yet' : p().about || kindOf(p().kind)?.one}
              </span>
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}

const HOW: Record<string, string> = {
  start: 'Making your new game',
  bring: 'Looking at the files of the game',
  look: 'Building the game and taking pictures of its parts',
  parts: 'Writing down what the parts are',
  put: 'Trying a version in the game',
  numbers: 'Writing numbers into the game',
  ask: 'A helper works',
  warm: 'Getting ready for helpers',
  fast: 'Making the game start faster. You can play it already',
  allow: 'Bringing a change back',
  idea: 'Writing it down in the game',
  back: 'Building and checking the game as it was',
  play: 'Building the whole game',
  fetch: 'Looking for what others changed',
  send: 'Sending the game to where it came from',
  gather: 'Keeping what you changed in the folder',
  engine: 'Trying the game with a newer engine. This takes a few minutes',
}

const FIRST = 'The game is built for the first time. Later it takes a few seconds'
/** A game without moments to look at has no pictures of its parts. */
const FIRST_OF_PARTS = `${FIRST}. Then the pictures of its parts come`
const STOPPED = 'This was stopped, and nothing has changed.'

/** How far the pictures of the parts are. */
const taking = (p: Whole) =>
  `Taking pictures of the parts: ${p.portraits.length} of ${p.parts.length} are there. You can work already`

/** The game is built on a computer of somebody, and none is there. */
export function NoComputer(props: { of: Project }) {
  // Nothing in the project changes when a computer comes or goes.
  const timer = setInterval(() => props.of.now()?.waits && props.of.again(), 5000)
  onCleanup(() => clearInterval(timer))
  return (
    <Show when={props.of.now()?.waits}>
      <p class="note" role="status">
        This waits for a computer that builds it. Start the program there, or{' '}
        <a href="/settings">connect one in the settings</a>. Then it goes on by itself.
      </p>
    </Show>
  )
}

/** What the studio does with this game right now. */
export function Doing(props: { of: Project }) {
  const p = () => props.of.now()
  const work = createMemo(() => p()?.work.find((w) => w.state === 'running') ?? p()?.work[0])
  return (
    <Show when={work()} fallback={<NoComputer of={props.of} />}>
      {(w) => (
        <Show when={!p()?.waits || w().state === 'running'} fallback={<NoComputer of={props.of} />}>
          <div class="stack">
            <p class="row quiet" role="status">
              <i class="spin" />
              {w().about === 'parts'
                ? taking(p() as Whole)
                : w().kind === 'look' && !p()?.page
                  ? p()?.parts.some((part) => part.address)
                    ? FIRST_OF_PARTS
                    : FIRST
                  : (HOW[w().kind] ?? 'Working')}
            </p>
            <Now of={props.of} work={w()} />
          </div>
        </Show>
      )}
    </Show>
  )
}

/** Why the game cannot be shown, and what one can do about it. */
export function Wrong(props: { of: Project }) {
  const mending = useWork()
  const canTryAgain = () => {
    const p = props.of.now()
    return !p?.old_engine && (!p?.page || p.trouble.endsWith(STOPPED))
  }
  return (
    <Show when={props.of.now()?.trouble}>
      <div class="note stack" role="alert">
        <p>{props.of.now()?.trouble}</p>
        <Behind of={props.of} trouble={props.of.now()?.trouble} />
        <Show when={props.of.now()?.old_engine && props.of.may()}>
          <div class="row">
            <Act
              of={mending}
              class="btn main"
              text="Bring the engine up to date"
              now="Beginning"
              sure="The studio tries the game with a newer engine. When it builds and its own checks pass, the game keeps it. Otherwise nothing changes. Begin?"
              do={() => props.of.tell(`/projects/${props.of.id}/engine`)}
            />
          </div>
        </Show>
        <Show when={canTryAgain() && props.of.may()}>
          <div class="row">
            <Act
              of={mending}
              text="Try again"
              now="Trying"
              do={() => props.of.tell(`/projects/${props.of.id}/again`)}
            />
          </div>
        </Show>
        <Trouble of={mending} />
      </div>
    </Show>
  )
}

function Overview(props: { of: Project }) {
  const looking = useWork()
  const p = () => props.of.now() as Whole
  const [making, setMaking] = createSignal(false)
  const [finding, setFinding] = createSignal(false)
  const claude = useClaude()
  const knowsNone = () => !!p().head && !p().program.endsWith('.cases')
  const search = () => p().versions.find((v) => v.part === '_more' && ['making', 'new', 'going in'].includes(v.state))
  const [word, setWord] = createSignal('')
  const found = createMemo(() => {
    const low = word().trim().toLowerCase()
    return p().parts.filter((one) => `${one.name} ${one.about}`.toLowerCase().includes(low))
  })
  return (
    <Frame
      of={props.of}
      title={p().name}
      about={neverCame(p()) ? 'It could not be opened' : 'Pick a part to work on'}
      actions={
        <Show when={!neverCame(p())}>
          <input
            class="input fit"
            type="search"
            aria-label="Find a part"
            placeholder="Find a part"
            value={word()}
            onInput={(e) => setWord(e.currentTarget.value)}
          />
          <Show when={props.of.may()}>
            <Act
              of={looking}
              text="Look at the files again"
              now="Looking"
              icon={RotateCw}
              only
              class="btn icon"
              do={() => props.of.tell(`/projects/${props.of.id}/again`)}
            />
            <Show when={!knowsNone()}>
              <button type="button" class="btn" onClick={() => setFinding(true)}>
                <Icon of={Search} />
                Find more parts
              </button>
              <button type="button" class={p().old_engine ? 'btn' : 'btn main'} onClick={() => setMaking(true)}>
                <Icon of={Plus} />
                New part
              </button>
            </Show>
          </Show>
        </Show>
      }
    >
      <div class="stack wide">
        <Trouble of={looking} at={(what) => what !== 'forget'} />
        <Wrong of={props.of} />
        <Show when={neverCame(p()) && props.of.may()}>
          <p>
            <a href="/open">Open another game</a>, or take this one off the list below.
          </p>
        </Show>
        <Refused of={props.of} />
        <Doing of={props.of} />
        <Sending of={props.of} />
        <Unkept of={props.of} />
        <Show when={p().head && !p().old_engine && props.of.may()}>
          <InClaude
            of={claude}
            words={`I want to work on the project ${props.of.id}, “${p().name}”. Read it, and then ask me what should be different or new.`}
          />
          <NoClaude of={claude} />
        </Show>
        <Show when={knowsNone() && p().page && !p().old_engine && !search()}>
          <div class="note stack">
            <p>
              The studio does not know the mechanics of this game yet, such as how one jumps or shoots. So you see only
              its files here, without pictures. A helper can look through the game and find them. The game itself stays
              as it is.
            </p>
            <Show when={props.of.may()}>
              <div class="row">
                <button type="button" class="btn main" onClick={() => setFinding(true)}>
                  <Icon of={Search} />
                  Find more parts
                </button>
              </div>
            </Show>
          </div>
        </Show>
        <Show when={search()}>
          {(v) => (
            <p class="row quiet" role="status">
              <Show when={v().state === 'making'}>
                <i class="spin" />
              </Show>
              {v().state === 'new'
                ? 'A helper found more parts.'
                : v().state === 'making'
                  ? 'A helper looks for more parts.'
                  : 'More parts go into the game.'}{' '}
              <a href={partAt(props.of.id, v().part, v().id)}>{v().state === 'new' ? 'Look at them' : 'Watch it'}</a>
            </p>
          )}
        </Show>
        <For each={KINDS.filter((k) => found().some((one) => one.kind === k.kind))} keyed={(k) => k.kind}>
          {(k) => (
            <section class="stack">
              <h2>{k().many}</h2>
              <Cards of={props.of} parts={found().filter((one) => one.kind === k().kind)} />
            </section>
          )}
        </For>
        <Show when={word() && found().length === 0}>
          <p class="quiet">No part is called “{word()}”.</p>
        </Show>
        <Show when={p().parts.length === 0 && p().work.length === 0 && !p().trouble}>
          <p class="quiet">The studio found no parts in this game.</p>
        </Show>
        <div class="row quiet small folder">
          <Icon of={Folder} />
          <span class="mono">{p().folder}</span>
          <Show when={props.of.leads()}>
            <Act
              of={looking}
              what="forget"
              class="btn plain"
              text="Take it off the list"
              now="Taking it off"
              sure={`Take ${p().name} off the list? The studio forgets its versions. The folder stays as it is.`}
              do={async () => {
                await remove(`/projects/${props.of.id}`)
                go('/')
              }}
            />
          </Show>
          <Trouble of={looking} at={(what) => what === 'forget'} />
        </div>
      </div>
      <Show when={making()}>
        <NewPart of={props.of} close={() => setMaking(false)} />
      </Show>
      <Show when={finding()}>
        <MoreParts of={props.of} close={() => setFinding(false)} />
      </Show>
    </Frame>
  )
}

function Kind(props: { of: Project; kind: string }) {
  const parts = createMemo(() => props.of.now()?.parts.filter((p) => p.kind === props.kind) ?? [])
  return (
    <Frame of={props.of} title={kindOf(props.kind)?.many ?? ''} about="Open one to see it alone">
      <Cards of={props.of} parts={parts()} />
    </Frame>
  )
}

function Made(props: { of: Project }) {
  const waits = (v: Version) =>
    v.state === 'making' && props.of.now()?.work.find((w) => w.about === v.id)?.state === 'waiting'
  const all = createMemo(() => props.of.now()?.versions.filter((v) => v.state !== 'out') ?? [])
  const list = (text: string, of: () => ReturnType<typeof all>) => (
    <Show when={of().length > 0}>
      <section class="stack">
        <h2>{text}</h2>
        <ul class="lines">
          <For each={of()} keyed={(v) => v.id}>
            {(v) => (
              <li>
                <a class="row" href={partAt(props.of.id, v().part, v().id)}>
                  <Portrait of={props.of} part={v().part} picture={v().picture} />
                  <strong class="cut">{nameOf(props.of.now(), v().part)?.name}</strong>
                  <span class="quiet cut">{v().words}</span>
                  <span class="quiet small push">
                    {v().kind === 'ask' ? helperName(v().helper, v().place) : 'From the sliders'}
                    {!v().mine && v().by ? `, for ${v().by}` : ''}
                  </span>
                </a>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  )
  return (
    <Frame of={props.of} title="Being made" about="What is made now, and what waits for you">
      <Show
        when={all().length > 0}
        fallback={
          <div class="empty">
            <h2>Nothing has been made here yet</h2>
            <p class="quiet">Open a part and ask for a change. You then see a picture of each step.</p>
          </div>
        }
      >
        <div class="stack wide">
          {list('Now', () => all().filter((v) => (v.state === 'making' || v.state === 'going in') && !waits(v)))}
          {list('These begin when a helper is free', () => all().filter(waits).reverse())}
          {list('They wait for you', () => all().filter((v) => v.state === 'new' || v.state === 'broken'))}
          {list('In the game', () => all().filter((v) => v.state === 'in' || v.state === 'was in'))}
        </div>
      </Show>
    </Frame>
  )
}

function Nothing(props: { of: Project }) {
  return (
    <Frame of={props.of} title="Not here">
      <p>
        This part does not exist, or not any more. <a href={`/p/${props.of.id}`}>Go to the overview</a>
      </p>
    </Frame>
  )
}
