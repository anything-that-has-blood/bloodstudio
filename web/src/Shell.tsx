import type { IconNode } from 'bloodicons/nodes'
import { Settings as Cog } from 'bloodicons/nodes'
import type { Element as Piece } from 'solid-js'
import { createEffect, createMemo, For, onSettled, Show } from 'solid-js'
import { gone, type State } from './api'
import { NAME } from './brand'
import { load } from './load'
import { me } from './me'
import { hasMoved, path } from './route'
import { Icon, useWork } from './ui'

export type Place = { text: string; icon: IconNode; to: string; count?: number } | 'line'

/** The arrangement of each screen: the bar above, the menu on the left, the thing itself in the middle, and what one can do with it on the right. */
export function Shell(props: {
  title: string
  about?: string | undefined
  menu: Place[]
  /** What the bar above says of the project. */
  bar?: Piece
  /** A list below the menu. */
  list?: Piece
  actions?: Piece
  right?: Piece
  children: Piece
}) {
  // Each look at it would make all of it again.
  const right = createMemo(() => props.right)
  createEffect(
    () => props.title,
    (title) => {
      document.title = title === NAME ? NAME : `${title} – ${NAME}`
    },
  )
  let title!: HTMLHeadingElement
  // The link that somebody pressed is gone with the page before. Without this the Tab key begins at the top again.
  onSettled(() => {
    if (hasMoved() && (document.activeElement ?? document.body) === document.body) title.focus({ preventScroll: true })
  })
  return (
    <div class="studio">
      <header class="top">
        <a class="logo" href="/">
          <img src="/icon.svg" width="18" height="18" alt="" />
          <span class="cut">{NAME}</span>
        </a>
        {props.bar}
        <a
          class={props.bar ? 'btn plain icon last' : 'btn plain icon push'}
          href="/settings"
          aria-label="Settings"
          title="Settings"
        >
          <Icon of={Cog} />
        </a>
      </header>
      <nav class="left" aria-label="Menu">
        <ul>
          <For each={props.menu} keyed={(place) => (place === 'line' ? place : place.to)}>
            {(place) => {
              const link = () => place() as Exclude<Place, 'line'>
              return place() === 'line' ? (
                <li aria-hidden="true">
                  <hr />
                </li>
              ) : (
                <li>
                  <a href={link().to} aria-current={path() === link().to ? 'page' : undefined}>
                    <Icon of={link().icon} size={15} />
                    <span class="text">{link().text}</span>
                    <Show when={link().count}>
                      <span class="quiet small">{link().count}</span>
                    </Show>
                  </a>
                </li>
              )
            }}
          </For>
        </ul>
        {props.list}
      </nav>
      <main class="centre">
        <header>
          <h1 ref={title} tabindex={-1}>
            {props.title}
          </h1>
          <Show when={props.about}>
            <span class="quiet cut">{props.about}</span>
          </Show>
          <div class="row push">{props.actions}</div>
        </header>
        <Lost />
        <Room />
        <div class="body">{props.children}</div>
      </main>
      <Show when={right()}>
        <aside class="right" aria-label="About it">
          {right()}
        </aside>
      </Show>
    </div>
  )
}

/** The studio has ended, or the way to it. What is on the page stays, and it goes on by itself. */
function Lost() {
  return (
    <Show when={gone()}>
      <p class="tight" role="alert">
        <i class="dot warn" />
        <span>
          There is no connection to the studio.{' '}
          {me()?.local
            ? 'Start it again where you started it. This page then goes on by itself.'
            : 'This page goes on by itself as soon as it is back.'}
        </span>
      </p>
    </Show>
  )
}

/** Says it before the disk is full. */
function Room() {
  const state = load<State>('/state', 15_000)
  const left = () => (state.now()?.room ?? 0) / 1e9
  return (
    <Show when={state.now()?.tight}>
      <p class="tight" role="status">
        <i class="dot warn" />
        <span>
          The disk of the studio is nearly full: {left().toFixed(1)} GB are left. Take projects that you do not need off{' '}
          <a href="/">the list</a>, or give it more room.
        </span>
      </p>
    </Show>
  )
}

/** While something loads, or why it did not and a way to try again. */
export function Wait(props: { what: string; lost?: string; again?: () => unknown }) {
  const trying = useWork()
  return (
    <div class="wait">
      <Show
        when={!trying.busy() && props.lost}
        fallback={
          <p class="row" role="status">
            <i class="spin" />
            {props.what}
          </p>
        }
      >
        <p role="alert">{props.lost}</p>
        <button type="button" class="btn" onClick={() => trying.run(() => props.again?.())}>
          Try again
        </button>
      </Show>
    </div>
  )
}
