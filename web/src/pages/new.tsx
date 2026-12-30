import { createSignal, For, untrack } from 'solid-js'
import { post, type State } from '../api'
import { load } from '../load'
import { helperOf, type Project, partAt } from '../project'
import { go } from '../route'
import { Act, Sheet, Trouble, useWork } from '../ui'

/** Something that the game does not have yet: its name, and what it should be. */
export function NewPart(props: { of: Project; words?: string; idea?: string; close: () => void }) {
  const asking = useWork()
  const state = load<State>('/state', 2000, (s) => !!s?.helper && !s.helper.includes('@'))
  const [name, setName] = createSignal('')
  const [words, setWords] = createSignal(untrack(() => props.words ?? ''))
  const [minutes, setMinutes] = createSignal(40)
  const send = async () => {
    const { part } = await post<{ id: string; part: string }>(`/projects/${props.of.id}/new`, {
      name: name(),
      words: words(),
      minutes: minutes(),
    })
    if (props.idea) await post(`/ideas/${props.idea}`, { state: 'done' })
    await props.of.again()
    props.close()
    go(partAt(props.of.id, part))
  }
  return (
    <Sheet title="A new part" close={props.close}>
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          asking.run(send)
        }}
      >
        <label class="stack">
          Name
          <input
            class="input"
            maxlength={60}
            placeholder="Double jump"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        <label class="stack">
          What should it be?
          <textarea
            class="input"
            rows={5}
            placeholder="In the air one can jump a second time, with a small puff of dust."
            value={words()}
            onInput={(e) => setWords(e.currentTarget.value)}
          />
        </label>
        <p class="quiet">
          A helper builds it. To bring it in, it may change any code of the game, so play the whole game after you put
          it in. The history takes you back.
        </p>
        <Trouble of={asking} />
        <div class="row">
          <a class="quiet small" href="/settings">
            {state.now()?.helper
              ? helperOf(state.now()?.helper ?? '', state.now()?.computers)
              : state.now()?.known
                ? 'No helper yet: the settings say how to get one'
                : 'Looking for a helper'}
          </a>
          <select
            class="plain push"
            aria-label="How long it may take"
            onChange={(e) => setMinutes(Number(e.currentTarget.value))}
          >
            <For each={[20, 40, 60, 120]}>
              {(m) => (
                <option value={m} selected={m === minutes()}>
                  {m} min
                </option>
              )}
            </For>
          </select>
          <Act
            of={asking}
            class="btn main"
            text="Make it"
            now="Beginning"
            disabled={name().trim() === '' || words().trim() === '' || !state.now()?.helper}
          />
        </div>
      </form>
    </Sheet>
  )
}
