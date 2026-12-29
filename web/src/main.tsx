import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { render } from '@solidjs/web'
import { createEffect, createMemo, Match, Show, Switch } from 'solid-js'
import { type Me, trust } from './api'
import './look.css'
import { load } from './load'
import { Home, Open } from './pages/home'
import { ProjectPage } from './pages/project'
import { Settings } from './pages/settings'
import { Sign } from './pages/sign'
import { path } from './route'
import { Wait } from './Shell'
import { Menus, Toasts } from './ui'

function App() {
  const me = load<Me>('/me')
  createEffect(
    () => me.now()?.csrf ?? '',
    (token) => trust(token),
  )
  const at = createMemo(() => path().split('/').filter(Boolean))
  const first = () => at()[0] ?? ''
  return (
    <>
      <Show when={me.now()} fallback={<Wait what="Loading" lost={me.lost()} again={me.again} />}>
        {(who) => (
          <Show
            when={who().inside && first() !== 'welcome'}
            fallback={<Sign secret={first() === 'welcome' ? (at()[1] ?? '') : ''} />}
          >
            <Switch
              fallback={
                <div class="wait">
                  <p>
                    There is nothing here. <a href="/">Go to your projects</a>
                  </p>
                </div>
              }
            >
              <Match when={first() === ''}>
                <Home me={who()} />
              </Match>
              <Match when={first() === 'open'}>
                <Open me={who()} />
              </Match>
              <Match when={first() === 'p' && at()[1]} keyed>
                {(id) => <ProjectPage id={id} />}
              </Match>
              <Match when={first() === 'settings'}>
                <Settings me={who()} />
              </Match>
            </Switch>
          </Show>
        )}
      </Show>
      <Menus />
      <Toasts />
    </>
  )
}

const root = document.getElementById('root')
if (root) render(() => <App />, root)
