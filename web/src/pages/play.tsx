import { Maximize2, RotateCcw } from 'bloodicons/nodes'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { type Idea, post } from '../api'
import type { Project } from '../project'
import { Act, Icon, Trouble, tell, useWork } from '../ui'
import { Later } from './idea'
import { Frame, NoComputer, Wrong } from './project'

/** The whole game, as players get it. What one notices goes on the list for later. */
export function Play(props: { of: Project }) {
  const building = useWork()
  const p = () => props.of.now()
  const [round, setRound] = createSignal(0)
  const [there, setThere] = createSignal(false)
  let stage!: HTMLDivElement
  let frame: HTMLIFrameElement | undefined
  const build = () => post(`/projects/${props.of.id}/play`)
  // Only this page needs the whole game, so it is built when somebody comes here.
  createEffect(
    () => !!p()?.program && !p()?.play && !p()?.play_trouble && !p()?.work.some((w) => w.kind === 'play'),
    (wanted) => {
      if (wanted) building.run(build)
    },
  )
  return (
    <Frame of={props.of} title="Play" about="The whole game, as it is now" right={<Notice of={props.of} />}>
      <div class="look">
        <Trouble of={building} />
        <Wrong of={props.of} />
        <NoComputer of={props.of} />
        <Show when={p()?.play_trouble}>
          <div class="note stack" role="alert">
            <p>{p()?.play_trouble}</p>
            <div class="row">
              <Act of={building} text="Try again" now="Beginning" do={build} />
            </div>
          </div>
        </Show>
        <section class="theatre" aria-label="The whole game">
          <div class="stage" ref={stage}>
            <Show when={p()?.play && `${p()?.play} ${round()}`} keyed>
              {(at) => (
                <iframe
                  ref={frame}
                  src={`/look/${at.split(' ')[0]}/index.html`}
                  title="The game"
                  sandbox="allow-scripts allow-pointer-lock"
                  allow="autoplay; gamepad; fullscreen"
                  onLoad={() => {
                    setThere(true)
                    // The keys belong to the game at once.
                    frame?.focus()
                  }}
                />
              )}
            </Show>
            <Show when={!p()?.play_trouble && !p()?.waits && !(p()?.play && there())}>
              <p class="over" role="status">
                <i class="spin" />{' '}
                {p()?.play
                  ? 'It begins in a moment'
                  : 'The whole game is being built. The first time takes a minute or two'}
              </p>
            </Show>
          </div>
          <div class="row clock">
            <span class="quiet">Click into the game to play it with keys and mouse.</span>
            <button
              type="button"
              class="btn plain push"
              disabled={!p()?.play}
              onClick={() => {
                setThere(false)
                setRound(round() + 1)
              }}
            >
              <Icon of={RotateCcw} />
              From the beginning
            </button>
            <button
              type="button"
              class="btn plain icon"
              aria-label="Fill the screen"
              title="Fill the screen"
              onClick={() => stage.requestFullscreen()}
            >
              <Icon of={Maximize2} />
            </button>
          </div>
        </section>
      </div>
    </Frame>
  )
}

/** Words about what one just saw, and which part they are about. */
function Notice(props: { of: Project }) {
  const keeping = useWork()
  const [words, setWords] = createSignal('')
  const [part, setPart] = createSignal('')
  const open = (): Idea[] => props.of.now()?.ideas.filter((i) => i.state === 'new') ?? []
  const keep = async () => {
    await post(`/projects/${props.of.id}/ideas`, { words: words(), part: part() })
    setWords('')
    tell('It is on the list for later.')
  }
  return (
    <>
      <section>
        <h2>What do you notice?</h2>
        <form
          class="stack"
          onSubmit={(e) => {
            e.preventDefault()
            keeping.run(keep)
          }}
        >
          <textarea
            class="input"
            rows={3}
            aria-label="What do you notice?"
            placeholder="The jump feels heavy"
            value={words()}
            onInput={(e) => setWords(e.currentTarget.value)}
          />
          <select
            class="input"
            aria-label="What it is about"
            value={part()}
            onChange={(e) => setPart(e.currentTarget.value)}
          >
            <option value="">The whole game</option>
            <For each={props.of.now()?.parts ?? []} keyed={(one) => one.id}>
              {(one) => <option value={one().id}>{one().name}</option>}
            </For>
          </select>
          <div class="row">
            <Act of={keeping} class="btn push" text="Write it down" now="Writing" disabled={words().trim() === ''} />
          </div>
          <Trouble of={keeping} />
        </form>
      </section>
      <section>
        <h2>Written down</h2>
        <Show when={open().length > 0} fallback={<p class="quiet">Nothing yet.</p>}>
          <Later of={props.of} all={open()} />
        </Show>
      </section>
    </>
  )
}
