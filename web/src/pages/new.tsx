import { createSignal, For, untrack } from 'solid-js'
import { post } from '../api'
import { draft } from '../draft'
import { type Project, partAt } from '../project'
import { onward } from '../route'
import { Act, Sheet, Trouble, tell, tellWhy, useWork } from '../ui'
import { Newest } from './github'
import { HelperNote, useHelper } from './helper'

/** The first line of something for later is its name when more follows. */
const parted = (words: string) => {
  const [first = '', ...rest] = words.split('\n')
  const more = rest.join('\n').trim()
  return more && first.length <= 60 ? { name: first.trim(), words: more } : { name: '', words }
}

/** Something that the game does not have yet: its name, and what it should be. */
export function NewPart(props: { of: Project; words?: string; idea?: string; close: () => void }) {
  const asking = useWork()
  const helper = useHelper()
  // Whoever closes it by mistake finds what they wrote.
  const kept = untrack(() => `${props.of.id} new ${props.idea ?? ''}`)
  const [typed, setName] = draft(`${kept} name`)
  const [written, setWords] = draft(kept)
  const known = untrack(() => parted(props.words ?? ''))
  const name = () => typed() ?? known.name
  const words = () => written() ?? known.words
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
  const keep = async () => {
    const all = [name().trim(), words().trim()].filter(Boolean).join('\n')
    if (props.idea) await props.of.tell(`/ideas/${props.idea}`, { state: 'new', words: all })
    else await props.of.tell(`/projects/${props.of.id}/ideas`, { words: all })
    setName(undefined)
    setWords(undefined)
    props.close()
    tell('It is on the list for later.')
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
            what="later"
            text="Keep it for later"
            now="Keeping it"
            disabled={name().trim() === '' && words().trim() === ''}
            do={keep}
          />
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
