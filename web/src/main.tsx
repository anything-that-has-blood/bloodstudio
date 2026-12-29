import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { render } from '@solidjs/web'
import { createMemo, Match, Show, Switch } from 'solid-js'
import type { Me } from './api'
import './look.css'
import { load } from './load'
import { Home } from './pages/home'
import { Settings } from './pages/settings'
import { path } from './route'
import { Wait } from './Shell'
import { Menus, Toasts } from './ui'

function App() {
  const me = load<Me>('/me')
  const at = createMemo(() => path().split('/').filter(Boolean))
  const first = () => at()[0] ?? ''
  return (
    <>
      <Show when={me.now()} fallback={<Wait what="Loading" lost={me.lost()} again={me.again} />}>
        {(who) => (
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
              <Home />
            </Match>
            <Match when={first() === 'settings'}>
              <Settings me={who()} />
            </Match>
          </Switch>
        )}
      </Show>
      <Menus />
      <Toasts />
    </>
  )
}

const root = document.getElementById('root')
if (root) render(() => <App />, root)
