import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import { type GitHubState, get, post, why } from '../api'
import { NAME } from '../brand'
import type { Project } from '../project'
import { go } from '../route'
import { Act, Trouble, tell, tellWhy, useWork, type Work } from '../ui'

/** Asks for something that the studio has to get from GitHub first. */
async function errand<T extends object>(what: string, body = {}): Promise<T> {
  const got = await post<T | { error: string }>(`/github/${what}`, body)
  if ('error' in got) throw new Error(got.error)
  return got
}

/** Sends the browser to GitHub with all that an app needs, so that nobody types it there. It comes back to /github. */
async function connect() {
  const { to, manifest } = await post<{ to: string; manifest: string }>('/github/begin')
  const form = document.createElement('form')
  form.method = 'post'
  form.action = to
  const field = document.createElement('input')
  field.type = 'hidden'
  field.name = 'manifest'
  field.value = manifest
  form.append(field)
  document.body.append(form)
  form.submit()
  // The page stays as it is until GitHub is there.
  await new Promise(() => {})
}

/** The section of the settings, for whoever runs the server. */
export function GitHub() {
  const working = useWork()
  const [state, setState] = createSignal<GitHubState>()
  const look = async () => {
    const now = await get<GitHubState>('/github')
    setState(() => now)
  }
  onSettled(() => {
    working.run(look, 'look')
  })
  return (
    <section>
      <h2>GitHub</h2>
      <Show
        when={state()?.connected}
        fallback={
          <>
            <p class="quiet">
              Choose your games from a list, private ones too, and send back what you make. GitHub asks you twice:
              whether {NAME} may be there, and which games it may see.
            </p>
            <Show when={state()}>
              <Act of={working} text="Connect GitHub" now="Going to GitHub" do={connect} />
            </Show>
          </>
        }
      >
        <p class="row">
          <i class="dot good" />
          Connected as {state()?.login}
        </p>
        <p class="quiet">It sees only the games that you chose there. Nobody else here can use it.</p>
        <div class="row">
          <a class="btn" href={state()?.at} target="_self">
            Choose what it may see
          </a>
          <Act
            of={working}
            what="forget"
            class="btn plain"
            text="Disconnect"
            now="Disconnecting"
            sure="Forget the key to GitHub? Games that are open stay here, but nothing comes from there or goes there any more. The app itself stays at GitHub until you delete it there."
            do={async () => {
              await post('/github/forget')
              await look()
            }}
          />
        </div>
      </Show>
      <Show when={working.busy() === 'look' && !state()}>
        <p class="row quiet" role="status">
          <i class="spin" /> Looking whether it is connected
        </p>
      </Show>
      <Trouble of={working} />
      <Show when={working.trouble() && !state()}>
        <button type="button" class="btn" onClick={() => working.run(look, 'look')}>
          Try again
        </button>
      </Show>
    </section>
  )
}

/** Where GitHub sends the browser back to: with a code for the new app, and later when somebody chose what it may see. */
export function FromGitHub() {
  const [trouble, setTrouble] = createSignal('')
  onSettled(() => {
    const back = new URLSearchParams(location.search)
    const [code, state] = [back.get('code'), back.get('state')]
    if (!code) {
      go('/open', true)
      return
    }
    errand<{ slug: string }>('end', { code, state: state ?? '' }).then(
      ({ slug }) => location.replace(`https://github.com/apps/${slug}/installations/new`),
      (error) => setTrouble(why(error)),
    )
  })
  return (
    <div class="wait">
      <Show
        when={trouble()}
        fallback={
          <p class="row quiet" role="status">
            <i class="spin" /> Connecting with GitHub
          </p>
        }
      >
        <p class="wrong" role="alert">
          {trouble()}
        </p>
        <a class="btn" href="/settings">
          Back to the settings
        </a>
      </Show>
    </div>
  )
}

type There = { folder: string; address: string }

/** The games on GitHub, to choose one. A repository can hold several. */
export function OnGitHub(props: { open: (address: string) => () => Promise<void>; opening: Work }) {
  const looking = useWork()
  const [state, setState] = createSignal<GitHubState>()
  const [repos, setRepos] = createSignal<string[]>()
  const [repo, setRepo] = createSignal('')
  const [games, setGames] = createSignal<There[]>()
  const [at, setAt] = createSignal('')
  const [lost, setLost] = createSignal('')
  const picked = () => games()?.find((g) => g.address === at())
  const called = () => picked()?.folder.split('/').at(-1) || repo().split('/')[1]
  onSettled(() => {
    looking.run(async () => {
      const now = await get<GitHubState>('/github')
      setState(() => now)
      if (now.connected) {
        const got = await errand<{ repos: string[] }>('repos')
        setRepos(got.repos)
      }
    })
  })
  // Whoever chooses another one meanwhile does not want the first answer any more.
  createEffect(repo, (now) => {
    setGames(undefined)
    setAt('')
    setLost('')
    if (!now) return
    errand<{ games: There[] }>('games', { repo: now }).then(
      (got) => {
        if (repo() !== now) return
        setGames(got.games)
        setAt(got.games.length === 1 ? (got.games[0]?.address ?? '') : '')
      },
      (error) => {
        if (repo() === now) setLost(why(error))
      },
    )
  })
  return (
    <section class="stack">
      <h3 id="github">On GitHub</h3>
      <Show when={state() && !state()?.connected}>
        <p class="quiet">
          <a href="/settings">Connect GitHub</a> to choose from your games there, private ones too.
        </p>
      </Show>
      <Show when={looking.busy()}>
        <p class="row quiet" role="status">
          <i class="spin" /> Looking for your games
        </p>
      </Show>
      <Show when={repos()}>
        {(all) => (
          <>
            <Show when={all().length === 0}>
              <p class="quiet">It may not see any of your games yet.</p>
            </Show>
            <Show when={all().length > 0}>
              <div class="row">
                <select
                  class="input fit"
                  aria-labelledby="github"
                  value={repo()}
                  onChange={(e) => setRepo(e.currentTarget.value)}
                >
                  <option value="">Choose one</option>
                  <For each={all()}>{(one) => <option value={one}>{one}</option>}</For>
                </select>
                <Show when={repo() && !games() && !lost()}>
                  <span class="row quiet" role="status">
                    <i class="spin" /> Looking for the game in it
                  </span>
                </Show>
                <Show when={(games()?.length ?? 0) > 1}>
                  <select
                    class="input fit"
                    aria-label="Which one"
                    value={at()}
                    onChange={(e) => setAt(e.currentTarget.value)}
                  >
                    <option value="">Which one of {games()?.length}</option>
                    <For each={games()}>{(one) => <option value={one.address}>{one.folder || repo()}</option>}</For>
                  </select>
                </Show>
                <Show when={at()}>
                  <Act
                    of={props.opening}
                    what="github"
                    text={`Open ${called()}`}
                    now="Opening it"
                    do={() => props.open(at())()}
                  />
                </Show>
              </div>
            </Show>
            <Show when={games()?.length === 0}>
              <p class="quiet" role="status">
                There is no game made with bloodbit in {repo()}.
              </p>
            </Show>
            <p class="quiet small">
              Is one missing?{' '}
              <a href={state()?.at} target="_self">
                Choose what {NAME} may see
              </a>
            </p>
          </>
        )}
      </Show>
      <Show when={lost()}>
        <p class="wrong" role="alert">
          {lost()}
        </p>
      </Show>
      <Trouble of={looking} />
      <Trouble of={props.opening} at={(what) => what === 'github'} />
    </section>
  )
}

/** That the place from which the game came has something newer, which could not come in by itself. */
function Apart(props: { of: Project; more?: string }) {
  const trying = useWork()
  const p = () => props.of.now()
  return (
    <div class="note stack" role="alert">
      <p>
        {p()?.at} has newer changes of this game that are not here yet. {p()?.apart} {props.more}
      </p>
      <Show when={props.of.may()}>
        <div class="row">
          <Act
            of={trying}
            text="Try again"
            now="Beginning"
            do={() => props.of.tell(`/projects/${props.of.id}/again`)}
          />
        </div>
      </Show>
      <Trouble of={trying} />
    </div>
  )
}

/** Gets the newest before somebody begins something, and says how that went. `when`: from then on. */
export function Newest(props: { of: Project; when?: boolean }) {
  const [asked, setAsked] = createSignal(false)
  const p = () => props.of.now()
  const going = () => p()?.work.some((w) => w.kind === 'fetch') ?? false
  const begins = createMemo(() => props.when !== false && Boolean(p()?.at) && props.of.may())
  createEffect(
    () => begins(),
    (now) => {
      if (!now) return
      props.of
        .tell(`/projects/${props.of.id}/newest`)
        .catch(tellWhy)
        .finally(() => setAsked(true))
    },
  )
  return (
    <Show when={begins()}>
      <Show
        when={asked() && !going()}
        fallback={
          <p class="row quiet small" role="status">
            <i class="spin" />
            Getting the newest from {p()?.at}. Wait for it, or begin without it.
          </p>
        }
      >
        <Show
          when={p()?.apart}
          fallback={
            <Show when={p()?.may_send && !p()?.away}>
              <p class="quiet small" role="status">
                This game has the newest of {p()?.at}.
              </p>
            </Show>
          }
        >
          <Apart of={props.of} more="What you begin now is made without them." />
        </Show>
      </Show>
    </Show>
  )
}

/** What the place from which the game came does not have yet, and the button that sends it. */
export function Sending(props: { of: Project }) {
  const sending = useWork()
  const p = () => props.of.now()
  const going = () => p()?.work.some((w) => w.kind === 'send') ?? false
  const waits = () => {
    const many = p()?.unsent ?? 0
    if (many === 0) return p()?.away ? '' : `${p()?.at} has all of it`
    return `${many === 1 ? 'One change is' : `${many} changes are`} not on ${p()?.at} yet`
  }
  return (
    <Show when={p()?.at && p()?.program}>
      <section class="stack" aria-label={p()?.at}>
        <div class="row">
          <Show when={waits()}>
            <span class={p()?.unsent ? '' : 'quiet small'}>{waits()}</span>
          </Show>
          <Show when={p()?.may_send && (p()?.unsent ?? 0) > 0}>
            <Act
              of={sending}
              text={`Send to ${p()?.at}`}
              now="Beginning"
              disabled={going()}
              do={async () => {
                await props.of.tell(`/projects/${props.of.id}/send`)
                tell('What is new there comes in first.')
              }}
            />
          </Show>
        </div>
        <Show when={p()?.apart && !p()?.aside && !p()?.work.some((w) => w.kind === 'fetch')}>
          <Apart of={props.of} />
        </Show>
        <Show when={p()?.away}>
          <div class="note stack" role="alert">
            <p>{p()?.away}</p>
            <Show when={p()?.aside}>
              <div class="row">
                <a class="btn" href={p()?.aside} target="_blank" rel="noreferrer">
                  Look at it on {p()?.at}
                </a>
              </div>
            </Show>
          </div>
        </Show>
        <Trouble of={sending} />
      </section>
    </Show>
  )
}
