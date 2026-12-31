import { createEffect, createSignal, For, Show, untrack } from 'solid-js'
import type { Idea, Whole } from '../api'
import { draft } from '../draft'
import { nameOf, type Project, partAt, wish } from '../project'
import { go } from '../route'
import { Act, Trouble, tell, useWork } from '../ui'
import { NewPart } from './new'
import { Doing, Frame, Wrong } from './project'
import { Refused } from './source'

/** What the game is, how it looks, and what waits for later. Helpers read the first two before they begin. */
export function IdeaPage(props: { of: Project }) {
  const saving = useWork()
  const adding = useWork()
  const p = () => props.of.now() as Whole
  const { id } = props.of
  const [idea, setIdea] = draft(`${id} idea`)
  const [look, setLook] = draft(`${id} look`)
  // What the game said when somebody began to write.
  const [ideaWas, setIdeaWas] = draft(`${id} idea was`)
  const [lookWas, setLookWas] = draft(`${id} look was`)
  const [written, setWords] = draft(`${id} later`)
  const words = () => written() ?? ''
  // Once it is written down, what others change shows again.
  createEffect(
    () => idea() === p().idea,
    (same) => {
      if (!same) return
      setIdea(undefined)
      setIdeaWas(undefined)
    },
  )
  createEffect(
    () => look() === p().look,
    (same) => {
      if (!same) return
      setLook(undefined)
      setLookWas(undefined)
    },
  )
  const changed = () => (idea() ?? p().idea) !== p().idea || (look() ?? p().look) !== p().look
  const going = () => p().work.some((w) => w.kind === 'idea')
  const save = async () => {
    await props.of.tell(`/projects/${props.of.id}/idea`, {
      idea: idea() ?? p().idea,
      look: look() ?? p().look,
      was_idea: p().idea,
      was_look: p().look,
    })
    tell('Each helper reads it from now on.')
  }
  const waiting = () => p().ideas.filter((i) => i.state === 'new')
  return (
    <Frame of={props.of} title="Idea" about="Each helper reads this before it begins">
      <div class="stack wide idea">
        <Wrong of={props.of} />
        <Refused of={props.of} />
        <Show when={going()}>
          <Doing of={props.of} />
        </Show>
        <form
          class="stack wide"
          onSubmit={(e) => {
            e.preventDefault()
            saving.run(save)
          }}
        >
          <label class="stack">
            <h2>What the game is</h2>
            <textarea
              class="input"
              rows={6}
              placeholder="Who are you in it, what do you do, and what is the fun of it?"
              readonly={!props.of.may()}
              value={idea() ?? p().idea}
              onInput={(e) => {
                if (idea() === undefined) setIdeaWas(p().idea)
                setIdea(e.currentTarget.value)
              }}
            />
          </label>
          <Meanwhile was={idea() === undefined ? undefined : ideaWas()} now={p().idea} />
          <label class="stack">
            <h2>How it looks and sounds</h2>
            <textarea
              class="input"
              rows={6}
              placeholder="Colours, light, shapes, sounds. Also what it must never look like"
              readonly={!props.of.may()}
              value={look() ?? p().look}
              onInput={(e) => {
                if (look() === undefined) setLookWas(p().look)
                setLook(e.currentTarget.value)
              }}
            />
          </label>
          <Meanwhile was={look() === undefined ? undefined : lookWas()} now={p().look} />
          <Trouble of={saving} />
          <div class="row" hidden={!props.of.may()}>
            <Act of={saving} class="btn main" text="Save" now="Saving" disabled={!changed() || going()} />
          </div>
        </form>
        <section class="stack">
          <h2>For later</h2>
          <form
            class="row"
            onSubmit={(e) => {
              e.preventDefault()
              adding.run(async () => {
                await props.of.tell(`/projects/${props.of.id}/ideas`, { words: words() })
                setWords(undefined)
              })
            }}
          >
            <input
              class="input"
              aria-label="Something for later"
              placeholder="Something for later"
              value={words()}
              onInput={(e) => setWords(e.currentTarget.value)}
            />
            <Act of={adding} text="Add" now="Adding" disabled={words().trim() === ''} />
          </form>
          <Trouble of={adding} />
          <Show
            when={waiting().length > 0}
            fallback={
              <p class="quiet">Nothing waits here. What helpers think of and you do not need now comes here, too.</p>
            }
          >
            <Later of={props.of} all={waiting()} />
          </Show>
        </section>
      </div>
    </Frame>
  )
}

/** Somebody else changed the same words while this person wrote. Both can be seen, and only the person decides. */
function Meanwhile(props: { was: string | undefined; now: string }) {
  return (
    <Show when={props.was !== undefined && props.was !== props.now}>
      <div class="note" role="status">
        <p class="quiet">
          {props.now
            ? 'Somebody changed this while you wrote. The game says now:'
            : 'Somebody took this out while you wrote.'}
        </p>
        <Show when={props.now}>
          <p>{props.now}</p>
        </Show>
        <p class="quiet">When you save, your words take its place.</p>
      </div>
    </Show>
  )
}

/** Things for later, with what one can do about each. */
export function Later(props: { of: Project; all: Idea[] }) {
  const deciding = useWork()
  const [made, setMade] = createSignal<Idea>()
  const part = (i: Idea) => (i.part ? nameOf(untrack(props.of.now), i.part) : undefined)
  return (
    <>
      <ul class="lines">
        <For each={props.all} keyed={(i) => i.id}>
          {(i) => (
            <li class="later">
              <span>
                {i().words} <span class="quiet small">{[part(i())?.name, i().by].filter(Boolean).join(', ')}</span>
              </span>
              <span class="row" hidden={!props.of.may()}>
                <button
                  type="button"
                  class="btn"
                  onClick={() => {
                    const about = part(i())
                    if (!about) return setMade(i())
                    wish.now = { part: about.id, words: i().words, idea: i().id }
                    go(partAt(props.of.id, about.id))
                  }}
                >
                  Do it now
                </button>
                <Act
                  of={deciding}
                  what={i().id}
                  class="btn plain"
                  text="Forget it"
                  now="Forgetting"
                  do={async () => {
                    const { id } = i()
                    await props.of.tell(`/ideas/${id}`, { state: 'gone' })
                    tell('It is off the list.', {
                      text: 'Bring it back',
                      now: 'Bringing it back',
                      do: () => props.of.tell(`/ideas/${id}`, { state: 'new' }),
                    })
                  }}
                />
              </span>
            </li>
          )}
        </For>
      </ul>
      <Trouble of={deciding} />
      <Show when={made()}>
        {(i) => <NewPart of={props.of} words={i().words} idea={i().id} close={() => setMade(undefined)} />}
      </Show>
    </>
  )
}
