import { ArrowLeft, FileCode, Folder } from 'bloodicons/nodes'
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { ago, type Came, get, type Loose, type Text, type Whole, why } from '../api'
import { draft } from '../draft'
import type { Project } from '../project'
import { Act, Icon, Trouble, useWork } from '../ui'
import { Doing, Frame, Wrong } from './project'

const HOW: Record<Loose['how'], string> = {
  new: 'new',
  changed: 'changed',
  gone: 'deleted',
  large: 'larger than 100 MB, so it stays only here',
  history: 'a folder with a history of its own, so it stays only here',
  engine: 'the engine here is another one than the game asks for. The game keeps its own',
}
const canKeep = (l: Loose) => l.how === 'new' || l.how === 'changed' || l.how === 'gone'
const files = (n: number) => (n === 1 ? 'One file' : `${n} files`)
const size = (n: number) =>
  n < 1000 ? `${n} bytes` : n < 1e6 ? `${(n / 1000).toFixed(1)} kB` : `${(n / 1e6).toFixed(1)} MB`
const inAddress = (path: string) => path.split('/').map(encodeURIComponent).join('/')

/** Why something did not happen, until somebody says that they read it. */
export function Refused(props: { of: Project }) {
  const reading = useWork()
  return (
    <Show when={props.of.now()?.outside.why}>
      {(text) => (
        <div class="note stack" role="alert">
          <p>{text()}</p>
          <div class="row">
            <Act
              of={reading}
              text="I have read it"
              now="Putting it away"
              do={() => props.of.tell(`/projects/${props.of.id}/look`, { seen: true })}
            />
            <Trouble of={reading} />
          </div>
        </div>
      )}
    </Show>
  )
}

/** On the overview: work in the folder that no history has yet. */
export function Unkept(props: { of: Project }) {
  const many = () => props.of.now()?.outside.many ?? 0
  return (
    <Show when={many() > 0}>
      <p class="row">
        <i class="dot warn" />
        <span>
          {files(many())} in the folder {many() === 1 ? 'is' : 'are'} changed and not kept yet.{' '}
          <Show when={props.of.now()?.may_keep}>
            <a href={`/p/${props.of.id}/source`}>Look at {many() === 1 ? 'it' : 'them'}</a>
          </Show>
        </span>
      </p>
    </Show>
  )
}

/** The files of the game, and what people do in its folder with other programs. `at` is empty, or `files` or `changed` with a path. */
export function Source(props: { of: Project; at: string[] }) {
  const home = `/p/${props.of.id}/source`
  const what = createMemo(() => (props.at[0] === 'changed' ? 'changed' : props.at[0] === 'files' ? 'files' : ''))
  const path = createMemo(() => props.at.slice(1).join('/'))
  return (
    <Show when={what() !== 'changed' || !path()} fallback={<One of={props.of} home={home} path={path()} loose />}>
      <Files of={props.of} home={home} path={path()} />
    </Show>
  )
}

/** The runner reads the files, and says with words when it cannot. */
const read = async <T,>(project: string, path: string, loose = false): Promise<T> => {
  const got = await get<T | { error: string }>(
    `/projects/${project}/files?path=${encodeURIComponent(path)}${loose ? '&loose=yes' : ''}`,
  )
  if (got && typeof got === 'object' && 'error' in got) throw new Error(got.error)
  return got as T
}

/** Asks for something from the files, and again when `key` is another one. What was asked before does not count then. */
function opened<T>(key: () => string, ask: () => Promise<T>) {
  const [now, setNow] = createSignal<T>()
  const [lost, setLost] = createSignal('')
  let nth = 0
  const again = async () => {
    const mine = ++nth
    try {
      const got = await ask()
      if (mine !== nth) return
      setLost('')
      setNow(() => got)
    } catch (error) {
      if (mine !== nth) return
      setNow(undefined)
      setLost(why(error))
    }
  }
  createEffect(key, () => {
    again()
  })
  return { now, lost, again }
}

type Filed = { file: string; size: number }

function Files(props: { of: Project; home: string; path: string }) {
  const p = () => props.of.now() as Whole
  const all = opened(
    () => p().head,
    () => read<{ files: Filed[] }>(props.of.id, ''),
  )
  const isFile = createMemo(() => all.now()?.files.some((f) => f.file === props.path) ?? false)
  /** What lies right in this folder: folders first, each with how many files are in it. */
  const here = createMemo(() => {
    const start = props.path ? `${props.path}/` : ''
    const folders = new Map<string, number>()
    const own: Filed[] = []
    for (const f of all.now()?.files ?? []) {
      if (!f.file.startsWith(start)) continue
      const rest = f.file.slice(start.length)
      const cut = rest.indexOf('/')
      if (cut < 0) own.push({ ...f, file: rest })
      else folders.set(rest.slice(0, cut), (folders.get(rest.slice(0, cut)) ?? 0) + 1)
    }
    return { folders: [...folders], own, start }
  })
  return (
    <Show when={!isFile()} fallback={<One of={props.of} home={props.home} path={props.path} />}>
      <Frame of={props.of} title="Source" about="The files of the game, and what you change in its folder">
        <div class="stack wide source">
          <Show when={!props.path}>
            <Wrong of={props.of} />
            <Place of={props.of} />
            <Changed of={props.of} home={props.home} />
            <Arrived of={props.of} />
          </Show>
          <section class="stack">
            <h2>{props.path ? 'Files' : 'All files'}</h2>
            <Show when={props.path}>
              <Way home={props.home} path={props.path} />
            </Show>
            <Show
              when={all.now()}
              fallback={<Reading lost={all.lost()} again={all.again} what="Reading the list of files" />}
            >
              <ul class="lines">
                <For each={here().folders} keyed={(f) => f[0]}>
                  {(f) => (
                    <li>
                      <a class="row" href={`${props.home}/files/${inAddress(here().start + f()[0])}`}>
                        <Icon of={Folder} />
                        <span class="cut">{f()[0]}</span>
                        <span class="quiet small push">{f()[1] === 1 ? '1 file' : `${f()[1]} files`}</span>
                      </a>
                    </li>
                  )}
                </For>
                <For each={here().own} keyed={(f) => f.file}>
                  {(f) => (
                    <li>
                      <a class="row" href={`${props.home}/files/${inAddress(here().start + f().file)}`}>
                        <Icon of={FileCode} />
                        <span class="cut">{f().file}</span>
                        <span class="quiet small push">{size(f().size)}</span>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
              <Show when={here().folders.length === 0 && here().own.length === 0}>
                <p class="quiet">There is no such file or folder in the game.</p>
              </Show>
            </Show>
          </section>
        </div>
      </Frame>
    </Show>
  )
}

/** Where the game lies, and in which state it is. */
function Place(props: { of: Project }) {
  const p = () => props.of.now() as Whole
  return (
    <section class="stack">
      <h2>Where it lies</h2>
      <p class="mono folder-name">{p().folder}</p>
      <Show when={p().outside.looked}>
        <p class="quiet">
          <Show
            when={p().outside.branch}
            fallback="No branch is open there, only a single commit. What goes into the game now is on no branch: open one there first."
          >
            Branch <span class="mono">{p().outside.branch}</span>, commit{' '}
            <span class="mono">{p().head.slice(0, 8)}</span>
          </Show>
        </p>
      </Show>
    </section>
  )
}

/** What nobody has kept yet, and the button that does. */
function Changed(props: { of: Project; home: string }) {
  const keeping = useWork()
  const p = () => props.of.now() as Whole
  const o = () => p().outside
  const [written, setWords] = draft(`${props.of.id} gather`)
  const words = () => written() ?? ''
  const going = () => p().work.some((w) => w.kind === 'gather')
  const can = () => o().loose.filter(canKeep)
  // The words stay until the files are kept, for another try.
  const [sent, setSent] = createSignal('')
  createEffect(
    () => sent() !== '' && !going() && (o().why ? 'not' : p().head !== sent() ? 'kept' : ''),
    (end) => {
      if (!end) return
      setSent('')
      if (end === 'kept') setWords(undefined)
    },
  )
  return (
    <section class="stack">
      <h2>Changed in the folder, and not kept yet</h2>
      <Show when={going()}>
        <Doing of={props.of} />
      </Show>
      <Show when={o().busy}>
        <p class="note" role="status">
          {o().busy}
        </p>
      </Show>
      <Show
        when={o().looked}
        fallback={
          <Show when={props.of.may()} fallback={<p class="quiet">Nobody who works on it has the game open now.</p>}>
            <p class="row quiet" role="status">
              <i class="spin" /> Looking at the folder
            </p>
          </Show>
        }
      >
        <Show when={o().many === 0 && !o().busy}>
          <p class="quiet">Nothing. The history has all that is in the folder.</p>
        </Show>
        <Show when={o().many > 0 && !p().may_keep}>
          <p class="quiet">
            {files(o().many)}. Only whoever runs the studio sees {o().many === 1 ? 'it' : 'them'}.
          </p>
        </Show>
        <Show when={o().loose.length > 0}>
          <ul class="lines loose">
            <For each={o().loose} keyed={(l) => l.file}>
              {(l) => (
                <li>
                  <Show
                    when={canKeep(l()) || l().how === 'large'}
                    fallback={
                      <span class="row">
                        <span class="mono">{l().file}</span>
                        <span class="quiet small push">{HOW[l().how]}</span>
                      </span>
                    }
                  >
                    <a class="row" href={`${props.home}/changed/${inAddress(l().file)}`}>
                      <span class="mono">{l().file}</span>
                      <span class="quiet small push">{HOW[l().how]}</span>
                    </a>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </Show>
        <Show when={o().many > o().loose.length && p().may_keep}>
          <p class="note">
            And {o().many - o().loose.length} more. That is too much to keep from here. Is it something that does not
            belong to the game? Then name its folder in the file .gitignore. Otherwise commit it with Git.
          </p>
        </Show>
        <Show when={can().length > 0 && o().many === o().loose.length && p().may_keep}>
          <form
            class="row keep"
            onSubmit={(e) => {
              e.preventDefault()
              const seen = can().map((l) => l.file)
              const head = p().head
              keeping.run(async () => {
                await props.of.tell(`/projects/${props.of.id}/gather`, { words: words(), files: seen })
                setSent(head)
              })
            }}
          >
            <input
              class="input"
              aria-label="What you changed"
              placeholder="What you changed, in a few words"
              value={words()}
              onInput={(e) => setWords(e.currentTarget.value)}
            />
            <Act
              of={keeping}
              class="btn main"
              text="Keep these changes"
              now="Beginning"
              disabled={words().trim() === '' || going() || !!o().busy}
            />
          </form>
          <Trouble of={keeping} />
          <p class="quiet small">
            They become a new state in the history, from which you can go back. The files stay as they are.
          </p>
        </Show>
      </Show>
      <Refused of={props.of} />
    </section>
  )
}

function Lines(props: { all: Came[] }) {
  return (
    <ul class="lines">
      <For each={props.all} keyed={(c) => c.commit}>
        {(c) => (
          <li class="row came">
            <span class="mono quiet">{c().commit.slice(0, 8)}</span>
            <span class="cut">{c().words}</span>
            <span class="quiet small push">
              {c().by}, {ago(c().at * 1000)}
            </span>
          </li>
        )}
      </For>
    </ul>
  )
}

/** What others, or the person with another program, committed. */
function Arrived(props: { of: Project }) {
  const o = () => (props.of.now() as Whole).outside
  const [all, setAll] = createSignal(false)
  return (
    <section class="stack">
      <h2>Came in from outside</h2>
      <Show
        when={o().came.length > 0}
        fallback={
          <p class="quiet">
            Nothing yet.
            <Show when={props.of.may()}>
              {' '}
              Commit with your own programs as you like: while the game is open here, it comes in by itself within
              seconds.
            </Show>
          </p>
        }
      >
        <p class="quiet">The last of it {ago(o().at)}. All of it is in the game.</p>
        <Lines all={all() ? o().came : o().came.slice(0, 5)} />
        <Show when={o().came.length > 5 && !all()}>
          <div class="row">
            <button type="button" class="btn" onClick={() => setAll(true)}>
              Show all {o().came.length}
            </button>
          </div>
        </Show>
      </Show>
      <Show when={o().gone.length > 0}>
        <p>Somebody took the game to another state. These commits are not in it any more:</p>
        <Lines all={o().gone} />
      </Show>
    </section>
  )
}

function Way(props: { home: string; path: string }) {
  const up = () => props.path.split('/').slice(0, -1).join('/')
  return (
    <div class="row">
      <a class="btn" href={up() ? `${props.home}/files/${inAddress(up())}` : props.home}>
        <Icon of={ArrowLeft} />
        Back
      </a>
      <span class="mono folder-name">{props.path}</span>
    </div>
  )
}

function Reading(props: { what: string; lost: string; again: () => Promise<unknown> }) {
  const trying = useWork()
  return (
    <Show
      when={props.lost && !trying.busy()}
      fallback={
        <p class="row quiet" role="status">
          <i class="spin" /> {props.what}
        </p>
      }
    >
      <p class="row">
        <span class="wrong" role="alert">
          {props.lost}
        </span>
        <button type="button" class="btn" onClick={() => trying.run(props.again)}>
          Try again
        </button>
      </p>
    </Show>
  )
}

/** One file. What is in it is a stranger's, so it is only ever text. */
function One(props: { of: Project; home: string; path: string; loose?: boolean }) {
  const p = () => props.of.now() as Whole
  // What is changed in the folder can be different at each look, and a kept file only in another state of the game.
  const file = opened(
    () => `${props.path} ${p().head}`,
    () => read<Text>(props.of.id, props.path, props.loose),
  )
  const again = useWork()
  const name = () => props.path.split('/').at(-1) ?? ''
  return (
    <Frame of={props.of} title={name()} about={props.loose ? 'What you changed in it' : 'As it is in the game'}>
      <div class="stack wide source">
        <Show when={props.loose} fallback={<Way home={props.home} path={props.path} />}>
          <div class="row">
            <a class="btn" href={props.home}>
              <Icon of={ArrowLeft} />
              Back
            </a>
            <span class="mono folder-name">{props.path}</span>
            <Act of={again} text="Look again" now="Looking" do={file.again} />
          </div>
        </Show>
        <Show when={file.now()} fallback={<Reading lost={file.lost()} again={file.again} what="Opening the file" />}>
          {(f) => (
            <>
              <Show when={f().how === 'binary'}>
                <p class="quiet">This is no text, so there is nothing to read here. It has {size(f().size)}.</p>
              </Show>
              <Show when={f().how === 'large'}>
                <p class="quiet">This is too much to show here. The file has {size(f().size)}.</p>
              </Show>
              <Show when={f().how === 'text'}>
                <Show when={f().text} fallback={<p class="quiet">This file is empty.</p>}>
                  {/* biome-ignore lint/a11y/noNoninteractiveTabindex: whoever has only a keyboard pushes it sideways */}
                  <section class="code" tabindex={0} aria-label={props.path}>
                    <pre>{f().text}</pre>
                  </section>
                </Show>
              </Show>
              <Show when={f().how === 'change'}>
                <Show when={f().text} fallback={<p class="quiet">Nothing in its text is different.</p>}>
                  {/* biome-ignore lint/a11y/noNoninteractiveTabindex: whoever has only a keyboard pushes it sideways */}
                  <section class="code" tabindex={0} aria-label={`What is different in ${props.path}`}>
                    <pre>
                      <For each={f().text.replace(/\n$/, '').split('\n')} keyed={false}>
                        {(line) => <span class={kindOfLine(line())}>{`${line()}\n`}</span>}
                      </For>
                    </pre>
                  </section>
                </Show>
              </Show>
            </>
          )}
        </Show>
      </div>
    </Frame>
  )
}

const kindOfLine = (line: string) =>
  line.startsWith('+') ? 'more' : line.startsWith('-') ? 'less' : line.startsWith('@@') ? 'quiet' : ''
