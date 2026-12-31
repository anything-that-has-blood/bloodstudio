import { post } from './api'
import { leaveTo } from './route'

export type Kind = 'github' | 'google'
export const SERVICES: Record<Kind, string> = { github: 'GitHub', google: 'Google' }
export const isKind = (text: string): text is Kind => text in SERVICES

/** `first` is the secret of the link in the log, when somebody makes the first account. */
type Begun = { key: string; next: string; first: string }

/** Goes to GitHub or Google, which come back to /with/KIND in this tab. */
export async function leave(kind: Kind, next: string, first = '') {
  const { url, key } = await post<{ url: string; key: string }>('/leave', { kind })
  const begun: Begun = { key, next, first }
  sessionStorage.setItem(kind, JSON.stringify(begun))
  return leaveTo(`${url}&prompt=select_account`)
}

/** Ends what `leave` began, and says where they wanted to go. */
export async function comeBack(kind: Kind): Promise<string> {
  const begun: Begun | null = JSON.parse(sessionStorage.getItem(kind) ?? 'null')
  sessionStorage.removeItem(kind)
  const back = new URLSearchParams(location.search)
  const code = back.get('code')
  if (!begun?.key || !code) throw new Error('The login did not end. Try again.')
  const got = await post<{ secret?: string; error?: string }>('/social', {
    kind,
    key: begun.key,
    state: back.get('state') ?? '',
    code,
    first: begun.first,
  })
  if (!got.secret) throw new Error(got.error ?? 'The login did not end. Try again.')
  await post('/enter', { secret: got.secret })
  return begun.next
}
