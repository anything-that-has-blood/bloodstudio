import { Settings as Cog, FolderOpen, Gamepad2, Plus } from 'bloodicons/nodes'
import { createSignal, For, Show } from 'solid-js'
import { ago, type Games, type Me, type Project, post } from '../api'
import { load } from '../load'
import { kindOf, pictureAt } from '../project'
import { go, path } from '../route'
import { type Place, Shell, Wait } from '../Shell'
import { Act, Icon, Trouble, useWork } from '../ui'

export const HOME: Place[] = [
  { text: 'Projects', icon: FolderOpen, to: '/' },
  { text: 'Settings', icon: Cog, to: '/settings' },
]

export function Home(props: { me: Me }) {
  const projects = load<Project[]>('/projects')
  return (
    <Show
      when={projects.now()}
      fallback={
        <Shell title="Projects" menu={HOME}>
          <Wait what="Loading" lost={projects.lost()} again={projects.again} />
        </Shell>
      }
    >
      {(all) => (
        <Show when={all().length > 0} fallback={<Open me={props.me} />}>
          <Shell title="Projects" menu={HOME}>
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
              <li>
                <a class="game another" href="/open">
                  <Icon of={Plus} size={24} />
                  <strong>Open another game</strong>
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
  const games = load<Games>('/games', 2000, (now) => now?.looked === true)
  const open = (from: string) => async () => go(`/p/${(await post<{ id: string }>('/projects', { from })).id}`)
  return (
    <Shell title="Open a game" menu={HOME}>
      <div class="begin">
        <h2>Which game do you want to work on?</h2>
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
                            {opening.busy() === g().folder ? <i class="spin" /> : 'Open'}
                          </span>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </Show>
          </section>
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
            <label for="from">Folder or address</label>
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
            <p class="quiet small">
              Copy the address from GitHub. When the game is one folder of a larger project, open that folder there and
              copy its address.
            </p>
          </form>
        </section>
        <Trouble of={opening} />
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
