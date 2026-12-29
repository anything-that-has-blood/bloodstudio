import { Portal } from '@solidjs/web'
import { Check, type IconNode, Monitor, Moon, Sun, X } from 'bloodicons/nodes'
import type { Element as Piece } from 'solid-js'
import { createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { why } from './api'

export function Icon(props: { of: IconNode; size?: number }) {
  // Read here: a condition in `of` makes a memo, and Solid does not allow that in a ref.
  const parts = untrack(() => props.of)
  const draw = (svg: SVGSVGElement) => {
    for (const [tag, attrs] of parts) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
      for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v))
      svg.append(el)
    }
  }
  return (
    <svg
      ref={draw}
      width={props.size ?? 16}
      height={props.size ?? 16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      // A line of 1.5 is too faint below 20 pixels.
      stroke-width={(props.size ?? 16) < 20 ? 1.8 : 1.5}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    />
  )
}

const [toasts, setToasts] = createSignal<{ id: number; text: string; going?: boolean; way?: Way | undefined }[]>([])
let count = 0
type Way = { text: string; do: () => unknown }
/** Says something for a moment. With a way to take it back it stays longer. */
export const tell = (text: string, way?: Way) => {
  const id = ++count
  setToasts((all) => [...all.slice(-2), { id, text, way }])
  setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), way ? 12_000 : 4500)
}
export const tellWhy = (error: unknown) => tell(error instanceof Error ? error.message : 'Something went wrong.')

/** Says what goes on for as long as it takes. For work that begins in a menu, which is gone by then. */
export const during = async (text: string, work: Promise<unknown>) => {
  const id = ++count
  setToasts((all) => [...all.slice(-2), { id, text, going: true }])
  try {
    await work
  } catch (error) {
    tellWhy(error)
  }
  setToasts((all) => all.filter((t) => t.id !== id))
}

export function Toasts() {
  return (
    <div class="toasts" role="status">
      <For each={toasts()}>
        {(t) => (
          <div class="toast">
            {t.going && <i class="spin" />}
            {t.text}
            {t.way && (
              <button
                type="button"
                onClick={() => {
                  setToasts((all) => all.filter((one) => one.id !== t.id))
                  Promise.resolve(t.way?.do()).catch(tellWhy)
                }}
              >
                {t.way.text}
              </button>
            )}
          </div>
        )}
      </For>
    </div>
  )
}

export function Sheet(props: { title: string; wide?: boolean; close: () => void; children: Piece }) {
  let box: HTMLDialogElement | undefined
  onSettled(() => {
    box?.showModal()
  })
  return (
    <Portal>
      <dialog
        ref={box}
        class={props.wide ? 'sheet wide' : 'sheet'}
        onClose={() => props.close()}
        onKeyDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.target === box && box?.close()}
      >
        <h2>{props.title}</h2>
        <button type="button" class="btn plain icon shut" aria-label="Close" onClick={() => box?.close()}>
          <Icon of={X} />
        </button>
        {props.children}
      </dialog>
    </Portal>
  )
}

/** What a button says, and what it says with a spinner while it works. Both take the same room, so the button stays as it is. */
export function Doing(props: { busy: boolean; text: string; now: string; icon?: IconNode | undefined }) {
  return (
    <span class="doing">
      <span class={props.busy ? 'off' : ''}>
        <Show when={props.icon}>{(icon) => <Icon of={icon()} />}</Show>
        {props.text}
      </span>
      <span class={props.busy ? '' : 'off'} aria-live="polite">
        <i class="spin" />
        {props.now}
      </span>
    </span>
  )
}

/** Work that one or several buttons start. While it goes on, none of them can be pressed. `what` tells them apart. */
export function useWork() {
  const [busy, setBusy] = createSignal('')
  const [trouble, setTrouble] = createSignal('')
  let on = false
  const run = async (make: () => unknown, what = 'it') => {
    if (on) return
    on = true
    setTrouble('')
    setBusy(what)
    try {
      await make()
    } catch (error) {
      setTrouble(why(error))
    }
    on = false
    setBusy('')
  }
  return { busy, trouble, run }
}
export type Work = ReturnType<typeof useWork>

/** A button for something that takes time. Without `do` it sends its form. Put a `Trouble` of the same work beside it. */
export function Act(props: {
  of: Work
  text: string
  now: string
  what?: string
  icon?: IconNode | undefined
  /** Shows the icon alone, and says the text to screen readers. */
  only?: boolean
  class?: string
  disabled?: boolean
  /** What to ask before it begins. */
  sure?: string
  do?: () => unknown
}) {
  const busy = () => props.of.busy() === (props.what ?? 'it')
  const press = () => {
    const { do: make, sure, what } = props
    if (make && (!sure || confirm(sure))) props.of.run(make, what)
  }
  return (
    <button
      type={props.do ? 'button' : 'submit'}
      class={props.class ?? 'btn'}
      disabled={props.disabled || props.of.busy() !== ''}
      aria-busy={busy() ? 'true' : undefined}
      aria-label={props.only ? (busy() ? props.now : props.text) : undefined}
      onClick={press}
    >
      <Show when={props.only} fallback={<Doing busy={busy()} text={props.text} now={props.now} icon={props.icon} />}>
        <Show when={!busy() && props.icon} fallback={<i class="spin" />}>
          {(icon) => <Icon of={icon()} />}
        </Show>
      </Show>
    </button>
  )
}

/** Why it did not work, beside its button. */
export function Trouble(props: { of: Work }) {
  return (
    <Show when={props.of.trouble()}>
      <span class="wrong" role="alert">
        {props.of.trouble()}
      </span>
    </Show>
  )
}

export type Choice = {
  text: string
  icon?: IconNode
  keys?: string
  danger?: boolean
  line?: boolean
  on?: boolean
  do: () => void
}

const [menu, setMenu] = createSignal<{ x: number; y: number; items: Choice[] }>()
export const openMenu = (x: number, y: number, items: Choice[]) => setMenu({ x, y, items })
export const menuUnder = (e: { currentTarget: Element }, items: Choice[]) => {
  const at = e.currentTarget.getBoundingClientRect()
  openMenu(at.left, at.bottom + 4, items)
}

export function Menus() {
  const place = (el: HTMLDivElement) =>
    queueMicrotask(() => {
      const at = menu()
      if (!at) return
      // Below a finger that still rests, its lift would press whatever is there.
      if (matchMedia('(pointer: coarse)').matches)
        el.style.maxHeight = `min(70vh, 520px, ${Math.max(at.y - 16, innerHeight - at.y - 8)}px)`
      const box = el.getBoundingClientRect()
      el.style.left = `${Math.max(8, Math.min(at.x, innerWidth - box.width - 8))}px`
      el.style.top = `${Math.max(8, at.y + box.height > innerHeight - 8 ? Math.min(at.y, innerHeight) - box.height - 8 : at.y)}px`
      el.querySelector('button')?.focus({ preventScroll: true })
    })
  const step = (e: KeyboardEvent & { currentTarget: HTMLDivElement }) => {
    e.stopPropagation()
    if (e.key === 'Escape') setMenu(undefined)
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const all = [...e.currentTarget.querySelectorAll('button')]
    const { activeElement } = document
    const at = activeElement instanceof HTMLButtonElement ? all.indexOf(activeElement) : -1
    all[(at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus()
  }
  addEventListener(
    'pointerdown',
    (e) => {
      if (menu() && !(e.target instanceof Element && e.target.closest('.menu'))) setMenu(undefined)
    },
    true,
  )
  return (
    <Show when={menu()} keyed>
      {(m) => (
        <div class="menu" role="menu" tabindex="-1" ref={place} onKeyDown={step}>
          <For each={m.items}>
            {(item) => (
              <>
                {item.line && <hr />}
                <button
                  type="button"
                  role="menuitem"
                  class={item.danger ? 'danger' : ''}
                  onClick={() => {
                    setMenu(undefined)
                    item.do()
                  }}
                >
                  {item.icon && <Icon of={item.icon} size={15} />}
                  {item.text}
                  {item.keys && <kbd>{item.keys}</kbd>}
                  {item.on && <Icon of={Check} size={14} />}
                </button>
              </>
            )}
          </For>
        </div>
      )}
    </Show>
  )
}

const copyByHand = (text: string) => {
  const field = document.createElement('textarea')
  field.value = text
  const place = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
  place.append(field)
  field.select()
  document.execCommand('copy')
  field.remove()
}

export const copyText = async (text: string, done = 'Copied.') => {
  await navigator.clipboard.writeText(text).catch(() => copyByHand(text))
  tell(done)
}

export const download = (name: string, data: Blob | string, kind = 'text/plain') => {
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type: kind }) : data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// ── Light and dark ──

export type Look = 'light' | 'dark' | 'system'
const wish = matchMedia('(prefers-color-scheme: dark)')
const kept = localStorage.getItem('look')
const [look, setLookNow] = createSignal<Look>(kept === 'light' || kept === 'dark' ? kept : 'system')

export { look }

const paint = (to: Look) => {
  document.documentElement.dataset.look = to === 'system' ? (wish.matches ? 'dark' : 'light') : to
}
export const setLook = (to: Look) => {
  localStorage.setItem('look', to)
  setLookNow(to)
  paint(to)
}
wish.addEventListener('change', () => paint(look()))
paint(look())

/** The choices between light and dark for the whole app. */
export const looks = (): Choice[] =>
  [
    { to: 'light' as const, text: 'Light', icon: Sun },
    { to: 'dark' as const, text: 'Dark', icon: Moon },
    { to: 'system' as const, text: 'As the system', icon: Monitor },
  ].map(({ to, text, icon }) => ({ text, icon, on: look() === to, do: () => setLook(to) }))

export function LookButton() {
  return (
    <button
      type="button"
      class="btn plain icon"
      title="Light or dark"
      aria-label="Light or dark"
      onClick={(e) => menuUnder(e, looks())}
    >
      <Icon of={look() === 'system' ? Monitor : look() === 'dark' ? Moon : Sun} />
    </button>
  )
}
