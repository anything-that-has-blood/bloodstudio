import { createSignal, For, untrack } from 'solid-js'
import { post } from '../api'
import { draft } from '../draft'
import { type Project, partAt } from '../project'
import { onward } from '../route'
import { Act, Sheet, Trouble, useWork } from '../ui'
import { Newest } from './github'
import { HelperNote, useHelper } from './helper'

/** A helper looks through the game for mechanics that the studio does not know yet. */
export function MoreParts(props: { of: Project; close: () => void }) {
  const asking = useWork()
  const helper = useHelper()
  const [written, setWords] = draft(untrack(() => `${props.of.id} more`))
  const words = () => written() ?? ''
  const [minutes, setMinutes] = createSignal(40)
  const send = async () => {
    const on = onward()
    const { id, part } = await post<{ id: string; part: string }>(`/projects/${props.of.id}/more`, {
      words: words(),
      minutes: minutes(),
    })
    setWords(undefined)
    await props.of.again()
    props.close()
    on(partAt(props.of.id, part, id))
  }
  return (
    <Sheet title="Find more parts" close={props.close}>
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault()
          asking.run(send)
        }}
      >
        <label class="stack">
          What would you like to work on?
          <textarea
            class="input"
            rows={4}
            placeholder="How one shoots, and how the keeper dives. Leave it empty, and the helper chooses."
            value={words()}
            onInput={(e) => setWords(e.currentTarget.value)}
          />
        </label>
        <p class="quiet">
          <HelperNote of={helper}>
            A helper reads the game and makes each mechanic visible alone, with sliders. It does not change how the game
            plays. You look at what it found before it goes in.
          </HelperNote>
        </p>
        <Newest of={props.of} />
        <Trouble of={asking} />
        <div class="row">
          <a class="quiet small" href="/settings">
            {helper.name()}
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
          <Act of={asking} class="btn main" text="Look for them" now="Beginning" disabled={!helper.ready()} />
        </div>
      </form>
    </Sheet>
  )
}
