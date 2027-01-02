// How the own AI is told to answer: one text for each thing it is asked about, the same for everybody. spec: ASK-017
import type { ChatKind } from './chat'

/** A chat by what it is about, and the analysis on SCR-facts. */
export type PromptKind = ChatKind | 'faceoff'
export const PROMPT_KINDS = ['game', 'profile', 'team', 'match', 'nothing', 'faceoff'] as const satisfies readonly PromptKind[]

/** In characters. spec: ASK-017.S4 */
export const PROMPT_LENGTH = 6_000

const SHORT = 'Short, high-elo terms, no basics. The most important thing first.'
/** spec: ASK-015 */
const REVIEW = [
  'When the question asks for a review of the game, go through these points. When it asks for something else, answer only that.',
  'Use very simple words. For each point its name in bold, then one or two short sentences with the number that shows it. When the data says nothing about a point, say that in a few words and do not guess.',
  '1. Result: why it was won or lost, in one sentence. The lanes, one fight, the objectives or the draft?',
  '2. Lanes: who won and who lost which lane, and whether that decided the game.',
  '3. Turning point: the fight or moment after which one team got a lot of gold in a short time, and where it was, such as at Baron or drake.',
  '4. The pick: how well the champion of the player fit into the own team and into the other one.',
  '5. Best pick: a pick of the ten that was exceptionally good in this game, and why. If there was none, say so.',
  '6. Roaming and tempo: were the roams of the player good or bad? Look at kills away from the lane and at CS and XP at that time.',
  '7. Work on: one thing for the next game.',
  'Short and simple sentences. Game terms are fine, no basics. The most important thing first.',
].join('\n')
const OPTIONS = ['Each list has 2 or 3 options, each with its reason, best first. Options, never one order: we decide.', 'Short, high-elo terms, no basics. Each "why" and "how" at most 25 words.'].join('\n')

/** Those of this version of the app. A changed text gets the next number, or the one of the shared database stays in use. */
export const BUILT_IN: Record<PromptKind, { version: number; text: string }> = {
  game: { version: 1, text: REVIEW },
  profile: { version: 1, text: SHORT },
  team: { version: 1, text: SHORT },
  match: { version: 1, text: SHORT },
  nothing: { version: 1, text: SHORT },
  faceoff: { version: 1, text: OPTIONS },
}

/** What is known here of one prompt besides the one of the app. */
export interface KnownPrompt {
  /** The newest one of the shared database. Null: none was taken yet. */
  shared: { version: number; text: string; at: number } | null
  /** Used on this PC only. */
  draft: string | null
}

/** `draft`: an own one. `old`: it was asked before the prompts had numbers. */
export type PromptVersion = `${number}` | 'draft' | 'old'
export const PROMPT_VERSION = /^([1-9]\d{0,4}|draft|old)$/

export const isPrompt = (text: string) => text.trim() !== '' && text.length <= PROMPT_LENGTH

/** The one for everybody. spec: ASK-017.S2, ASK-017.S4 */
export function promptForAll(kind: PromptKind, { shared }: Pick<KnownPrompt, 'shared'>): { version: number; text: string; from: 'app' | 'shared'; at: number | null } {
  const own = BUILT_IN[kind]
  return shared && shared.version > own.version && isPrompt(shared.text) ? { ...shared, from: 'shared' } : { ...own, from: 'app', at: null }
}

export interface PromptInUse {
  version: PromptVersion
  text: string
}
/** The one that this PC sends. spec: SET-035.S4 */
export function promptInUse(kind: PromptKind, known: KnownPrompt): PromptInUse {
  if (known.draft !== null && isPrompt(known.draft)) return { version: 'draft', text: known.draft }
  const { version, text } = promptForAll(kind, known)
  return { version: `${version}`, text }
}
export const builtIn = (kind: PromptKind): PromptInUse => promptInUse(kind, { shared: null, draft: null })
