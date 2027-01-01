import { Copy, SquareTerminal } from 'bloodicons/nodes'
import { Show } from 'solid-js'
import type { State } from '../api'
import { load } from '../load'
import { me } from '../me'
import { copyText, Icon } from '../ui'

/** Claude Code takes no longer words from a link. */
const LONGEST = 5000
const quoted = (text: string) => `'${text.replaceAll("'", "'\\''")}'`

/** Opens Claude Code on this computer with words in its field, where the person can still change them. Elsewhere there is no such button: the studio has to be on the same computer. */
export function InClaude(props: { words: string; main?: boolean; disabled?: boolean }) {
  const state = me()?.local ? load<State>('/state', 2000, (s) => !s?.desk) : { now: () => undefined }
  const words = () => `Use the tools of the MCP server “studio”, and follow its instructions.\n${props.words}`
  const fits = () => words().length <= LONGEST
  return (
    <Show when={state.now()?.desk}>
      {(desk) => (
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
                href={`claude-cli://open?cwd=${encodeURIComponent(desk())}&q=${encodeURIComponent(words())}`}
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
                copyText(`cd ${quoted(desk())} && claude ${quoted(words())}`, 'Copied. Paste it into a terminal.')
              }
            >
              <Icon of={Copy} />
              Copy as a command
            </button>
          </div>
          <p class="quiet small">
            <Show when={fits()} fallback="This is too long for a link. Copy it as a command.">
              It opens in a terminal on this computer. Press Enter there to begin, and watch the result here. Nothing
              opens? Then copy the command.
            </Show>
          </p>
        </div>
      )}
    </Show>
  )
}
