import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { render } from '@solidjs/web'
import { createMemo, createSignal, Match, onSettled, Show, Switch } from 'solid-js'
import { whenOut, why } from './api'
import './look.css'
import { lookAgain, me } from './me'
import { FromGitHub } from './pages/github'
import { Home, Open } from './pages/home'
import { PeoplePage } from './pages/people'
import { ProjectPage } from './pages/project'
import { Settings } from './pages/settings'
import { ComeBack, Join, Sign, Welcome } from './pages/sign'
import { Start } from './pages/start'
import { path } from './route'
import { Wait } from './Shell'
import { Menus, Toasts } from './ui'

function App() {
  const [lost, setLost] = createSignal('')
  const look = () =>
    lookAgain().then(
      () => setLost(''),
      (error) => setLost(why(error)),
    )
  onSettled(() => {
    look()
    // A login ends at some time. Then the page asks for a new one, and not only says that it cannot go on.
    whenOut(() => me()?.inside && look())
  })
  const at = createMemo(() => path().split('/').filter(Boolean))
  const first = () => at()[0] ?? ''
  return (
    <>
      <Show when={me()} fallback={<Wait what="Loading" lost={lost()} again={look} />}>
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
            <Match when={first() === 'welcome'}>
              <Welcome me={who()} secret={at()[1] ?? ''} />
            </Match>
            <Match when={first() === 'join'}>
              <Join me={who()} secret={at()[1] ?? ''} />
            </Match>
            <Match when={first() === 'with'}>
              <ComeBack kind={at()[1] ?? ''} />
            </Match>
            <Match when={!who().inside}>
              <Sign me={who()} />
            </Match>
            <Match when={first() === ''}>
              <Home me={who()} />
            </Match>
            <Match when={first() === 'open'}>
              <Open me={who()} />
            </Match>
            <Match when={first() === 'new'}>
              <Start me={who()} />
            </Match>
            <Match when={first() === 'p' && at()[1]} keyed>
              {(id) => <ProjectPage id={id} />}
            </Match>
            <Match when={first() === 'people' && !who().local}>
              <PeoplePage />
            </Match>
            <Match when={first() === 'github' && who().runs && !who().local}>
              <FromGitHub />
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
