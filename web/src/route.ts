import { createSignal } from 'solid-js'

const [path, setPath] = createSignal(location.pathname)

export { path }

/** Whether somebody went to another page, and pressed nothing since. What opens then takes the keys along. */
let moved = false
export const hasMoved = () => moved
for (const kind of ['keydown', 'pointerdown'])
  addEventListener(
    kind,
    () => {
      moved = false
    },
    true,
  )

export const go = (to: string, replace = false) => {
  if (location.pathname !== new URL(to, location.href).pathname) moved = true
  if (to !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', to)
  setPath(location.pathname)
  scrollTo(0, 0)
}

/** Goes on from here once some work is done. Whoever went somewhere else meanwhile stays there. */
export const onward = () => {
  const from = location.pathname
  return (to: string) => {
    if (location.pathname === from) go(to)
  }
}

/** Loads another page of the studio, or the same one anew. It never ends, so that the button before it stays as it is until then. */
export const leaveTo = (to: string) => {
  location.assign(to)
  return new Promise<never>(() => {})
}
// The browser may bring back a page as it was when somebody left it, with a button that still works on it.
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})

addEventListener('popstate', () => {
  moved = true
  setPath(location.pathname)
})

/** Links stay in the page unless they lead out of it. */
addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const link = e.target instanceof Element ? e.target.closest('a') : null
  if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return
  if (link.hash && link.pathname === location.pathname) return
  e.preventDefault()
  go(link.pathname + link.search)
})
