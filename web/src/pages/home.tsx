import { ChevronDown, Settings as Cog, FolderOpen, Gamepad2, Plus, Sprout, Users } from 'bloodicons/nodes'
import { createSignal, For, Show } from 'solid-js'
import { ago, type Games, type Me, type Project, post } from '../api'
import { load } from '../load'
import { lookAgain, me, pick, workspace } from '../me'
import { kindOf, pictureAt } from '../project'
import { go, onward, path } from '../route'
import { type Place, Shell, Wait } from '../Shell'
import { Act, Doing, Icon, menuUnder, Sheet, Trouble, useWork } from '../ui'
import { OnGitHub } from './github'

export const HOME = (): Place[] => [
  { text: 'Projects', icon: FolderOpen, to: '/' },
  ...(me()?.local ? [] : [{ text: 'People', icon: Users, to: '/people' }]),
  { text: 'Settings', icon: Cog, to: '/settings' },
]

/** Which workspace this is, and the way to the others. */
export function Here() {
  const making = useWork()
  const [open, setOpen] = createSignal(false)
  const [name, setName] = createSignal('')
  const others = () => me()?.workspaces ?? []
  return (
    <Show when={!me()?.local && workspace()}>
      {(w) => (
        <>
          <span class="quiet" aria-hidden="true">
            /
          </span>
          <Show when={others().length > 1 || me()?.begins} fallback={<span class="quiet cut">{w().name}</span>}>
            <button
              type="button"
              class="btn plain"
              aria-label={`Workspace: ${w().name}`}
              aria-haspopup="menu"
              onClick={(e) =>
                menuUnder(e, [
                  ...others().map((one) => ({
                    text: one.name,
                    on: one.id === w().id,
                    do: () => {
                      pick(one.id)
                      go('/')
                    },
                  })),
                  ...(me()?.begins ? [{ text: 'New workspace', icon: Plus, line: true, do: () => setOpen(true) }] : []),
                ])
              }
            >
              <span class="cut">{w().name}</span>
              <Icon of={ChevronDown} size={14} />
            </button>
          </Show>
          <Show when={open()}>
            <Sheet title="New workspace" close={() => setOpen(false)}>
              <form
                class="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  making.run(async () => {
                    const { id } = await post<{ id: string }>('/workspaces', { name: name() })
                    await lookAgain()
                    pick(id)
                    setOpen(false)
                    go('/')
                  })
                }}
              >
                <p class="quiet">It has projects and people of its own. Nobody else sees them.</p>
                <label class="stack">
                  Name
                  <input
                    class="input"
                    required
                    maxlength={80}
                    value={name()}
                    onInput={(e) => setName(e.currentTarget.value)}
                  />
                </label>
                <Trouble of={making} />
                <div class="row">
                  <Act of={making} class="btn main push" text="Make it" now="Making it" />
                </div>
              </form>
            </Sheet>
          </Show>
        </>
      )}
    </Show>
  )
}

export function Home(props: { me: Me }) {
  return (
    <Show
      when={workspace()?.id}
      keyed
      fallback={
        <Shell title="Projects" menu={HOME()}>
          <div class="empty">
            <h2>You are in no workspace</h2>
            <p class="quiet">Ask somebody here to invite {props.me.user?.email}, and open the link that you get.</p>
          </div>
        </Shell>
      }
    >
      {(id) => <Projects me={props.me} id={id} />}
    </Show>
  )
}

function Projects(props: { me: Me; id: string }) {
  // An empty list is the page that opens a game, where somebody may write just now.
  const projects = load<Project[]>(`/workspaces/${props.id}/projects`, 5000, (now) => now?.length === 0)
  const may = () => workspace()?.role !== 'viewer'
  return (
    <Show
      when={projects.now()}
      fallback={
        <Shell title="Projects" menu={HOME()} bar={<Here />}>
          <Wait what="Loading" lost={projects.lost()} again={projects.again} />
        </Shell>
      }
    >
      {(all) => (
        <Show
          when={all().length > 0}
          fallback={
            <Show
              when={may()}
              fallback={
                <Shell title="Projects" menu={HOME()} bar={<Here />}>
                  <div class="empty">
                    <h2>There is no game here yet</h2>
                    <p class="quiet">Somebody who may change games in this workspace can open one.</p>
                  </div>
                </Shell>
              }
            >
              <Open me={props.me} />
            </Show>
          }
        >
          <Shell title="Projects" menu={HOME()} bar={<Here />}>
            <ul class="games">
              <For each={all()} keyed={(p) => p.id}>
                {(p) => (
                  <li>
                    <a class="game" href={`/p/${p().id}`}>
                      <Show
                        when={p().picture}
                        fallback={
                          <span class="cover">
                            <Icon of={Gamepad2} size={28} />
                          </span>
                        }
                      >
                        {(picture) => <img class="cover" src={pictureAt(picture())} alt="" />}
                      </Show>
                      <strong>{p().name}</strong>
                      <span class="quiet small">{madeOf(p())}</span>
                      <span class="quiet small cut" title={p().from}>
                        {p().from}
                      </span>
                      <Show
                        when={p().waiting}
                        fallback={<span class="quiet small">You were here {ago(p().opened)}</span>}
                      >
                        {(many) => (
                          <span class="small busy">
                            {many() === 1 ? 'A version waits for you' : `${many()} versions wait for you`}
                          </span>
                        )}
                      </Show>
                    </a>
                  </li>
                )}
              </For>
              <li hidden={!may()}>
                <a class="game another" href="/open">
                  <Icon of={Plus} size={24} />
                  <strong>Open another game</strong>
                </a>
              </li>
              <li hidden={!may()}>
                <a class="game another" href="/new">
                  <Icon of={Sprout} size={24} />
                  <strong>Start a new game</strong>
                </a>
              </li>
            </ul>
          </Shell>
        </Show>
      )}
    </Show>
  )
}

/** "5 mechanics, 1 model", or what is wrong. */
const madeOf = (p: Project) =>
  p.trouble
    ? 'Something is wrong. Open it to see what'
    : p.parts
        .map(({ kind, many }) => {
          const words = kindOf(kind)
          return `${many} ${(many === 1 ? words?.one : words?.many)?.toLowerCase() ?? kind}`
        })
        .join(', ') || 'The studio looks at its files'

const WAY = [
  ['Open a game', 'The studio finds its parts. It works in copies, so nothing changes in your game yet.'],
  ['Pick a part of it', 'A jump, a model, a sound. You see it alone and can play with it.'],
  ['Say what should be different', 'A helper makes it. You compare, and put it in the game only when you like it.'],
]

/** The first screen, and the way to one more game. It asks one question. */
export function Open(props: { me: Me }) {
  const opening = useWork()
  const [from, setFrom] = createSignal('')
  const games = props.me.local ? load<Games>('/games', 2000, (now) => now?.looked === true) : { now: () => undefined }
  const open = (from: string) => async () => {
    const on = onward()
    on(`/p/${(await post<{ id: string }>(`/workspaces/${workspace()?.id}/projects`, { from })).id}`)
  }
  /** Where one pressed: a game of the list, the list of GitHub, or the field for an address. */
  const isList = (what: string) => what !== 'it' && what !== 'github'
  return (
    <Shell title="Open a game" menu={HOME()} bar={<Here />}>
      <div class="begin">
        <h2>Which game do you want to work on?</h2>
        <a class="pickings one" href="/new">
          <Icon of={Sprout} size={20} />
          <span class="stack">
            <strong>Start a new game</strong>
            <span class="quiet small">With a small finished one or an empty floor, and an idea of yours</span>
          </span>
          <span class="push" aria-hidden="true">
            Start
          </span>
        </a>
        <Show when={props.me.local && !(games.now()?.looked && games.now()?.places.length === 0)}>
          <section class="stack">
            <h3 id="here">On this computer</h3>
            <Show
              when={games.now()?.looked}
              fallback={
                <p class="row quiet" role="status">
                  <i class="spin" />
                  Looking for games
                </p>
              }
            >
              <Show
                when={games.now()?.games.length}
                fallback={
                  <p class="quiet">
                    There is no {path() === '/open' ? 'other ' : ''}game made with bloodbit in{' '}
                    {games.now()?.places.join(' or ')}.
                  </p>
                }
              >
                <ul class="pickings" aria-labelledby="here">
                  <For each={games.now()?.games} keyed={(g) => g.folder}>
                    {(g) => (
                      <li>
                        <button
                          type="button"
                          aria-label={`Open ${g().name}`}
                          disabled={opening.busy() !== ''}
                          onClick={() => opening.run(open(g().folder), g().folder)}
                        >
                          <Icon of={Gamepad2} size={20} />
                          <span class="stack">
                            <strong>{g().name}</strong>
                            <span class="quiet small mono cut">{g().folder}</span>
                          </span>
                          <span class="push" aria-hidden="true">
                            <Doing busy={opening.busy() === g().folder} text="Open" now="Opening" />
                          </span>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </Show>
            <Trouble of={opening} at={isList} />
          </section>
        </Show>
        <Show when={props.me.runs && !props.me.local && workspace()?.role === 'owner'}>
          <OnGitHub open={open} opening={opening} />
        </Show>
        <section class="stack">
          <h3>{props.me.local ? 'Somewhere else' : 'At an address'}</h3>
          <form
            class="stack"
            onSubmit={(e) => {
              e.preventDefault()
              opening.run(open(from()))
            }}
          >
            <label for="from">{props.me.runs ? 'Folder or address' : 'Address'}</label>
            <div class="row">
              <input
                class="input"
                id="from"
                placeholder="https://github.com/you/my-game"
                spellcheck={false}
                value={from()}
                onInput={(e) => setFrom(e.currentTarget.value)}
              />
              <Act of={opening} class="btn main" text="Open it" now="Opening it" disabled={from().trim() === ''} />
            </div>
            <Trouble of={opening} at={(what) => what === 'it'} />
            <p class="quiet small">
              Copy the address from GitHub. When the game is one folder of a larger project, open that folder there and
              copy its address.
            </p>
          </form>
        </section>
        <ol class="way">
          <For each={WAY}>
            {([what, how], i) => (
              <li aria-current={i() === 0 ? 'step' : undefined}>
                <strong>{what}</strong>
                <span class="quiet small">{how}</span>
              </li>
            )}
          </For>
        </ol>
      </div>
    </Shell>
  )
}
