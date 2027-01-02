import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { type Me, patch, post, remove, type State } from '../api'
import { NAME, PROGRAM, SOURCE } from '../brand'
import { forgetDrafts } from '../draft'
import { load } from '../load'
import { lookAgain } from '../me'
import { helperOf } from '../project'
import { leaveTo } from '../route'
import { Shell } from '../Shell'
import { Act, copyText, type Look, look, setLook, Trouble, tell, useWork } from '../ui'
import { GitHub } from './github'
import { Here, HOME } from './home'

/** After so many milliseconds without a question, the runner is not there. */
const SILENT = 5000
const LOOKS: [Look, string][] = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'As the system'],
]

export function Settings(props: { me: Me }) {
  const state = load<State>('/state', 2000)
  const works = () => {
    const now = state.now()
    return !state.lost() && now !== undefined && now.runner >= 0 && now.runner < SILENT
  }
  return (
    <Shell title="Settings" menu={HOME()} bar={<Here />}>
      <div class="settings">
        <Show when={!props.me.local}>
          <Account me={props.me} />
        </Show>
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
          <p class="quiet">
            {state.now()?.builds_elsewhere
              ? 'It keeps the games and their history, and changes them. Your own computers build the games.'
              : 'It builds games, takes pictures and starts helpers.'}
          </p>
          <p class="row" role="status">
            <Show
              when={state.now() || state.lost()}
              fallback={
                <span class="row quiet">
                  <i class="spin" /> Looking
                </span>
              }
            >
              <i class={works() ? 'dot good' : 'dot warn'} />
              {works() ? 'It is there and waits for work' : 'It is not there. Start the studio again.'}
            </Show>
          </p>
        </section>
        <Helper runs={props.me.runs} />
        <Show when={!props.me.local}>
          <Computers />
        </Show>
        <Show when={props.me.runs && !props.me.local}>
          <GitHub />
        </Show>
        <section>
          <h2>About</h2>
          <dl class="facts">
            <dt>Version</dt>
            <dd>{props.me.version}</dd>
            <dt>Who can use it</dt>
            <dd>{props.me.local ? 'You, on this computer' : 'Whoever has an account or an invitation'}</dd>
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
      </div>
    </Shell>
  )
}

/** Who you are here. */
function Account(props: { me: Me }) {
  const working = useWork()
  const [name, setName] = createSignal<string>()
  const now = () => props.me.user?.name ?? ''
  return (
    <section>
      <h2>You</h2>
      <p class="quiet">{props.me.user?.email}</p>
      <form
        class="row"
        onSubmit={(e) => {
          e.preventDefault()
          working.run(async () => {
            await patch('/me', { name: name() ?? now() })
            await lookAgain()
            setName(undefined)
            tell('Others see this name from now on.')
          })
        }}
      >
        <input
          class="input fit"
          aria-label="Your name"
          maxlength={80}
          value={name() ?? now()}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        <Act of={working} text="Save" now="Saving" disabled={(name() ?? now()) === now()} />
        <Act
          of={working}
          what="out"
          text="Log out"
          now="Logging out"
          do={async () => {
            await post('/logout')
            forgetDrafts()
            await leaveTo('/')
          }}
        />
      </form>
      <Trouble of={working} />
    </section>
  )
}

/** The command that connects this studio with the helpers of another computer. */
const connect = (code = '') => `${PROGRAM} connect ${location.origin}${code && ` ${code}`}`

/** Helpers can also work on one's own computer, with the account that is signed in there. */
function Computers() {
  const working = useWork()
  const state = load<State>('/state', 2000)
  const [made, setMade] = createSignal<{ id: string; code: string }>()
  const all = () => state.now()?.computers ?? []
  /** The new one, once it used its code. */
  const came = createMemo(() => all().find((c) => c.id === made()?.id))
  createEffect(came, (c) => {
    if (!c) return
    setMade(undefined)
    tell(`${c.name} is connected. Choose its helper above.`)
  })
  return (
    <section>
      <h2>Your own computers</h2>
      <p class="quiet">
        A helper can work on a computer of yours, with the account that is signed in there. It gets the files of the
        game from here, and what it makes comes back. The computer has to be on while it works. It works only for you,
        not for others here. You can also start Claude Code there from the page of a game, and talk with it yourself.
      </p>
      <Show when={state.now()?.builds_elsewhere}>
        <p class="quiet">
          It also builds and checks the games: those in the workspaces that you own, with what others change there, and
          what you ask for elsewhere. Without a computer that work waits.
        </p>
      </Show>
      <Show when={all().length > 0}>
        <ul class="lines">
          <For each={all()} keyed={(c) => c.id}>
            {(c) => (
              <li>
                <div class="row">
                  <i class={c().near ? 'dot good' : 'dot'} />
                  <strong>{c().name}</strong>
                  <span class="quiet">{c().near ? 'Connected' : 'Not connected'}</span>
                  <Act
                    of={working}
                    what={c().id}
                    class="btn plain push"
                    text="Take away"
                    now="Taking away"
                    do={async () => {
                      await remove(`/computers/${c().id}`)
                      await state.again()
                    }}
                  />
                </div>
                <Show when={!c().near}>
                  <p class="quiet small">
                    Start it there with <span class="mono">{connect()}</span>
                  </p>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show
        when={made()}
        fallback={
          <Act
            of={working}
            what="new"
            text="Connect a computer"
            now="Making a code"
            do={async () => {
              setMade(await post<{ id: string; code: string }>('/computers'))
            }}
          />
        }
      >
        {(one) => (
          <>
            <p>
              Install <a href={SOURCE}>the program</a> on that computer and run this there. It works once, for 15
              minutes.
            </p>
            <div class="row">
              <code class="mono command">{connect(one().code)}</code>
              <button type="button" class="btn" onClick={() => copyText(connect(one().code))}>
                Copy
              </button>
            </div>
            <p class="row quiet" role="status">
              <i class="spin" /> Waiting for the computer
            </p>
          </>
        )}
      </Show>
      <Trouble of={working} />
    </section>
  )
}

const GET: [string, string][] = [
  ['Claude Code', 'https://code.claude.com/docs/en/setup'],
  ['Codex', 'https://developers.openai.com/codex/cli'],
]

/** Who changes the parts when somebody asks. */
function Helper(props: { runs: boolean }) {
  const saving = useWork()
  const state = load<State>('/state', 2000)
  const [model, setModel] = createSignal<string>()
  const save = async (helper: string, name: string) => {
    await post('/choices', { helper, model: name })
    await state.again()
    setModel(undefined)
    tell('It counts from the next change on.')
  }
  return (
    <section>
      <h2>The helper</h2>
      <p class="quiet">
        It changes a part when you ask.{' '}
        {state.now()?.helper.includes('@')
          ? 'This one works on a computer of yours, with the account that is signed in there.'
          : state.now()?.fence
            ? 'On this server it sees only a copy of the game, and never the key of its model.'
            : 'It works on this computer, with the account that is signed in there.'}
      </p>
      <Show when={!state.now()?.known && !state.lost()}>
        <p class="row quiet" role="status">
          <i class="spin" /> Looking for helpers
        </p>
      </Show>
      <Show when={state.now()?.known && state.now()}>
        {(now) => (
          <Show
            when={now().helpers.length > 0}
            fallback={
              now().fence ? (
                <Show
                  when={props.runs && !now().builds_elsewhere}
                  fallback={<p>You have none yet. Connect a computer of yours below.</p>}
                >
                  <NoneHere fence={now().fence} />
                </Show>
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
                  <Act
                    of={saving}
                    what={h}
                    class=""
                    pressed={now().helper === h}
                    text={helperOf(h, now().computers)}
                    now="Choosing"
                    // Another helper has other models. Its own one stays when somebody presses it again.
                    do={() => now().helper !== h && save(h, '')}
                  />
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
