import { createSignal, For, untrack } from 'solid-js'
import { post } from '../api'
import { draft } from '../draft'
import { type Project, partAt } from '../project'
import { onward } from '../route'
import { Act, Sheet, Trouble, tellWhy, useWork } from '../ui'
import { Newest } from './github'
import { HelperNote, useHelper } from './helper'

/** Something that the game does not have yet: its name, and what it should be. */
export function NewPart(props: { of: Project; words?: string; idea?: string; close: () => void }) {
  const asking = useWork()
  const helper = useHelper()
  // Whoever closes it by mistake finds what they wrote.
  const kept = untrack(() => `${props.of.id} new ${props.idea ?? ''}`)
  const [typed, setName] = draft(`${kept} name`)
  const [written, setWords] = draft(kept)
  const name = () => typed() ?? ''
  const words = () => written() ?? props.words ?? ''
  const [minutes, setMinutes] = createSignal(40)
  const send = async () => {
    const on = onward()
    const { part } = await post<{ id: string; part: string }>(`/projects/${props.of.id}/new`, {
      name: name(),
      words: words(),
      minutes: minutes(),
    })
    setName(undefined)
    setWords(undefined)
    if (props.idea) post(`/ideas/${props.idea}`, { state: 'done' }).catch(tellWhy)
    await props.of.again()
    props.close()
    on(partAt(props.of.id, part))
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
          <HelperNote of={helper}>
            A helper builds it. To bring it in, it may change any code of the game, so play the whole game after you put
            it in. The history takes you back.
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
          <Act
            of={asking}
            class="btn main"
            text="Make it"
            now="Beginning"
            disabled={name().trim() === '' || words().trim() === '' || !helper.ready()}
          />
        </div>
      </form>
    </Sheet>
  )
}
