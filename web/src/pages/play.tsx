import { RotateCcw } from 'bloodicons/nodes'
import { createEffect, createSignal, For, Match, Show, Switch } from 'solid-js'
import type { Idea } from '../api'
import { draft } from '../draft'
import { lack } from '../graphics'
import type { Project } from '../project'
import { Enter } from '../Stage'
import { Act, Icon, Trouble, tell, useWork } from '../ui'
import { Behind, Now } from './doing'
import { Later } from './later'
import { Fill } from './part'
import { Doing, Frame, NoComputer, Wrong } from './project'

/** The whole game, as players get it. What one notices goes on the list for later. */
export function Play(props: { of: Project }) {
  const building = useWork()
  const p = () => props.of.now()
  /** The game that one plays. It stays when the project changes, and the next one begins when somebody wants it. */
  const [played, setPlayed] = createSignal('')
  const [round, setRound] = createSignal(0)
  const [there, setThere] = createSignal(false)
  /** Whether the keys shall go to the game as soon as it is there. Not while somebody writes. */
  let wantsKeys = false
  let stage!: HTMLDivElement
  let frame: HTMLIFrameElement | undefined
  const build = () => props.of.tell(`/projects/${props.of.id}/play`)
  const begin = (page: string) => {
    setThere(false)
    setPlayed(page)
    setRound((n) => n + 1)
  }
  const again = () => {
    wantsKeys = true
    begin(p()?.play || played())
  }
  createEffect(
    () => p()?.play,
    (page) => {
      if (page && !played()) begin(page)
    },
  )
  /** Whether the game is not any more what one plays here. */
  const isOld = () => played() !== '' && played() !== p()?.play
  const why = () => p()?.play_trouble || building.trouble()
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
        <Wrong of={props.of} />
        <Show when={p()?.program} fallback={<Doing of={props.of} />}>
          <NoComputer of={props.of} />
          <Show when={!p()?.waits && p()?.work.find((w) => w.kind === 'play')}>
            {(w) => <Now of={props.of} work={w()} />}
          </Show>
        </Show>
        <Show when={why()}>
          <div class="note stack" role="alert">
            <p>{why()}</p>
            <Behind of={props.of} trouble={p()?.play_trouble} />
            <div class="row">
              <Act of={building} text="Try again" now="Beginning" do={build} />
            </div>
          </div>
        </Show>
        <section class="theatre" aria-label="The whole game">
          <div class="stage" ref={stage}>
            <Show when={!lack() && played() && `${played()} ${round()}`} keyed>
              {(at) => (
                <>
                  <Enter />
                  <iframe
                    ref={frame}
                    src={`/look/${at.split(' ')[0]}/index.html`}
                    title="The game"
                    sandbox="allow-scripts allow-pointer-lock"
                    allow="autoplay; gamepad; fullscreen"
                    onLoad={() => {
                      setThere(true)
                      // The keys belong to the game at once, unless somebody is at another control meanwhile.
                      if (wantsKeys || !document.activeElement?.matches('a, button, input, textarea, select'))
                        frame?.focus()
                      wantsKeys = false
                    }}
                  />
                </>
              )}
            </Show>
            <Show when={lack()}>
              <p class="over" role="alert">
                {lack()}
              </p>
            </Show>
            <Show when={!lack() && !(played() && there()) && (played() || (p()?.program && !why() && !p()?.waits))}>
              <p class="over" role="status">
                <i class="spin" />{' '}
                {played()
                  ? 'It begins in a moment'
                  : 'The whole game is being built. The first time takes a minute or two'}
              </p>
            </Show>
          </div>
          <div class="row clock">
            <Switch
              fallback={
                <span class="quiet">
                  <span class="keys">Click into the game to play it with keys and mouse.</span>
                  <span class="touch">Touch it to play.</span>
                </span>
              }
            >
              <Match when={isOld() && p()?.play}>
                <span role="status">The game has changed. Begin again to play the new one.</span>
              </Match>
              <Match when={isOld() && !why() && !p()?.waits}>
                <span class="row quiet" role="status">
                  <i class="spin" /> The game has changed, and the new one is being built
                </span>
              </Match>
            </Switch>
            <button type="button" class="btn plain push" disabled={!played() || !!lack()} onClick={again}>
              <Icon of={RotateCcw} />
              From the beginning
            </button>
            <Fill stage={() => stage} />
          </div>
        </section>
      </div>
    </Frame>
  )
}

/** Words about what one just saw, and which part they are about. */
function Notice(props: { of: Project }) {
  const keeping = useWork()
  const [written, setWords] = draft(`${props.of.id} play`)
  const words = () => written() ?? ''
  const [part, setPart] = createSignal('')
  const open = (): Idea[] => props.of.now()?.ideas.filter((i) => i.state === 'new') ?? []
  const keep = async () => {
    await props.of.tell(`/projects/${props.of.id}/ideas`, { words: words(), part: part() })
    setWords(undefined)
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
