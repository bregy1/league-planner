// The prompt for any AI, and what is read of its answer. Plain data in, plain text out. spec: ASK-001 to ASK-005
import { ROLES, type Role } from './match'
import type { Feedback } from './feedback'
import type { AiProblem } from './ownAi'
import { builtIn } from './prompts'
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
export const ROLE_WORDS: Record<Role, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'Bot', UTILITY: 'Support' }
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
  /** `past`: its day is over, so it says what was played and nothing about the match to come. */
  match: { daysLeft: number; past: boolean; fearless: boolean; games: PromptGame[] } | null
  /** By role, in the order of the roles. Null: nobody, or no stored game. */
  teams: Record<AskSide, (PromptLane | null)[]>
  /** Our own results into a champion of theirs. */
  into: { role: Role; ours: string; theirs: string; games: number; wins: number }[]
  /** What the player of the app is bad at, played or not, and the role they play. Null: nothing, or they do not play. spec: POOL-012.S6 */
  unwanted: { role: Role; champions: string[] } | null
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
  /** Only as it is spelled: one word of a name of several. */
  exact?: boolean
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Words of a name that are words of the language as well. */
const FILLERS = new Set(['the', 'and', 'for', 'von', 'van', 'der', 'die', 'das', 'den', 'dem', 'des', 'und', 'mit', 'ein', 'eine', 'zum', 'zur', 'les', 'del'])

/** The single words of a name of several, from three letters on. */
export function wordsOf(name: string): string[] {
  const words = name.trim().split(/\s+/)
  if (words.length < 2) return []
  return words
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((word) => (word.match(/\p{L}/gu)?.length ?? 0) >= 3 && !FILLERS.has(word.toLowerCase()))
}

/**
 * Every known name in the text gives way, as a whole word, also with an "s" or an apostrophe behind it, which stays, and
 * with the tag of a Riot ID, which goes as well.
 * In one pass, so that nothing is replaced twice. `keep`: what is never rewritten, the champions and the labels.
 */
export function hideNames(text: string, names: KnownName[], keep: string[] = []): string {
  const plain = (value: string) => value.normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
  const tidy = (value: string) => plain(value).trim().replace(/\s+/g, ' ')
  const known = names.map((each) => ({ ...each, name: tidy(each.name) })).filter(({ name }) => name !== '')
  if (known.length === 0) return text
  const kept = new Set(keep.map((name) => tidy(name).toLowerCase()))
  // The longest first, so that "Kai'Sa" is seen before "Kai".
  const all = [...new Set([...kept, ...known.map(({ name }) => name.toLowerCase())])].filter(Boolean).sort((a, b) => b.length - a.length)
  const any = all.map((name) => escaped(name).replace(/ /g, '\\s+')).join('|')
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${any})(\\s?#[\\p{L}\\p{N}]{3,5})?(['’]s|s|['’])?(?![\\p{L}\\p{N}])`, 'giu')
  return plain(text).replace(pattern, (found: string, name: string, tag = '', tail = '') => {
    const same = name.replace(/\s+/g, ' ')
    // "Ahri#1234" is somebody, and not the champion.
    if (tag === '' && kept.has(same.toLowerCase())) return found
    const is = known.find((each) => !each.exact && each.name.toLowerCase() === same.toLowerCase()) ?? known.find((each) => each.exact && each.name === same)
    return is ? `${is.instead}${tail}` : found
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

/** In whole percent. */
export const rate = (wins: number, games: number) => Math.round((100 * wins) / games)
const list = (names: string[]) => (names.length > 0 ? names.join(', ') : 'none')

/** In a fearless match that is not over. spec: ASK-001.S3 */
const goneIn = ({ match }: Pick<PromptData, 'match'>) => (match?.fearless && !match.past ? [...new Set(match.games.flatMap(({ picks }) => [...picks.us, ...picks.them]))] : [])

/** The patch, the format and the games that were played. */
export function matchLines({ patch, match }: Pick<PromptData, 'patch' | 'match'>): string[] {
  const gone = goneIn({ match })
  const coming = match && !match.past ? match : null
  const first = [patch && `Patch ${patch}.`, `Tournament draft${coming?.fearless ? ', fearless: a champion picked in an earlier game is gone for both teams' : ''}.`]
  if (coming && coming.daysLeft >= 0) first.push(coming.daysLeft === 0 ? 'Match today.' : `Match in ${coming.daysLeft} ${coming.daysLeft === 1 ? 'day' : 'days'}.`)
  const lines = [first.filter(Boolean).join(' ')]
  if (!match) return lines
  if (coming && match.games.length === 0) return [...lines, `No game played yet.${match.fearless ? ' No champion is gone.' : ''}`]
  if (match.past && match.games.length > 0) lines.push('Earlier match against them:')
  for (const { number, result, picks, bans } of match.games) {
    lines.push(`Game ${number}: ${result ? `we ${result}` : 'no result'}. Our picks: ${list(picks.us)}. Their picks: ${list(picks.them)}.`)
    lines.push(`Our bans: ${list(bans.us)}. Their bans: ${list(bans.them)}.`)
  }
  // Else an AI takes the bans of the first game for bans of the whole match.
  if (coming && match.games.some(({ bans }) => bans.us.length + bans.them.length > 0)) {
    lines.push(`Bans counted for their game only: those champions are open again${match.fearless ? ' unless they are gone' : ''}.`)
  }
  if (gone.length > 0) lines.push(`Gone: ${gone.join(', ')}. Never suggest these.`)
  return lines
}

/** What the lines about the champions mean. */
export const LANES_MEAN = 'Per champion: games, win rate, games in the last 14 days | labels. Most played only.'

/** spec: ASK-001.S1, ASK-001.S7 — `clear`: takes known names out of own labels. */
export function teamLines(side: AskSide, { match, teams, unwanted }: Pick<PromptData, 'match' | 'teams' | 'unwanted'>, clear: (text: string) => string): string[] {
  return ROLES.flatMap((role, i) => laneLines(side, role, teams[side][i] ?? null, { match, unwanted }, clear))
}

/** One player of a team. */
export function laneLines(side: AskSide, role: Role, lane: PromptLane | null, { match, unwanted }: Pick<PromptData, 'match' | 'unwanted'>, clear: (text: string) => string): string[] {
  const gone = goneIn({ match })
  if (!lane) return [`${ROLE_WORDS[role]}: nothing known`]
  const isUnwanted = (name: string) => side === 'us' && unwanted?.role === role && unwanted.champions.includes(name)
  const rows = lane.champions.map(({ name, games, wins, recent, labels }) => {
    const said = labels.length > 0 ? ` | ${labels.map(clear).join(', ')}` : ''
    return `  ${name}: ${games} g, ${rate(wins, games)}%, ${recent} recent${said}${isUnwanted(name) ? ' | NOT WANTED' : ''}${gone.includes(name) ? ' | GONE' : ''}`
  })
  return [`${ROLE_WORDS[role]} (${lane.games} games stored)`, ...rows]
}

/** spec: ASK-001.S2 */
export const intoLines = (into: PromptData['into']): string[] =>
  into.length > 0
    ? ['OUR RESULTS INTO THEIR CHAMPIONS (5 games or more)', ...into.map(({ role, ours, theirs, games, wins }) => `our ${ROLE_WORDS[role]} ${ours} into ${theirs}: ${games} g, ${rate(wins, games)}%`)]
    : []

/** spec: POOL-012.S6 */
export const unwantedRule = ({ role, champions }: NonNullable<PromptData['unwanted']>) =>
  `- Never suggest these for ${roleWords('us', role)}, neither to pick nor to practise: ${champions.join(', ')}. The player does not want them.`

/**
 * spec: ASK-001.S1 to S5, S7, ASK-002 — `data` holds no name of anybody and no number that is not from stored games.
 * What the player typed is cleared of `names`, also in own labels, and `keep` stays. `prompt`: how to answer, and nothing else;
 * the rules, the language and the form stand here whatever it says. spec: ASK-017.S3
 */
export function buildPrompt(data: PromptData, { asked, question, german }: Wish, names: KnownName[], keep: string[] = [], prompt = builtIn('faceoff').text): string {
  const clear = (text: string) => hideNames(text, names, keep)
  const own = clear(question.trim().replace(/\s+/g, ' '))
  const picked = ASK_QUESTIONS.filter((each) => asked[each])
  const form = ['"format":1', '"summary":"<2 sentences at most>"', ...picked.map((each) => QUESTION_TEXTS[each].form), ...(own ? ['"own":"<answer to our question>"'] : [])]
  return [
    'You help a League of Legends team (Diamond+) prepare a tournament match. Use the data below and your champion knowledge.',
    '',
    'MATCH',
    ...matchLines(data),
    '',
    'DATA (Riot match results stored on our PC; small samples are weak)',
    LANES_MEAN,
    'US',
    ...teamLines('us', data, clear),
    'THEM',
    ...teamLines('them', data, clear),
    ...intoLines(data.into),
    '',
    'TASK',
    ...picked.map((each) => `- ${QUESTION_TEXTS[each].task}`),
    ...(own ? [`- Our own question: ${own}`] : []),
    '',
    'HOW TO ANSWER',
    clear(prompt),
    '',
    'RULES',
    ...(data.unwanted ? [unwantedRule(data.unwanted)] : []),
    '- Do not make up numbers. A number that is not in this text must not appear.',
    '- Champions by their official English name.',
    '- Players only as roles, written exactly "our Top", "our Jungle", "our Mid", "our Bot", "our Support", "their Top" and so on.',
    german ? '- Write the texts in German. Game terms, champion names, roles ("our Mid") and JSON keys stay English.' : '- Answer in English.',
    '',
    'ANSWER',
    'Exactly one JSON object in one code block, with these keys and no others. Replace every <...>:',
    '```json',
    `{${form.join(',\n ')}}`,
    '```',
  ].join('\n')
}

/** More places than this are not tried. */
const MOST_TRIED = 300

/** Where the part that begins with the { at `start` ends, or -1. */
function endOf(text: string, start: number): number {
  let depth = 0
  let quoted = false
  let skip = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (skip) skip = false
    else if (quoted) {
      if (c === "\\") skip = true
      else if (c === '"') quoted = false
    } else if (c === '"') quoted = true
    else if (c === "{") depth++
    else if (c === "}" && --depth === 0) return i + 1
  }
  return -1
}

/**
 * The parts between { and } of a text that can be an object: `value` is missing where one cannot be read. `unended`:
 * the rest of the text behind a brace that never ends. What cannot be read is looked into from the next brace on, so a
 * single brace in the words around an answer does not hide it. spec: ASK-003.S1
 */
export function objectsIn(text: string): { found: { text: string; value?: unknown }[]; unended: string[] } {
  const found: { text: string; value?: unknown }[] = []
  const unended: string[] = []
  // A brace that a key follows, quoted or not.
  const begins = /\{(?=\s*(?:["'\u201c\u201d]|\w+\s*:|\}))/g
  for (let tried = 0; tried < MOST_TRIED; tried++) {
    const at = begins.exec(text)?.index
    if (at === undefined) break
    const end = endOf(text, at)
    if (end < 0) {
      unended.push(text.slice(at))
      continue
    }
    const part = text.slice(at, end)
    try {
      found.push({ text: part, value: JSON.parse(part) as unknown })
      begins.lastIndex = end
    } catch {
      found.push({ text: part })
    }
  }
  return { found, unended }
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
  | { kind: 'cutOff' | 'badJson' | 'prompt' | 'none' | 'format' | 'summary' | 'own' | 'noTeams' }
  | { kind: 'missing'; list: AskQuestion }
  | { kind: 'entry'; list: AskQuestion; entry: number }

/** Games and wins by champion, over all stored games of one player. */
export type PlayedRecord = Record<number, { games: number; wins: number }>

/** Somebody of one of the teams, also a substitute. */
export interface PlayedBy {
  id: string
  name: string
  role: Role | null
  /** One of the five who play. */
  playing: boolean
  /** Their stored games. */
  games: number
  record: PlayedRecord
}

export interface StoredAnalysis {
  id: string
  createdAt: number
  /** Stored games of the five of each team in their roles, when it was read. spec: ASK-004.S1 */
  games: Record<AskSide, number>
  /** Games that were loaded since. spec: ASK-004.S5 */
  fresh: number
  /** The own AI that wrote it. Null: the answer was pasted. spec: ASK-008.S3 */
  model: string | null
  asked: Asked
  question: string
  answer: AskAnswer
  /** spec: ASK-016 */
  feedback: Feedback | null
}

/** How it stands with the own AI about these two teams. Nothing of it is stored but the analysis at the end. spec: ASK-008 */
export type Asking =
  | { kind: 'writing'; model: string; since: number }
  /** `said`: words of the maker about a refusal that the app does not know. */
  | { kind: 'failed'; model: string; problem: AiProblem; said?: string }
  /** It came, but in another form. */
  | { kind: 'notRead'; text: string; problems: AskProblem[] }

/** What the part "AI analysis" shows about one pair of teams. */
export interface AskPage {
  asked: Asked
  question: string
  /** Stored games of the five of each team in their roles: what a prompt is made of now. spec: ASK-006 */
  games: Record<AskSide, number>
  /** Every champion of the patch, to tell whether the game has one with a name. */
  champions: Champion[]
  players: Record<AskSide, PlayedBy[]>
  /** The newest first. */
  analyses: StoredAnalysis[]
  /** The model of the own AI. Null: none is connected. spec: ASK-008.S1 */
  model: string | null
  asking: Asking | null
}

export type ReadResult = { ok: true; id: string } | { ok: false; problems: AskProblem[] }
