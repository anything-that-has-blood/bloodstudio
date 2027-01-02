import { Copy, SquareTerminal } from 'bloodicons/nodes'
import { createSignal, For, Match, Show, Switch } from 'solid-js'
import type { State } from '../api'
import { load } from '../load'
import { me } from '../me'
import { copyText, Icon } from '../ui'

/** Claude Code takes no longer words from a link. */
const LONGEST = 5000
const KEPT = 'claude on'
const quoted = (text: string) => `'${text.replaceAll("'", "'\\''")}'`
const [picked, setPicked] = createSignal(localStorage.getItem(KEPT) ?? '')

/** On which computers of this person Claude Code can work with the studio: the one with the studio, or those that they connected. */
export function useClaude() {
  // Somebody without a computer connects one in the settings, and comes back to a new page.
  const state = load<State>('/state', 2000, (s) => !!s && (!!s.desk || (!me()?.local && s.computers.length === 0)))
  const all = () => {
    const s = state.now()
    if (!s) return []
    if (me()?.local) return s.desk ? [{ id: '', name: '', desk: s.desk }] : []
    return s.computers.filter((c) => c.near && c.desk)
  }
  return {
    all,
    one: () => all().find((c) => c.id === picked()) ?? all()[0],
    /** Whether the button is there. A studio on this computer always gets it in a moment. */
    may: () => !!me()?.local || all().length > 0,
    /** The computers that could have it, and `undefined` as long as nobody knows. */
    others: () => (me()?.local || all().length ? undefined : state.now()?.computers),
  }
}
type Claude = ReturnType<typeof useClaude>

/** Opens Claude Code with words in its field, where the person can still change them. The browser opens it on its own computer, so the page says which one that has to be. */
export function InClaude(props: { of: Claude; words: string; main?: boolean; disabled?: boolean }) {
  const words = () => `Use the tools of the MCP server “studio”, and follow its instructions.\n${props.words}`
  const fits = () => words().length <= LONGEST
  return (
    <Show when={props.of.one()}>
      {(on) => (
        <div class="stack">
          <div class="row wraps">
            <Show
              when={fits() && !props.disabled}
              fallback={
                <button type="button" class={props.main ? 'btn main' : 'btn'} disabled>
                  <Icon of={SquareTerminal} />
                  Start in Claude Code
                </button>
              }
            >
              <a
                class={props.main ? 'btn main' : 'btn'}
                href={`claude-cli://open?cwd=${encodeURIComponent(on().desk)}&q=${encodeURIComponent(words())}`}
              >
                <Icon of={SquareTerminal} />
                Start in Claude Code
              </a>
            </Show>
            <button
              type="button"
              class="btn plain"
              disabled={props.disabled}
              onClick={() =>
                copyText(`cd ${quoted(on().desk)} && claude ${quoted(words())}`, 'Copied. Paste it into a terminal.')
              }
            >
              <Icon of={Copy} />
              Copy as a command
            </button>
            <Show when={props.of.all().length > 1}>
              <select
                class="input fit"
                aria-label="The computer with Claude Code"
                value={on().id}
                onChange={(e) => {
                  localStorage.setItem(KEPT, e.currentTarget.value)
                  setPicked(e.currentTarget.value)
                }}
              >
                <For each={props.of.all()}>{(c) => <option value={c.id}>{c.name}</option>}</For>
              </select>
            </Show>
          </div>
          <p class="quiet small">
            <Show when={fits()} fallback="This is too long for a link. Copy it as a command.">
              It opens in a terminal on {on().name ? `“${on().name}”, so press it there` : 'this computer'}. Press Enter
              in the terminal to begin, and watch the result here. Nothing opens? Then copy the command.
            </Show>
          </p>
        </div>
      )}
    </Show>
  )
}

/** Why the button is not there, for somebody who works with a studio on a server. */
export function NoClaude(props: { of: Claude }) {
  const near = () => props.of.others()?.find((c) => c.near)
  return (
    <Show when={props.of.others()}>
      {(all) => (
        <p class="quiet small">
          <Switch
            fallback={
              <>
                You can also work from your own Claude Code. <a href="/settings">Connect your computer first.</a>
              </>
            }
          >
            <Match when={near()}>
              {(c) => `To start Claude Code from here, install the newest version of the program on “${c().name}”.`}
            </Match>
            <Match when={all()[0]}>
              {(c) => (
                <>
                  To start Claude Code from here, “{c().name}” has to be connected.{' '}
                  <a href="/settings">The settings say how.</a>
                </>
              )}
            </Match>
          </Switch>
        </p>
      )}
    </Show>
  )
}
