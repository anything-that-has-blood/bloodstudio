import { createSignal } from 'solid-js'

const KEPT = 'draft '

/** Words that somebody writes and has not sent yet. They stay when the page changes or loads anew, until this tab is closed. Nothing: nobody wrote anything. */
export function draft(name: string) {
  const key = KEPT + name
  const [words, setWords] = createSignal(sessionStorage.getItem(key) ?? undefined)
  const write = (to: string | undefined) => {
    setWords(to)
    if (to === undefined) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, to)
  }
  return [words, write] as const
}

/** Whoever logs out leaves nothing behind for the next one. */
export const forgetDrafts = () => {
  for (const key of Object.keys(sessionStorage)) if (key.startsWith(KEPT)) sessionStorage.removeItem(key)
}
