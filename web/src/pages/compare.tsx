import { createMemo, createSignal, For, Show } from 'solid-js'
import { type Part, post } from '../api'
import { type Project, partAt } from '../project'
import { go } from '../route'
import { Shell } from '../Shell'
import { type Game, type Knob, Stage, useGame } from '../Stage'
import { Act, Trouble, useWork } from '../ui'
import { Clock, type Shown, shownOf } from './part'
import { Bar, menuOf, PartList } from './project'

const MOMENTS = [0.5, 1, 2, 3, 5, 8]

/** Two versions side by side, at the same moment. */
export function Compare(props: { of: Project; part: Part; left: Shown; right: Shown }) {
  const [left, right] = [useGame(), useGame()]
  const deciding = useWork()
  const [moment, setMoment] = createSignal('')
  const all = createMemo(() => shownOf(props.of, props.part).filter((s) => s.page))
  const both = (words: string) => {
    left.say(words)
    right.say(words)
  }
  const ready = () => left.there() && right.there()
  const rows = createMemo(() => (ready() ? differences(left.told()?.knobs ?? [], right.told()?.knobs ?? []) : []))
  const place = (l: string, r: string) => partAt(props.of.id, props.part.id, `${r}/with/${l}`)
  const side = (shown: Shown, game: Game, label: string, to: (id: string) => string) => (
    <section class="theatre" aria-label={label}>
      <div class="stage">
        <Stage
          of={game}
          page={shown.page}
          address={shown.address}
          title={`${props.part.name}, ${shown.name.toLowerCase()}`}
        />
        <Show when={shown.address && !game.there()}>
          <p class="over" role="status">
            <i class="spin" /> It begins in a moment
          </p>
        </Show>
      </div>
      <div class="row">
        <select class="input fit" aria-label={label} onChange={(e) => go(to(e.currentTarget.value))}>
          <For each={all()}>
            {(s) => (
              <option value={s.id} selected={s.id === shown.id}>
                {s.name}
              </option>
            )}
          </For>
        </select>
        <span class="quiet cut">{shown.state}</span>
        <Show when={props.of.may() && shown.version?.state === 'new' && shown.version.ready && shown.version}>
          {(v) => (
            <Act
              of={deciding}
              what={v().id}
              class="btn main push"
              text={`Put ${v().number} in the game`}
              now="Putting it in"
              do={async () => {
                await post(`/versions/${v().id}/put`)
                go(partAt(props.of.id, props.part.id, v().id))
              }}
            />
          )}
        </Show>
      </div>
    </section>
  )
  return (
    <Shell
      title={props.part.name}
      about={`${props.left.name} and ${props.right.name.toLowerCase()}, the same moment`}
      menu={menuOf(props.of)}
      bar={<Bar of={props.of} />}
      list={<PartList of={props.of} kind={props.part.kind} />}
      actions={
        <a class="btn" href={partAt(props.of.id, props.part.id, props.right.id)}>
          Back
        </a>
      }
    >
      <div class="look">
        <Trouble of={deciding} />
        <div class="two">
          <Show when={props.left.id} keyed>
            {side(props.left, left, 'On the left', (id) => place(id, props.right.id))}
          </Show>
          <Show when={props.right.id} keyed>
            {side(props.right, right, 'On the right', (id) => place(props.left.id, id))}
          </Show>
        </div>
        <Clock games={[left, right]}>
          <span class="quiet small">Both after</span>
          <fieldset class="pick" aria-label="Both after so many seconds">
            <For each={MOMENTS}>
              {(s) => (
                <button
                  type="button"
                  disabled={!ready()}
                  aria-pressed={moment() === String(s) ? 'true' : 'false'}
                  onClick={() => {
                    setMoment(String(s))
                    both(`to ${s}`)
                  }}
                >
                  {s} s
                </button>
              )}
            </For>
          </fieldset>
        </Clock>
        <section class="stack">
          <h2>What is different</h2>
          <Show
            when={rows().length > 0}
            fallback={
              <p class="quiet">
                {!props.right.address
                  ? 'This game shows no part alone, so it has no settings to compare.'
                  : ready()
                    ? 'The settings of both are the same. The difference is in how it is made.'
                    : 'It comes with the games.'}
              </p>
            }
          >
            <table>
              <thead>
                <tr>
                  <th>Setting</th>
                  <th>{props.left.name}</th>
                  <th>{props.right.name}</th>
                </tr>
              </thead>
              <tbody>
                <For each={rows()}>
                  {(r) => (
                    <tr>
                      <td>{r.name}</td>
                      <td>{r.left}</td>
                      <td>{r.right}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </Show>
        </section>
      </div>
    </Shell>
  )
}

const round = (k: Knob | undefined) =>
  k ? (k.kind === 'number' ? String(Math.round(Number(k.value) * 1000) / 1000) : k.value) : 'is not there'

const differences = (left: Knob[], right: Knob[]) =>
  [...new Set([...left, ...right].filter((k) => k.kind !== 'press').map((k) => k.name))]
    .map((name) => ({
      name,
      left: round(left.find((k) => k.name === name)),
      right: round(right.find((k) => k.name === name)),
    }))
    .filter((r) => r.left !== r.right)
