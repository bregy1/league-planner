// What the app knows about a game, a player, a team or a match, as one text that stands before the first question to an
// AI. Plain data in, plain text out: no name of anybody, and only numbers from stored games of Riot. spec: ASK-010
import { intoLines, LANES_MEAN, matchLines, rate, ROLE_WORDS, teamLines, unwantedRule, type AskSide, type PromptData } from './ask'
import { gameFacts, type MoreOfGame } from './gameFacts'
import { opponentOf, valueOf, type GameDetail, type GameForm, type GamePlayer, type GameValue } from './game'
import { LOOK_UPS_OF_PLAYER, LOOK_UPS_OF_TEAM, lookUpLines } from './lookUps'
import type { Mode, QueueName, Role } from './match'
import { highest, leadOver, minuteOf, readings, type Minutes, type Moment } from './minutes'
import { STRENGTHS, type StrengthMeasure, type StrengthRow } from './strengths'
import type { ChampionPage, Group, Measure, Period, Rank, RecentGame } from './types'

/** Whose numbers they are: of the one who asks, or of another player. */
export type Whose = 'me' | 'player'

export interface GameData {
  kind: 'game'
  whose: Whose
  game: GameDetail
  /** Null: nobody knows how it went. */
  minutes: Minutes | null
  /** Null: nothing of it is stored. */
  more: MoreOfGame | null
}
export interface ProfileData {
  kind: 'profile'
  whose: Whose
  period: Period
  queue: QueueName | null
  /** In solo queue, from Riot. */
  rank: Rank | null
  games: number
  wins: number
  roles: Group[]
  /** The most played first. */
  champions: Group[]
  /** Null: no game with a lane opponent. */
  strengths: { role: Role; games: number; measures: StrengthRow[] } | null
  /** The newest first. */
  recent: RecentGame[]
}
export interface TeamData {
  kind: 'team'
  side: AskSide
  data: Pick<PromptData, 'match' | 'teams' | 'unwanted'>
}
export interface MatchData {
  kind: 'match'
  data: PromptData
}
export type ChatData = GameData | ProfileData | TeamData | MatchData

const QUEUE_WORDS: Record<QueueName | Mode, string> = {
  ...{ solo: 'Solo queue', flex: 'Flex queue', fives: 'Ranked 5s', tournament: 'Tournament game' },
  ...{ normal: 'Normal game', aram: 'ARAM', arena: 'Arena', urf: 'URF', other: 'Game of another mode' },
}
const PERIOD_WORDS = { days30: 'last 30 days', days60: 'last 60 days', season: 'this season', all: 'all stored games' }
const MEASURE_WORDS: Record<StrengthMeasure, string> = {
  ...{ laneWon: 'games with the lane clearly won', earlyTakedowns: 'kills and assists in the early game', cs10: 'CS at 10 minutes', soloKills: 'solo kills', csLater: 'CS per minute after 10 minutes' },
  objectives: 'kill or assist at the drakes, grubs, heralds and Barons of the own team',
  ...{ vision: 'vision score per minute', wardsPlaced: 'wards placed', controlWards: 'control wards bought', wardsCleared: 'wards cleared', deaths: 'deaths', killShare: 'kill participation' },
}
/** So many champions of a profile are named. */
const CHAMPIONS = 12

const signed = (value: number, digits = 0) => `${value > 0 ? '+' : ''}${value.toFixed(digits)}`
const known = (value: number | null, digits = 0) => (value === null ? '?' : value.toFixed(digits))
/** In digits, so that it is read the same way everywhere. */
const dayOfGame = (at: number) => {
  const day = new Date(at)
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}
/** Also how a look-up names a game. */
export const timeOfGame = (at: number) => {
  const time = new Date(at)
  return `${dayOfGame(at)} ${[time.getHours(), time.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':')}`
}
const roleOfPlayer = (role: Role | null) => (role ? ROLE_WORDS[role] : 'no role')
const mineOr = (whose: Whose, mine: string, other: string) => (whose === 'me' ? mine : other)
/** Both teams of a game. Another player's team is not ours. */
export const TEAMS_OF: Record<Whose, [own: string, other: string]> = { me: ['our team', 'their team'], player: ["the player's team", 'the enemy team'] }
/** The same before the name of a champion. */
const SIDE_OF: Record<Whose, [own: string, other: string]> = { me: ['our', 'their'], player: ['allied', 'enemy'] }
/** Somebody else in a game, as the answer calls them. */
export const inGame = (whose: Whose, isOwn: boolean, role: Role | null) => {
  const team = TEAMS_OF[whose][isOwn ? 0 : 1]
  if (role === null) return `a player of ${team}`
  return whose === 'me' ? `${isOwn ? 'our' : 'their'} ${ROLE_WORDS[role]}` : `the ${isOwn ? 'allied' : 'enemy'} ${ROLE_WORDS[role]}`
}

/** What is usual is said in these. spec: ASK-010.S1 */
const USUALLY: [GameValue, GameForm, string, number][] = [
  ['gold', 'minute', 'gold per minute', 0],
  ['cs', 'minute', 'CS per minute', 1],
  ['damage', 'minute', 'damage to champions per minute', 0],
  ['kp', 'total', 'kill participation in %', 0],
  ['deaths', 'total', 'deaths', 1],
  ['soloKills', 'total', 'solo kills', 1],
  ['taken', 'minute', 'damage taken per minute', 0],
  ['vision', 'minute', 'vision score per minute', 2],
  ['controlWards', 'total', 'control wards bought', 1],
]

/** "5: +300, 10: -120, end (27): -8300" */
function leadLine(title: string, moments: Moment[], own: string, other: string): string[] {
  const shown = readings(moments)
  const end = shown.at(-1)
  if (!end) return []
  const at = (moment: Moment) => (moment === end ? `at the end (${minuteOf(moment)})` : `at minute ${minuteOf(moment)}`)
  const top = highest(moments)
  const tops = [top.mine && `${own}: ${Math.abs(top.mine.lead)} ${at(top.mine)}`, top.theirs && `largest lead of ${other}: ${Math.abs(top.theirs.lead)} ${at(top.theirs)}`]
  return [title, `${shown.map((moment) => `${moment === end ? `end (${minuteOf(moment)})` : minuteOf(moment)}: ${signed(moment.lead)}`).join(', ')}`, ...tops.filter((line) => line !== null).map((line) => `${line[0]!.toUpperCase()}${line.slice(1)}.`)]
}

export function gameLines({ whose, game, minutes, more }: GameData): string[] {
  const me = game.players.find(({ number }) => number === game.me)
  if (!me) return ['GAME', 'Nothing is known about the players of this game.']
  const enemy = opponentOf(game, me)
  const who = mineOr(whose, 'me', 'the player')
  const score = ({ numbers }: GamePlayer) => [numbers.kills, numbers.deaths, numbers.assists].map((each) => known(each)).join('/')
  const ended = game.outcome === 'finished' ? (game.won === me.side ? 'won' : 'lost') : game.outcome === 'remake' ? 'a remake, so it does not count' : 'aborted, so it does not count'
  const row = (player: GamePlayer) => {
    const { gold, cs, damage, taken, vision } = player.numbers
    const called = player === me ? ` (${who})` : player === enemy ? ' (lane opponent)' : ''
    return `${roleOfPlayer(player.role)}${called}: ${player.champion.name}, ${score(player)}, ${[gold, cs, damage, taken, vision].map((each) => known(each)).join(', ')}`
  }
  const team = (own: boolean) => game.players.filter(({ side }) => (side === me.side) === own).map(row)
  const usual = USUALLY.flatMap(([value, form, name, digits]) => {
    const normal = game.usual?.[value][form]
    const now = valueOf(game, me, value, form)
    return normal?.value == null || now === null ? [] : [`${name}: ${now.toFixed(digits)} in this game, usually ${normal.value.toFixed(digits)} (${normal.games} games)`]
  })
  const course = minutes?.state === 'stored' ? minutes.course : null
  const [own, other] = TEAMS_OF[whose]
  const facts = gameFacts(game, me, minutes, more, SIDE_OF[whose])
  const leads = course
    ? [
        ...leadLine(`GOLD LEAD OF ${own.toUpperCase()} BY MINUTE`, leadOver(game, me, course, 'gold', 'teams'), `largest lead of ${own}`, other),
        ...leadLine(mineOr(whose, 'MY GOLD LEAD OVER MY LANE OPPONENT BY MINUTE', "THE PLAYER'S GOLD LEAD OVER THE LANE OPPONENT BY MINUTE"), leadOver(game, me, course, 'gold', 'lane'), mineOr(whose, 'my largest lead', 'largest lead of the player'), 'the lane opponent'),
      ]
    : []
  return [
    'GAME',
    `${QUEUE_WORDS[game.queue]}, played ${timeOfGame(game.startedAt)}, ${Math.round(game.seconds / 60)} minutes, ${ended}.`,
    `${me.role ? mineOr(whose, `I am our ${ROLE_WORDS[me.role]}, `, `The player is the ${ROLE_WORDS[me.role]} of their team, `) : mineOr(whose, 'I play ', 'The player plays ')}${me.champion.name}, ${score(me)}${enemy ? `, against ${enemy.champion.name}, ${score(enemy)}` : ''}.`,
    '',
    'ALL PLAYERS (role: champion, kills/deaths/assists, gold, CS, damage to champions, damage taken, vision score; ? is not known)',
    own.toUpperCase(),
    ...team(true),
    other.toUpperCase(),
    ...team(false),
    '',
    ...(leads.length > 0 ? leads : ['How the gold moved over the minutes is not known.']),
    '',
    ...(usual.length > 0
      ? [mineOr(whose, `WHAT IS USUAL FOR ME (average of my other games with ${me.champion.name} in this role)`, `WHAT IS USUAL FOR THE PLAYER (average of the other games with ${me.champion.name} in this role)`), ...usual]
      : [mineOr(whose, 'What is usual for me with this champion is not known.', 'What is usual for the player with this champion is not known.')]),
    ...(facts.length > 0 ? ['', `MORE ABOUT THE GAME (JSON; every lead from the view of ${own}${facts.some(([name]) => name === 'kills') ? '; kills: time, who killed + who helped > who died, where' : ''})`, `{${facts.map(([name, value]) => `${JSON.stringify(name)}: ${JSON.stringify(value)}`).join(',\n ')}}`] : []),
  ]
}

const rankText = ({ tier, division, points }: Rank) => {
  const name = `${tier[0]}${tier.slice(1).toLowerCase()}`
  return `${name}${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(tier) ? '' : ` ${division}`}, ${points} LP`
}

export function profileLines({ whose, period, queue, rank, games, wins, roles, champions, strengths, recent }: ProfileData): string[] {
  const when = Array.isArray(period) ? `season ${period.join(', ')}` : PERIOD_WORDS[period]
  const count = (group: Group) => `${group.games} ${group.games === 1 ? 'game' : 'games'}, ${Math.round(group.winRate)}%`
  const score = ({ kills, deaths, assists }: Group['score']) => [kills, deaths, assists].map((each) => each.toFixed(1)).join('/')
  return [
    'PLAYER',
    `${when[0]!.toUpperCase()}${when.slice(1)}, ${queue === null ? 'all counted queues together' : QUEUE_WORDS[queue].toLowerCase()}: ${games} games, ${rate(wins, games)}% won.`,
    ...(rank ? [`Rank in solo queue: ${rankText(rank)}.`] : []),
    `Roles: ${roles.map((group) => `${roleOfPlayer((group.key || null) as Role | null)} ${count(group)}`).join('; ')}.`,
    '',
    `CHAMPIONS (most played${champions.length > CHAMPIONS ? `, ${CHAMPIONS} of ${champions.length}` : ''}: games, win rate, kills/deaths/assists on average, gold lead over the lane opponent at 15 minutes on average)`,
    ...champions.slice(0, CHAMPIONS).map((group) => `${group.champion!.name}: ${count(group)}, ${score(group.score)}, ${group.gold === null ? '?' : signed(group.gold)}`),
    '',
    ...strengthLines(whose, strengths),
    '',
    `LAST ${recent.length} GAMES (newest first: ${LISTED_GAME})`,
    ...recent.map(listedGame),
  ]
}

/** What stands in the line of a game. */
export const LISTED_GAME = 'played, result, champion and role, lane opponent, kills/deaths/assists, CS per minute, gold lead over the lane opponent at 15 minutes'
export const listedGame = ({ startedAt, win, champion, role, opponent, kills, deaths, assists, cs, gold }: RecentGame): string =>
  [timeOfGame(startedAt), win ? 'won' : 'lost', `${champion.name} ${roleOfPlayer(role)}`, opponent ? `into ${opponent.name}` : 'no lane opponent', `${kills}/${deaths}/${assists}`, known(cs, 1), gold === null ? '?' : signed(gold)].join(', ')

const CHAMPION_WORDS: Record<Measure, string> = { winRate: 'win rate in %', kda: 'KDA', cs: 'CS per minute', gold: 'gold lead over the lane opponent at 15 minutes', vision: 'vision score per minute' }
const LANE_STATES = { ahead: 'ahead at 15 minutes', even: 'even', behind: 'behind' } as const
const LENGTH_WORDS = { under25: 'under 25 minutes', from25: '25 to 30', from30: '30 to 35', from35: '35 and longer' } as const
/** So many lane opponents of a champion are named. */
const OPPONENTS = 30

/** Everything stored about one champion of a player. spec: ASK-014.S1 */
export function championLines(champion: string, { wins, losses, numbers, matchups, lane, length, recent }: Extract<ChampionPage, { kind: 'numbers' }>): string[] {
  const won = ({ key, games, wins }: { key: string; games: number; wins: number }) => `${key} ${games} games, ${games > 0 ? `${rate(wins, games)}%` : '?'}`
  return [
    `${champion}: ${wins + losses} games, ${rate(wins, wins + losses)}% won.`,
    `Averages (in brackets over all champions): ${numbers.map(({ measure, value, average, digits }) => `${CHAMPION_WORDS[measure]} ${known(value, digits)} (${known(average, digits)})`).join('; ')}.`,
    `Result by lane: ${lane.rows.map((row) => won({ ...row, key: LANE_STATES[row.key] })).join('; ')}.`,
    `Result by length: ${length.map((row) => won({ ...row, key: LENGTH_WORDS[row.key] })).join('; ')}.`,
    'LANE OPPONENTS (games, win rate, average gold lead at 15 minutes)',
    ...[...matchups]
      .sort((a, b) => b.games - a.games)
      .slice(0, OPPONENTS)
      .map(({ champions, games, winRate, gold }) => `${champions.map(({ name }) => name).join(' + ')}: ${games} games, ${Math.round(winRate)}%, ${gold === null ? '?' : signed(Math.round(gold))}`),
    `LAST ${recent.length} GAMES (newest first: ${LISTED_GAME})`,
    ...recent.map(listedGame),
  ]
}

/** Before the list of these games. */
export function matchupLines(games: RecentGame[]): string[] {
  const leads = games.flatMap(({ gold }) => (gold === null ? [] : [gold]))
  const wins = games.filter(({ win }) => win).length
  const lead = leads.length > 0 ? signed(Math.round(leads.reduce((sum, gold) => sum + gold, 0) / leads.length)) : '?'
  return [`${games.length} games, ${rate(wins, games.length)}% won, average gold lead at 15 minutes ${lead}.`, `Newest first: ${LISTED_GAME}`]
}

/** What goes better and worse than at the lane opponents. */
export function strengthLines(whose: Whose, strengths: ProfileData['strengths']): string[] {
  if (!strengths) return ['Nothing is known about the lane opponents.']
  const measured = (verdict: StrengthRow['verdict']) =>
    strengths.measures.flatMap((row) => {
      if (row.verdict !== verdict || row.mine === null || row.theirs === null) return []
      const { digits, percent } = STRENGTHS[row.measure]
      const unit = percent ? '%' : ''
      return [`${MEASURE_WORDS[row.measure]} ${row.mine.toFixed(digits)}${unit} to ${row.theirs.toFixed(digits)}${unit}${row.against === 'usual' ? ' usual in this role' : ''}`]
    })
  const judged = [
    ['Better', measured('strength')],
    ['Worse', measured('weakness')],
    ['About even', measured('even')],
  ] as const
  return [
    `AGAINST THE LANE OPPONENTS AS ${ROLE_WORDS[strengths.role].toUpperCase()} (${strengths.games} games, averages for one game: ${mineOr(whose, 'mine', "the player's")} to theirs; better and worse only when it is clearly more than luck)`,
    ...judged.flatMap(([title, rows]) => (rows.length > 0 ? [`${title}: ${rows.join('; ')}.`] : [])),
    ...(judged.every(([, rows]) => rows.length === 0) ? ['Too few games to say anything.'] : []),
  ]
}

const WHOM: Record<ChatData['kind'], string> = {
  game: 'You help a League of Legends player (Diamond+) to understand one game.',
  profile: 'You help with the play of a League of Legends player (Diamond+).',
  team: 'You help a League of Legends team (Diamond+) that plays tournaments.',
  match: 'You help a League of Legends team (Diamond+) prepare a tournament match.',
}
const LOOK_BACK = 'You help a League of Legends team (Diamond+) look back at a tournament match.'
const OF_SIDE: Record<AskSide, string> = { us: 'OUR TEAM', them: 'THEIR TEAM (an enemy of our team)' }

/** How players are called in the answer. spec: ASK-010.S5 */
function callRule(about: ChatData): string {
  if (!('whose' in about) || about.whose === 'me') return '- Players only as roles, such as "our Jungle" and "their Mid".'
  if (about.kind === 'profile') return '- Call them "the player".'
  return `- Players only as "the player" or as roles, such as "${inGame('player', true, 'JUNGLE')}" and "${inGame('player', false, 'MIDDLE')}".`
}

function linesOf(about: ChatData, clear: (text: string) => string): string[] {
  if (about.kind === 'game') return gameLines(about)
  if (about.kind === 'profile') return profileLines(about)
  const { data } = about
  if (about.kind === 'team') return [`${OF_SIDE[about.side]}. ${LANES_MEAN}`, ...teamLines(about.side, data, clear)]
  return ['MATCH', ...matchLines(about.data), '', LANES_MEAN, OF_SIDE.us, ...teamLines('us', data, clear), 'THEIR TEAM', ...teamLines('them', data, clear), ...intoLines(about.data.into)]
}

/** What an answer may look like. The page shows nothing else. spec: ASK-009.S2, A-423 */
const FORM = '- Write short paragraphs, lists with "- " and **bold** words. No headings, tables, links or code.'

/** How the first answer about a game is built. spec: ASK-015 */
const reviewLines = (whose: Whose): string[] => [
  'REVIEW OF THE GAME (when the question asks for a review; when it asks for something else, answer only that)',
  'Use very simple words. For each point its name in bold, then one or two short sentences with the number that shows it. When the data says nothing about a point, say that in a few words and do not guess.',
  '1. Result: why it was won or lost, in one sentence. The lanes, one fight, the objectives or the draft?',
  '2. Lanes: who won and who lost which lane, and whether that decided the game.',
  '3. Turning point: the fight or moment after which one team got a lot of gold in a short time, and where it was, such as at Baron or drake.',
  mineOr(whose, '4. My pick: how well it fit into our team and into theirs.', "4. The pick: how well the player's champion fit into the own team and into the other one."),
  '5. Best pick: a pick of the ten that was exceptionally good in this game, and why. If there was none, say so.',
  mineOr(whose, '6. Roaming and tempo: were my roams good or bad? Look at kills away from my lane and at my CS and XP at that time.', '6. Roaming and tempo: were the roams of the player good or bad? Look at kills away from the lane and at CS and XP at that time.'),
  '7. Work on: one thing for the next game.',
]

/** spec: ASK-015.S3 */
const nextRule = (lookUps: boolean) => `- End each answer with up to 3 lines of the form "NEXT: <question>": short questions that go deeper and that this data${lookUps ? ' or a look-up' : ''} can answer.`

/** What the AI can look up. spec: ASK-014.S1 */
const lookUpsOf = (about: ChatData): string[] =>
  'whose' in about ? lookUpLines(LOOK_UPS_OF_PLAYER, mineOr(about.whose, 'my', "the player's")) : lookUpLines(LOOK_UPS_OF_TEAM, 'our')

/**
 * Everything that stands before the first question. `about` null: nothing is given. `clear` takes known names out of own
 * labels. `lookUps`: somebody answers them. spec: ASK-010, ASK-013.S2
 */
export function chatText(about: ChatData | null, { patch, german, lookUps = false }: { patch: string | null; german: boolean; lookUps?: boolean }, clear: (text: string) => string): string {
  const other = about !== null && 'whose' in about && about.whose === 'player'
  const unwanted = about !== null && 'data' in about ? about.data.unwanted : null
  return [
    `${about ? (about.kind === 'match' && about.data.match?.past ? LOOK_BACK : WHOM[about.kind]) : 'You help a League of Legends player (Diamond+).'}${about ? ' Use the data below and your champion knowledge.' : ''}${other ? ' It is not the one who asks.' : ''}`,
    ...(patch && about?.kind !== 'match' ? [`The patch now is ${patch}.`] : []),
    '',
    ...(about ? ['DATA (Riot match results stored on our PC; small samples are weak)', ...linesOf(about, clear), ''] : []),
    ...(about && lookUps ? [...lookUpsOf(about), ''] : []),
    ...(about?.kind === 'game' ? [...reviewLines(about.whose), ''] : []),
    'RULES',
    ...(about
      ? ['- Do not make up numbers: only those in this chat, or worked out from them.', '- What is not in the data you do not know. Say so, or ask back.', callRule(about)]
      : ['- Do not make up numbers, and say when you are not sure or when the patch matters.']),
    ...(unwanted ? [unwantedRule(unwanted)] : []),
    about?.kind === 'game' ? '- Short and simple sentences. Game terms are fine, no basics. The most important thing first.' : '- Short, high-elo terms, no basics. The most important thing first.',
    FORM,
    ...(about ? [nextRule(lookUps)] : []),
    german ? '- Answer in German. Game terms, champion names and roles ("our Mid") stay English.' : '- Answer in English.',
    '',
    'QUESTION',
  ].join('\n')
}

/** The first message of a chat. spec: ASK-010.S6 */
export const firstMessage = (text: string, question: string) => `${text}\n${question}`
