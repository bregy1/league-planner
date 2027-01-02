// The chats with the own AI, as SCR-ai shows them. spec: ASK-009 to ASK-013
import type { Feedback } from './feedback'
import type { LookUp } from './lookUps'
import type { AiProblem } from './ownAi'
import type { Champion, Filters, ProfileChoice } from './types'

export const CHAT_LIMITS = {
  question: 4_000,
  /** What stands before the first question. */
  text: 100_000,
  /** Own games to choose from. */
  games: 30,
}

/** What a new chat is about. `lineup`: substitutes who play. spec: ASK-010 */
export type ChatAbout =
  | { kind: 'nothing' }
  /** `of`: null for the own accounts. */
  | { kind: 'profile'; filters: Filters; of: ProfileChoice | null }
  | { kind: 'game'; id: string; of: ProfileChoice | null }
  | { kind: 'team'; team: string; lineup: string[] }
  /** `team`: the enemy. `fixture`: null for the one that counts now. */
  | { kind: 'match'; team: string; fixture: string | null; lineup: string[] }
export type ChatKind = ChatAbout['kind']
export const CHAT_KINDS = ['nothing', 'profile', 'game', 'team', 'match'] as const satisfies readonly ChatKind[]

/** What it is about in words for the player, with names. It never leaves this PC. */
export type ChatSubject =
  | { kind: 'nothing' }
  /** `name`: null for me. */
  | { kind: 'profile'; name: string | null }
  /** `win` and `startedAt` are missing in a chat of before CR-0111. `win`: null for a game that does not count. */
  | { kind: 'game'; name: string | null; champion: string; enemy: string | null; score: string; win?: boolean | null; startedAt?: number }
  /** `name`: empty for an own team without one. */
  | { kind: 'team'; name: string; own: boolean }
  /** `date`: YYYY-MM-DD, null without a match. */
  | { kind: 'match'; name: string; date: string | null }

/** The same thing has the same words, so that it is not opened twice. spec: ASK-011.S4 */
export const keyOfAbout = (about: ChatAbout): string => {
  switch (about.kind) {
    case 'nothing':
      return 'nothing'
    case 'profile':
      return `profile ${about.of?.player ?? ''}`
    case 'game':
      return `game ${about.id} ${about.of?.player ?? ''}`
    case 'team':
      return `team ${about.team}`
    case 'match':
      return `match ${about.team} ${about.fixture ?? ''}`
  }
}

/** The text before the first question, or why there is none. spec: ASK-010.S6, ASK-010.S8 */
export type ChatText = { kind: 'text'; text: string; subject: ChatSubject } | { kind: 'missing'; reason: 'gone' | 'noGames' | 'noTeam' }

export interface Tokens {
  sent: number
  received: number
}

export interface ChatMessage {
  id: string
  /** `app`: what it looked up for the AI. spec: ASK-014.S2 */
  whose: 'player' | 'ai' | 'app'
  /** Of an answer without its marks for the app. Of a look-up exactly what was sent back. */
  text: string
  at: number
  /** Of an answer: who wrote it. spec: ASK-012.S5 */
  model: string | null
  /** spec: ASK-009.S5 */
  isCut: boolean
  /** Of an answer: questions to go on with. spec: ASK-009.S8 */
  next: string[]
  /** Of a look-up: what was asked for. Null for one that the app does not understand. */
  lookUps: (LookUp | null)[]
  /** Of an answer: what the player says about it. spec: ASK-016 */
  feedback: Feedback | null
}

/** How it stands with the last question. Null: it has its answer. */
export type ChatNow =
  | { kind: 'writing'; model: string; since: number }
  | { kind: 'failed'; model: string; problem: AiProblem; said?: string }
  /** It has no answer, and nobody is at it: the app was closed meanwhile. */
  | { kind: 'open' }

export interface ChatRow {
  id: string
  about: ChatAbout
  /** Its first question. spec: A-421 */
  title: string
  subject: ChatSubject
  /** The ID of the game it is about. spec: ASK-012.S1 */
  game: string | null
  /** Its last question. */
  at: number
  isWriting: boolean
}
export interface ChatPage extends ChatRow {
  /** What stands before the first question. */
  text: string
  messages: ChatMessage[]
  now: ChatNow | null
  /** Of the whole chat. Null when the maker never said it. spec: ASK-009.S3 */
  tokens: Tokens | null
}
export interface ChatList {
  /** Null: no own AI, or none chosen. spec: ASK-013 */
  model: string | null
  /** The newest first. */
  chats: ChatRow[]
}

/** What a new chat can be about. */
export interface ChatChoices {
  /** Own ones, the newest first. */
  games: { id: string; champion: Champion; enemy: Champion | null; win: boolean; score: string; startedAt: number }[]
  /** The own team first. */
  teams: { id: string; name: string; own: boolean }[]
}
