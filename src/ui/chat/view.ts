import type { ChatAbout } from '../../core/chat'
import { FIRST_FILTERS } from '../../core/types'
import { createKept } from '../kept'

/** What is open, and what was typed. */
export interface ChatView {
  /** Null: a new one. */
  chat: string | null
  /** The new one. */
  about: ChatAbout
  /** By chat, and `NEW`. What is missing was not touched. */
  drafts: Record<string, string>
}
export const NEW = 'new'
export const MY_PROFILE: ChatAbout = { kind: 'profile', filters: FIRST_FILTERS, of: null }

/** SCR-ai comes back with the chat that was open last, in both areas. spec: ASK-012.S2 */
export const chatView = createKept<ChatView>({ chat: null, about: MY_PROFILE, drafts: {} })

export function withDraft(view: ChatView, chat: string | null, draft: string | undefined): ChatView {
  const { [chat ?? NEW]: _, ...drafts } = view.drafts
  return { ...view, drafts: draft === undefined ? drafts : { ...drafts, [chat ?? NEW]: draft } }
}
