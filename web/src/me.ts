import { createSignal } from 'solid-js'
import { get, type Me, type Role, trust } from './api'

const [me, setMe] = createSignal<Me>()

export { me }

/** Asks again who is here and which workspaces they have. */
export const lookAgain = async () => {
  const now = await get<Me>('/me')
  trust(now.csrf)
  setMe(() => now)
}

const KEPT = 'workspace'
const [picked, setPicked] = createSignal(localStorage.getItem(KEPT) ?? '')

/** The workspace in which one works now. */
export const workspace = () => {
  const all = me()?.workspaces ?? []
  return all.find((w) => w.id === picked()) ?? all[0]
}
export const pick = (id: string) => {
  localStorage.setItem(KEPT, id)
  setPicked(id)
}

export const ROLES: { id: Role; text: string; may: string }[] = [
  { id: 'viewer', text: 'Viewer', may: 'looks, plays and writes down ideas' },
  { id: 'editor', text: 'Editor', may: 'also opens and changes games' },
  { id: 'admin', text: 'Admin', may: 'also invites people and takes projects off the list' },
]
export const roleOf = (id: Role) => (id === 'owner' ? 'Owner' : (ROLES.find((r) => r.id === id)?.text ?? ''))
export const leads = (role: Role | undefined) => role === 'owner' || role === 'admin'
