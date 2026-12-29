import { createSignal, For, Show } from 'solid-js'
import { type Me, post, type State } from '../api'
import { NAME, SOURCE } from '../brand'
import { load } from '../load'
import { HELPERS } from '../project'
import { Shell } from '../Shell'
import { Act, type Look, look, setLook, Trouble, tell, useWork } from '../ui'
import { HOME } from './home'

/** After so many milliseconds without a question, the runner is not there. */
const SILENT = 5000
const LOOKS: [Look, string][] = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'As the system'],
]

export function Settings(props: { me: Me }) {
  const leaving = useWork()
  const state = load<State>('/state', 2000)
  const works = () => {
    const now = state.now()
    return !state.lost() && now !== undefined && now.runner >= 0 && now.runner < SILENT
  }
  return (
    <Shell title="Settings" menu={HOME}>
      <div class="settings">
        <section>
          <h2>How it looks</h2>
          <div class="pick">
            <For each={LOOKS}>
              {([to, text]) => (
                <button type="button" aria-pressed={look() === to ? 'true' : 'false'} onClick={() => setLook(to)}>
                  {text}
                </button>
              )}
            </For>
          </div>
        </section>
        <section>
          <h2>The runner</h2>
          <p class="quiet">It builds games, takes pictures and starts helpers.</p>
          <p class="row" role="status">
            <Show when={state.now() || state.lost()} fallback={<span class="quiet">Looking</span>}>
              <i class={works() ? 'dot good' : 'dot warn'} />
              {works() ? 'It is there and waits for work' : 'It is not there. Start the studio again.'}
            </Show>
          </p>
        </section>
        <Helper />
        <section>
          <h2>About</h2>
          <dl class="facts">
            <dt>Version</dt>
            <dd>{props.me.version}</dd>
            <dt>Who can use it</dt>
            <dd>{props.me.local ? 'You, on this computer' : 'You, with your password'}</dd>
            <dt>Program</dt>
            <dd>
              <a href={SOURCE}>The source of {NAME}</a>
            </dd>
            <Show when={props.me.contact}>
              <dt>Questions</dt>
              <dd>
                <a href={`mailto:${props.me.contact}`}>{props.me.contact}</a>
              </dd>
            </Show>
            <For each={props.me.papers}>
              {(paper) => (
                <>
                  <dt>{paper === 'privacy' ? 'Your data' : 'Who runs it'}</dt>
                  <dd>
                    <a href={`/${paper}`} target="_blank" rel="noreferrer">
                      {paper === 'privacy' ? 'Privacy' : 'Imprint'}
                    </a>
                  </dd>
                </>
              )}
            </For>
          </dl>
        </section>
        <Show when={!props.me.local}>
          <section>
            <Act
              of={leaving}
              text="Log out"
              now="Logging out"
              do={async () => {
                await post('/logout')
                location.assign('/')
              }}
            />
            <Trouble of={leaving} />
          </section>
        </Show>
      </div>
    </Shell>
  )
}

const GET: [string, string][] = [
  ['Claude Code', 'https://code.claude.com/docs/en/setup'],
  ['Codex', 'https://developers.openai.com/codex/cli'],
]

/** Who changes the parts when somebody asks. */
function Helper() {
  const saving = useWork()
  const state = load<State>('/state', 2000, (s) => !!s?.helper)
  const [model, setModel] = createSignal<string>()
  const save = async (helper: string, name: string) => {
    await post('/choices', { helper, model: name })
    await state.again()
    tell('It counts from the next change on.')
  }
  return (
    <section>
      <h2>The helper</h2>
      <p class="quiet">
        It changes a part when you ask.{' '}
        {state.now()?.fence
          ? 'On this server it sees only a copy of the game, and never the key of its model.'
          : 'It works on this computer, with the account that is signed in there.'}
      </p>
      <Show when={state.now()?.known && state.now()}>
        {(now) => (
          <Show
            when={now().helpers.length > 0}
            fallback={
              now().fence ? (
                <NoneHere fence={now().fence} />
              ) : (
                <p>
                  There is none yet. Install{' '}
                  <For each={GET}>
                    {([name, to], i) => (
                      <>
                        {i() > 0 ? ' or ' : ''}
                        <a href={to} target="_blank" rel="noreferrer">
                          {name}
                        </a>
                      </>
                    )}
                  </For>
                  , sign in there, and start the studio again.
                </p>
              )
            }
          >
            <fieldset class="pick" aria-label="Which helper">
              <For each={now().helpers}>
                {(h) => (
                  <button
                    type="button"
                    aria-pressed={now().helper === h ? 'true' : 'false'}
                    disabled={saving.busy() !== ''}
                    onClick={() => saving.run(() => save(h, ''))}
                  >
                    {HELPERS[h] ?? h}
                  </button>
                )}
              </For>
            </fieldset>
            <form
              class="row"
              onSubmit={(e) => {
                e.preventDefault()
                saving.run(() => save(now().helper, (model() ?? now().model).trim()), 'model')
              }}
            >
              <input
                class="input fit"
                aria-label="Model"
                placeholder="Model: its usual one"
                value={model() ?? now().model}
                onInput={(e) => setModel(e.currentTarget.value)}
              />
              <Act
                of={saving}
                what="model"
                text="Save"
                now="Saving"
                disabled={(model() ?? now().model) === now().model}
              />
            </form>
            <Trouble of={saving} />
          </Show>
        )}
      </Show>
    </section>
  )
}

/** What a server lacks to have a helper. */
const NoneHere = (props: { fence: string }) => (
  <Show
    when={props.fence === 'on'}
    fallback={
      <p>
        Helpers are off, because nothing would keep them from other addresses here. Start the container with{' '}
        <span class="mono">--cap-add NET_ADMIN</span>.
      </p>
    }
  >
    <p>
      There is none yet. Give the container the key of a model, <span class="mono">ANTHROPIC_API_KEY</span> or{' '}
      <span class="mono">OPENAI_API_KEY</span>, and put the program <span class="mono">claude</span> or{' '}
      <span class="mono">codex</span> into the folder <span class="mono">bin</span> of its data.
    </p>
  </Show>
)
