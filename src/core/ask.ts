// The prompt for any AI, and what is read of its answer. Plain data in, plain text out. spec: ASK-001 to ASK-005
import { ROLES, type Role } from './match'
import type { Champion } from './types'

export const ASK_QUESTIONS = ['bans', 'firstPicks', 'winConditions', 'practise'] as const
export type AskQuestion = (typeof ASK_QUESTIONS)[number]
export type Asked = Record<AskQuestion, boolean>
export const ALL_ASKED: Asked = { bans: true, firstPicks: true, winConditions: true, practise: true }

/** spec: ASK-003.S4, ASK-003.S6 — the longest text of each field; what is longer is cut off. */
export const ASK_LIMITS = {
  ...{ pasted: 100_000, question: 300, champion: 40, why: 400, title: 100, how: 600, summary: 600, own: 1_000 },
  /** Entries of one list, and champions of one win condition. */
  ...{ entries: 5, champions: 5, analyses: 5 },
}

export type AskSide = 'us' | 'them'
const ROLE_WORDS: Record<Role, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'Bot', UTILITY: 'Support' }
const SIDE_WORDS: Record<AskSide, string> = { us: 'our', them: 'their' }
/** How the AI is told to call a player: never by name. */
export const roleWords = (side: AskSide, role: Role) => `${SIDE_WORDS[side]} ${ROLE_WORDS[role]}`

export interface PromptChampion {
  name: string
  games: number
  wins: number
  /** Games of the last 14 days. */
  recent: number
  labels: string[]
}
export interface PromptLane {
  /** Stored games of the player in the role. */
  games: number
  /** The most played first. */
  champions: PromptChampion[]
}
/** A game of the match that was played. */
export interface PromptGame {
  number: number
  result: 'won' | 'lost' | null
  picks: Record<AskSide, string[]>
  bans: Record<AskSide, string[]>
}
export interface PromptData {
  patch: string | null
  match: { daysLeft: number; fearless: boolean; games: PromptGame[] } | null
  /** By role, in the order of the roles. Null: nobody, or no stored game. */
  teams: Record<AskSide, (PromptLane | null)[]>
  /** Our own results into a champion of theirs. */
  into: { role: Role; ours: string; theirs: string; games: number; wins: number }[]
}
export interface Wish {
  asked: Asked
  /** The own question, '' when there is none. */
  question: string
  german: boolean
}

/** A name that must not leave the PC, and what stands there instead. spec: ASK-001.S8 */
export interface KnownName {
  name: string
  instead: string
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Every known name in the text, as a whole word and whatever its case, gives way. In one pass, so that nothing is replaced twice. */
export function hideNames(text: string, names: KnownName[]): string {
  const plain = (value: string) => value.normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
  const known = names
    .map(({ name, instead }) => ({ name: plain(name).trim().replace(/\s+/g, ' '), instead }))
    .filter(({ name }) => name !== '')
    .sort((a, b) => b.name.length - a.name.length)
  if (known.length === 0) return text
  const any = known.map(({ name }) => escaped(name).replace(/ /g, '\\s+')).join('|')
  return plain(text).replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${any})(?![\\p{L}\\p{N}])`, 'giu'), (found) => {
    const same = found.replace(/\s+/g, ' ').toLowerCase()
    return known.find(({ name }) => name.toLowerCase() === same)?.instead ?? 'someone'
  })
}

const QUESTION_TEXTS: Record<AskQuestion, { task: string; form: string }> = {
  bans: { task: 'Bans: what we ban against them.', form: '"bans":[{"champion":"<champion>","against":"their Top","why":"<reason>"}]' },
  firstPicks: { task: 'First picks: what we can take early.', form: '"firstPicks":[{"champion":"<champion>","for":"our Mid","why":"<reason>"}]' },
  winConditions: { task: 'Win conditions: how we win this match.', form: '"winConditions":[{"title":"<short>","how":"<plan>","champions":["<champion>","<champion>"]}]' },
  practise: { task: 'Practise: what who of us should practise until the match.', form: '"practise":[{"champion":"<champion>","for":"our Bot","why":"<reason>"}]' },
}

/** spec: ASK-002.S3 */
export const canAsk = ({ asked, question }: Pick<Wish, 'asked' | 'question'>) => ASK_QUESTIONS.some((each) => asked[each]) || question.trim() !== ''

const rate = (wins: number, games: number) => Math.round((100 * wins) / games)
const list = (names: string[]) => (names.length > 0 ? names.join(', ') : 'none')

/** The patch, the format and the games that were played. */
function matchLines({ patch, match }: PromptData, gone: string[]): string[] {
  const first = [patch && `Patch ${patch}.`, `Tournament draft${match?.fearless ? ', fearless: a champion picked in an earlier game is gone for both teams' : ''}.`]
  if (match && match.daysLeft >= 0) first.push(match.daysLeft === 0 ? 'Match today.' : `Match in ${match.daysLeft} ${match.daysLeft === 1 ? 'day' : 'days'}.`)
  const lines = [first.filter(Boolean).join(' ')]
  if (!match) return lines
  if (match.games.length === 0) return [...lines, `No game played yet.${match.fearless ? ' No champion is gone.' : ''}`]
  for (const { number, result, picks, bans } of match.games) {
    lines.push(`Game ${number}: ${result ? `we ${result}` : 'no result'}. Our picks: ${list(picks.us)}. Their picks: ${list(picks.them)}.`)
    lines.push(`Our bans: ${list(bans.us)}. Their bans: ${list(bans.them)}.`)
  }
  if (gone.length > 0) lines.push(`Gone: ${gone.join(', ')}. Never suggest these.`)
  return lines
}

/**
 * spec: ASK-001.S1 to S5, S7, ASK-002 — `data` holds no name of anybody and no number that is not from stored games.
 * What the player typed is cleared of `names`, also in own labels.
 */
export function buildPrompt(data: PromptData, { asked, question, german }: Wish, names: KnownName[]): string {
  const gone = data.match?.fearless ? [...new Set(data.match.games.flatMap(({ picks }) => [...picks.us, ...picks.them]))] : []
  const team = (side: AskSide) =>
    ROLES.map((role, i) => {
      const lane = data.teams[side][i]
      if (!lane) return `${ROLE_WORDS[role]}: nothing known`
      const rows = lane.champions.map(({ name, games, wins, recent, labels }) => {
        const said = labels.length > 0 ? ` | ${labels.map((label) => hideNames(label, names)).join(', ')}` : ''
        return `  ${name}: ${games} g, ${rate(wins, games)}%, ${recent} recent${said}${gone.includes(name) ? ' | GONE' : ''}`
      })
      return [`${ROLE_WORDS[role]} (${lane.games} games stored)`, ...rows].join('\n')
    }).join('\n')
  const own = hideNames(question.trim().replace(/\s+/g, ' '), names)
  const picked = ASK_QUESTIONS.filter((each) => asked[each])
  const form = ['"format":1', '"summary":"<2 sentences at most>"', ...picked.map((each) => QUESTION_TEXTS[each].form), ...(own ? ['"own":"<answer to our question>"'] : [])]
  return [
    'You help a League of Legends team (Diamond+) prepare a tournament match. Use the data below and your champion knowledge.',
    '',
    'MATCH',
    ...matchLines(data, gone),
    '',
    'DATA (Riot match results stored on our PC; small samples are weak)',
    'Per champion: games, win rate, games in the last 14 days | labels. Most played only.',
    'US',
    team('us'),
    'THEM',
    team('them'),
    ...(data.into.length > 0
      ? ['OUR RESULTS INTO THEIR CHAMPIONS (5 games or more)', ...data.into.map(({ role, ours, theirs, games, wins }) => `our ${ROLE_WORDS[role]} ${ours} into ${theirs}: ${games} g, ${rate(wins, games)}%`)]
      : []),
    '',
    'TASK',
    ...picked.map((each) => `- ${QUESTION_TEXTS[each].task}`),
    ...(own ? [`- Our own question: ${own}`] : []),
    '',
    'RULES',
    '- Each list has 2 or 3 options, each with its reason, best first. Options, never one order: we decide.',
    '- Do not make up numbers. A number that is not in this text must not appear.',
    '- Champions by their official English name.',
    '- Players only as roles, written exactly "our Top", "our Jungle", "our Mid", "our Bot", "our Support", "their Top" and so on.',
    '- Short, high-elo terms, no basics. Each "why" and "how" at most 25 words.',
    german ? '- Write the texts in German. Game terms, champion names, roles ("our Mid") and JSON keys stay English.' : '- Answer in English.',
    '',
    'ANSWER',
    'Exactly one JSON object in one code block, with these keys and no others. Replace every <...>:',
    '```json',
    `{${form.join(',\n ')}}`,
    '```',
  ].join('\n')
}

/** The outermost parts between { and } of a text, and whether one of them never ends. */
export function objectsIn(text: string): { found: string[]; open: boolean } {
  const found: string[] = []
  let depth = 0
  let start = 0
  let quoted = false
  let skip = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (skip) skip = false
      else if (c === '\\') skip = true
      else if (c === '"') quoted = false
    } else if (c === '"' && depth > 0) quoted = true
    else if (c === '{') {
      if (depth++ === 0) start = i
    } else if (c === '}' && depth > 0 && --depth === 0) found.push(text.slice(start, i + 1))
  }
  return { found, open: depth > 0 }
}

/** "their Top" and the like, whatever its case. */
export function roleOf(text: string): { side: AskSide; role: Role } | null {
  const match = /^(our|their) (top|jungle|mid|bot|support)$/i.exec(text.trim())
  if (!match) return null
  const role = ROLES.find((each) => ROLE_WORDS[each].toLowerCase() === match[2]!.toLowerCase())!
  return { side: match[1]!.toLowerCase() === 'our' ? 'us' : 'them', role }
}

/** A text of the AI in its pieces: the words, and the players it names by their role. spec: ASK-004.S4 */
export function withRoles(text: string): (string | { side: AskSide; role: Role; text: string })[] {
  return text
    .split(/(\b(?:our|their) (?:top|jungle|mid|bot|support)\b)/gi)
    .filter((piece) => piece !== '')
    .map((piece) => {
      const who = roleOf(piece)
      return who ? { ...who, text: piece } : piece
    })
}

const plainName = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The champion with this name, also without punctuation and case. Null: the game has none. spec: ASK-003.S3 */
export function championNamed(champions: Champion[], name: string): Champion | null {
  const wanted = plainName(name)
  return champions.find((each) => plainName(each.name) === wanted) ?? null
}

export interface AskPick {
  champion: string
  side: AskSide
  role: Role
  why: string
}
export interface WinCondition {
  title: string
  how: string
  champions: string[]
}
/** What is kept of an answer: these fields and nothing else. */
export interface AskAnswer {
  summary: string
  bans?: AskPick[]
  firstPicks?: AskPick[]
  winConditions?: WinCondition[]
  practise?: AskPick[]
  /** The answer to the own question. */
  own?: string
}

/** Why a pasted text is not read. */
export type AskProblem =
  | { kind: 'tooLong'; length: number }
  | { kind: 'cutOff' | 'badJson' | 'none' | 'format' | 'summary' | 'own' | 'noTeams' }
  | { kind: 'missing'; list: AskQuestion }
  | { kind: 'entry'; list: AskQuestion; entry: number }

/** Games and wins by champion, over all stored games of one player. */
export type PlayedRecord = Record<number, { games: number; wins: number }>

export interface StoredAnalysis {
  id: string
  createdAt: number
  /** Stored games of the five of each team in their roles, when it was read. spec: ASK-004.S1 */
  games: Record<AskSide, number>
  /** Games that were loaded since. spec: ASK-004.S5 */
  fresh: number
  asked: Asked
  question: string
  answer: AskAnswer
}

/** What the part "AI analysis" shows about one pair of teams. */
export interface AskPage {
  asked: Asked
  question: string
  /** Every champion of the patch, to tell whether the game has one with a name. */
  champions: Champion[]
  /** The five who play, by role. A role without a player has no entry. */
  records: Record<AskSide, Partial<Record<Role, PlayedRecord>>>
  /** The newest first. */
  analyses: StoredAnalysis[]
}

export type ReadResult = { ok: true; id: string } | { ok: false; problems: AskProblem[] }
