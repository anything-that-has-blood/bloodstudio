import { createSignal } from 'solid-js'

const [path, setPath] = createSignal(location.pathname)

export { path }

export const go = (to: string, replace = false) => {
  if (to !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', to)
  setPath(location.pathname)
  scrollTo(0, 0)
}

addEventListener('popstate', () => setPath(location.pathname))

/** Links stay in the page unless they lead out of it. */
addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const link = e.target instanceof Element ? e.target.closest('a') : null
  if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return
  if (link.hash && link.pathname === location.pathname) return
  e.preventDefault()
  go(link.pathname + link.search)
})
