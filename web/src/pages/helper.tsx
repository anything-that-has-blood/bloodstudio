import { Show } from 'solid-js'
import type { State } from '../api'
import { load } from '../load'
import { helperOf } from '../project'

/** Who would do what somebody asks for now, and whether they can. */
export function useHelper() {
  const state = load<State>('/state', 2000, (s) => !!s?.helper && !s.helper.includes('@'))
  const kind = () => state.now()?.helper ?? ''
  /** The computer of the chosen helper, when it is not there. */
  const away = () => state.now()?.computers.find((c) => !c.near && kind().endsWith(`@${c.id}`))
  const none = () => !!state.now()?.known && !kind()
  return {
    away,
    none,
    ready: () => kind() !== '' && !away(),
    name: () => (none() ? 'No helper yet' : kind() ? helperOf(kind(), state.now()?.computers) : 'Looking for a helper'),
  }
}

/** What stands in the way of a helper, and else the words of the page. */
export function HelperNote(props: { of: ReturnType<typeof useHelper>; children: string }) {
  return (
    <Show
      when={props.of.none()}
      fallback={
        <Show when={props.of.away()} fallback={props.children}>
          {(c) => (
            <>
              The computer “{c().name}” is not connected. <a href="/settings">The settings say how to start it.</a>
            </>
          )}
        </Show>
      }
    >
      There is no helper on this computer. <a href="/settings">The settings say how to get one.</a>
    </Show>
  )
}
