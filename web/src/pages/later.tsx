import { createSignal, For, Show, untrack } from 'solid-js'
import type { Idea } from '../api'
import { draft } from '../draft'
import { nameOf, type Project, partAt, wish } from '../project'
import { go } from '../route'
import { Act, Trouble, tell, useWork } from '../ui'
import { NewPart } from './new'
import { Frame } from './project'

/** What somebody wants to make some day. Nothing here begins by itself. */
export function LaterPage(props: { of: Project }) {
  const adding = useWork()
  const [written, setWords] = draft(untrack(() => `${props.of.id} later`))
  const [about, setAbout] = createSignal('')
  const words = () => written() ?? ''
  const waiting = () => props.of.now()?.ideas.filter((i) => i.state === 'new') ?? []
  return (
    <Frame of={props.of} title="For later" about="What you want to make some day. Nothing begins by itself">
      <div class="stack wide">
        <Show when={props.of.may()}>
          <form
            class="stack"
            onSubmit={(e) => {
              e.preventDefault()
              adding.run(async () => {
                await props.of.tell(`/projects/${props.of.id}/ideas`, { words: words(), part: about() })
                setWords(undefined)
              })
            }}
          >
            <textarea
              class="input"
              rows={3}
              aria-label="Something for later"
              placeholder="What would you like to have in the game, or have different?"
              value={words()}
              onInput={(e) => setWords(e.currentTarget.value)}
            />
            <div class="row">
              <select class="input fit" aria-label="What it is about" onChange={(e) => setAbout(e.currentTarget.value)}>
                <option value="">Something new</option>
                <For each={props.of.now()?.parts ?? []}>{(one) => <option value={one.id}>{one.name}</option>}</For>
              </select>
              <Act of={adding} class="btn main push" text="Add" now="Adding" disabled={words().trim() === ''} />
            </div>
          </form>
          <Trouble of={adding} />
        </Show>
        <Show
          when={waiting().length > 0}
          fallback={
            <p class="quiet">Nothing waits here. What helpers think of and you do not need now comes here, too.</p>
          }
        >
          <Later of={props.of} all={waiting()} />
        </Show>
      </div>
    </Frame>
  )
}

/** Other words for something on the list. */
function Change(props: { of: Project; idea: Idea; close: () => void }) {
  const saving = useWork()
  const [words, setWords] = createSignal(untrack(() => props.idea.words))
  return (
    <form
      class="stack words"
      onSubmit={(e) => {
        e.preventDefault()
        saving.run(async () => {
          await props.of.tell(`/ideas/${props.idea.id}`, { state: 'new', words: words() })
          props.close()
        })
      }}
    >
      <textarea
        class="input"
        rows={4}
        aria-label="Other words"
        value={words()}
        onInput={(e) => setWords(e.currentTarget.value)}
      />
      <Trouble of={saving} />
      <div class="row">
        <Act of={saving} text="Save" now="Saving" disabled={words().trim() === ''} />
        <button type="button" class="btn plain" onClick={() => props.close()}>
          Leave it
        </button>
      </div>
    </form>
  )
}

/** Things for later, with what one can do about each. */
export function Later(props: { of: Project; all: Idea[] }) {
  const deciding = useWork()
  const [made, setMade] = createSignal<Idea>()
  const [changed, setChanged] = createSignal<string>()
  const part = (i: Idea) => (i.part ? nameOf(untrack(props.of.now), i.part) : undefined)
  return (
    <>
      <ul class="lines">
        <For each={props.all} keyed={(i) => i.id}>
          {(i) => (
            <li class="later">
              <Show
                when={changed() !== i().id}
                fallback={<Change of={props.of} idea={i()} close={() => setChanged(undefined)} />}
              >
                <span class="words">
                  {i().words} <span class="quiet small">{[part(i())?.name, i().by].filter(Boolean).join(', ')}</span>
                </span>
              </Show>
              <span class="row" hidden={!props.of.may() || changed() === i().id}>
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
                <button type="button" class="btn plain" onClick={() => setChanged(i().id)}>
                  Change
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
