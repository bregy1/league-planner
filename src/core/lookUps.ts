// What an own AI can ask the app for inside a chat, and what an answer of it is made of. spec: ASK-014, ASK-009.S8
import { ROLES, type Role } from './match'

export const LOOK_UP_RULE = {
  /** Rounds for one question, and look-ups in one round. */
  rounds: 4,
  each: 5,
  /** Games in a list. */
  games: 20,
  /** Characters of what one look-up gives. */
  length: 20_000,
}

/** `played`: as the lists of games write it. `team`: one of a team or a match. */
export type LookUp =
  | { what: 'champion'; champion: string }
  | { what: 'matchup'; champion: string; enemy: string }
  | { what: 'games'; champion?: string; enemy?: string }
  | { what: 'game'; played: string }
  | { what: 'strengths'; role: Role }
  | { what: 'profile' }
  | { what: 'pool'; team: 'our' | 'their'; role: Role }
export type LookUpKind = LookUp['what']

/** Longer names are none. */
const WORD = 60

/** Null: nobody knows what it means. */
export function readLookUp(text: string): LookUp | null {
  let sent: unknown
  try {
    sent = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof sent !== 'object' || sent === null) return null
  const given = sent as Record<string, unknown>
  const word = (key: string) => {
    const value = given[key]
    return typeof value === 'string' && value.trim() !== '' && value.length <= WORD ? value.trim() : undefined
  }
  const role = ROLES.find((each) => each === word('role')?.toUpperCase())
  const [champion, enemy, played] = [word('champion'), word('enemy'), word('played')]
  switch (given.what) {
    case 'champion':
      return champion ? { what: 'champion', champion } : null
    case 'matchup':
      return champion && enemy ? { what: 'matchup', champion, enemy } : null
    case 'games':
      return { what: 'games', ...(champion && { champion }), ...(enemy && { enemy }) }
    case 'game':
      return played ? { what: 'game', played } : null
    case 'strengths':
      return role ? { what: 'strengths', role } : null
    case 'profile':
      return { what: 'profile' }
    case 'pool': {
      const team = (['our', 'their'] as const).find((each) => each === word('team')?.toLowerCase())
      return role && team ? { what: 'pool', team, role } : null
    }
    default:
      return null
  }
}

export interface SplitAnswer {
  /** What is there to read. */
  text: string
  /** Null for one that nobody understands. */
  lookUps: (LookUp | null)[]
  /** Questions to go on with. */
  next: string[]
}

const LOOK_UP = /^[\s>*`-]*LOOK-?UP\b[\s:`*]*(\{.*\})[\s`*]*$/i
/** Without its JSON it is still no text for the player. */
const ONLY_NAME = /^[\s>*`-]*LOOK-?UP\b[\s:`*]*$/i
const NEXT = /^[\s>*`-]*NEXT[*`]*\s*:[\s*`]*(.+?)[\s*`]*$/
const FENCE = /^\s*```\w*\s*$/
const MOST_NEXT = 3

/** A word without anything in it that could be a name or a number of somebody. */
const WHAT = /^[a-z]{1,30}$/i
/** What an answer wanted to look up, by its name, also when the app does not know it. spec: ASK-016.S4 */
export function wantedIn(answer: string): string[] {
  return answer.split(/\r?\n/).flatMap((line) => {
    const sent = LOOK_UP.exec(line)?.[1]
    if (sent === undefined) return []
    const what = /"what"\s*:\s*"([^"]*)"/.exec(sent)?.[1] ?? ''
    return [WHAT.test(what) ? what : 'unreadable']
  })
}

/** An AI writes the lines as it was told, in a list, in bold or in a block of code. */
export function splitAnswer(answer: string): SplitAnswer {
  const lookUps: (LookUp | null)[] = []
  const next: string[] = []
  const lines = answer.split(/\r?\n/).filter((line) => {
    const lookUp = LOOK_UP.exec(line)
    if (lookUp) lookUps.push(readLookUp(lookUp[1]!))
    else if (ONLY_NAME.test(line)) lookUps.push(null)
    const question = NEXT.exec(line)
    if (question) next.push(question[1]!)
    return !lookUp && !ONLY_NAME.test(line) && !question
  })
  const isMarked = lookUps.length > 0 || next.length > 0
  return { text: (isMarked ? lines.filter((line) => !FENCE.test(line)).join('\n').trim() : answer), lookUps: lookUps.slice(0, LOOK_UP_RULE.each), next: [...new Set(next)].slice(0, MOST_NEXT) }
}

const KINDS: Record<LookUpKind, [example: string, meaning: (whose: string) => string]> = {
  champion: ['{"what":"champion","champion":"Ahri"}', (whose) => `all ${whose} games with a champion: results, numbers, opponents`],
  matchup: ['{"what":"matchup","champion":"Ahri","enemy":"Zed"}', (whose) => `all ${whose} games of a lane matchup`],
  games: ['{"what":"games","champion":"Ahri"}', (whose) => `${whose} last ${LOOK_UP_RULE.games} games, "champion" and "enemy" can be left out`],
  game: ['{"what":"game","played":"2026-12-30 14:05"}', (whose) => `one of ${whose} games in full, by the time in a list of games`],
  strengths: ['{"what":"strengths","role":"MIDDLE"}', (whose) => `${whose} numbers against the lane opponents in a role: ${ROLES.join(', ')}`],
  profile: ['{"what":"profile"}', (whose) => `${whose} results, rank, roles and champions`],
  pool: ['{"what":"pool","team":"their","role":"MIDDLE"}', () => `every champion of a player, "our" or "their", role ${ROLES.join(', ')}`],
}
export const LOOK_UPS_OF_PLAYER: LookUpKind[] = ['champion', 'matchup', 'games', 'game', 'strengths', 'profile']
export const LOOK_UPS_OF_TEAM: LookUpKind[] = ['pool']

/** How the AI is told about them. `whose`: "my" or "the player's". spec: ASK-014.S1 */
export const lookUpLines = (kinds: LookUpKind[], whose: string): string[] => [
  'LOOK-UPS',
  `When you need a stored number that is not here, do not guess and do not ask for it. Answer with nothing but lines of this form, ${LOOK_UP_RULE.each} at most. The app sends the data back by itself, ${LOOK_UP_RULE.rounds} times for one question at most.`,
  ...kinds.map((kind) => `LOOKUP ${KINDS[kind][0]} (${KINDS[kind][1](whose)})`),
]

/** One message with what was looked up. `isLast`: the next answer has to do without. spec: ASK-014.S3, ASK-014.S4 */
export const lookedUp = (found: { lookUp: LookUp | null; text: string | null }[], isLast: boolean): string =>
  [
    ...found.map(({ lookUp, text }) => `${lookUp ? `LOOKED UP ${JSON.stringify(lookUp)}` : 'A LOOK-UP OF ANOTHER FORM'}\n${lookUp ? (text?.slice(0, LOOK_UP_RULE.length) ?? 'Nothing is stored about it.') : 'The app does not know it. Use only the forms above.'}`),
    isLast ? 'There are no more look-ups for this question. Answer it now, and say what is missing.' : 'Now answer the question, or look up more.',
  ].join('\n\n')
