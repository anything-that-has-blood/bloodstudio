import { createEffect, Show } from 'solid-js'
import type { Whole } from '../api'
import { draft } from '../draft'
import type { Project } from '../project'
import { Act, Trouble, tell, useWork } from '../ui'
import { Doing, Frame, Wrong } from './project'
import { Refused } from './source'

/** What the game is, and how it looks. Helpers read both before they begin. */
export function IdeaPage(props: { of: Project }) {
  const saving = useWork()
  const p = () => props.of.now() as Whole
  const { id } = props.of
  const [idea, setIdea] = draft(`${id} idea`)
  const [look, setLook] = draft(`${id} look`)
  // What the game said when somebody began to write.
  const [ideaWas, setIdeaWas] = draft(`${id} idea was`)
  const [lookWas, setLookWas] = draft(`${id} look was`)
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
        <p class="quiet">
          What you want to make some day has <a href={`/p/${id}/later`}>a list of its own</a>.
        </p>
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
