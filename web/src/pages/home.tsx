import { Settings as Cog, FolderOpen, Plus } from 'bloodicons/nodes'
import { createSignal, For, Show } from 'solid-js'
import { ago, type Project, post } from '../api'
import { load } from '../load'
import { go } from '../route'
import { type Place, Shell, Wait } from '../Shell'
import { Act, Trouble, useWork } from '../ui'

export const HOME: Place[] = [
  { text: 'Projects', icon: FolderOpen, to: '/' },
  { text: 'Settings', icon: Cog, to: '/settings' },
]

export function Home() {
  const projects = load<Project[]>('/projects')
  return (
    <Shell title="Projects" about="Games and videos" menu={HOME}>
      <Show when={projects.now()} fallback={<Wait what="Loading" lost={projects.lost()} again={projects.again} />}>
        {(all) => (
          <div class="stack wide">
            <Show
              when={all().length > 0}
              fallback={
                <div class="empty">
                  <h2>There is no project yet</h2>
                  <p class="quiet">
                    A project is a game or a video. It is a folder with files, and all of its parts are shown here:
                    scenes, mechanics, models, sounds.
                  </p>
                </div>
              }
            >
              <ul class="lines">
                <For each={all()} keyed={(p) => p.id}>
                  {(p) => (
                    <li>
                      <a class="row" href={`/p/${p().id}`}>
                        <strong>{p().name}</strong>
                        <span class="quiet mono cut">{p().folder}</span>
                        <span class="quiet small push">{ago(p().opened)}</span>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Bring />
          </div>
        )}
      </Show>
    </Shell>
  )
}

/** Brings a game that exists. */
function Bring() {
  const bringing = useWork()
  const [from, setFrom] = createSignal('')
  return (
    <section class="stack bring">
      <h2>Bring a game</h2>
      <p class="quiet">
        A game made with bloodbit, in a folder on this computer or at an address. The studio works in copies, and only
        what you put in the game goes into the folder.
      </p>
      <form
        class="row"
        onSubmit={(e) => {
          e.preventDefault()
          bringing.run(async () => go(`/p/${(await post<{ id: string }>('/projects', { from: from() })).id}`))
        }}
      >
        <input
          class="input"
          aria-label="Folder or address"
          placeholder="/home/you/my-game or https://github.com/you/my-game"
          spellcheck={false}
          value={from()}
          onInput={(e) => setFrom(e.currentTarget.value)}
        />
        <Act
          of={bringing}
          class="btn main"
          text="Bring it"
          now="Bringing it"
          icon={Plus}
          disabled={from().trim() === ''}
        />
      </form>
      <Trouble of={bringing} />
    </section>
  )
}
