import { Settings as Cog, FolderOpen } from 'bloodicons/nodes'
import { For, Show } from 'solid-js'
import { ago, type Project } from '../api'
import { load } from '../load'
import { type Place, Shell, Wait } from '../Shell'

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
            <ul class="stack">
              <For each={all()}>
                {(p) => (
                  <li class="row">
                    <strong>{p.name}</strong>
                    <span class="quiet">{ago(p.opened)}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        )}
      </Show>
    </Shell>
  )
}
