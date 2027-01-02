import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync } from 'vite'
import { expect, it } from 'vitest'
import { FACT_KINDS, PAIR_IDS, QUESTIONS, type Fact, type FactKind } from '../../src/core/draft'
import { FACT_QUESTIONS } from '../../src/core/facts'
import { LANES } from '../../src/core/laning'
import { COUNTED_QUEUES, ROLES } from '../../src/core/match'
import { PLANS } from '../../src/core/plan'
import { BRINGS, TRAITS } from '../../src/core/traits'
import { BUILT_IN } from '../../src/core/labels'
import type { LaneState } from '../../src/core/laneCounters'
import { MAKERS, type AiProblem } from '../../src/core/ownAi'
import { BUILT_IN_RULES, DUO_QUEUES } from '../../src/core/synergy'
import { TEAM_CHECKS } from '../../src/core/teamCheck'
import { PARTS as SYNERGY_PARTS } from '../../src/ui/synergies/view'
import { EXAMPLES, FIXED, TOPICS } from '../../src/core/maths'
import { LANE_MOODS, SAID } from '../../src/core/statements'
import { DEATH_KINDS, STRENGTH_GROUPS, STRENGTH_MEASURES } from '../../src/core/strengths'
import { DECIDERS, OBJECTIVES } from '../../src/core/tournament'
import { UNKNOWNS } from '../../src/ui/maths/Topic'
import { ITEMS, TUTORIALS } from '../../src/ui/docs/Tutorial'
import { stepsOf, WISHES } from '../../src/ui/docs/Wishes'
import { POINTS } from '../../src/ui/pages/About'
import {
  MEASURE_NAMES,
  PERIODS,
  POOL_STATUSES,
  SOURCES,
  type DataProblem,
  type EmptyReason,
  type Problem,
  type RatingCheck,
  type Suggestion,
} from '../../src/core/types'
import { ADD_PROBLEM } from '../../src/ui/AddAccount'
import { OWN_TEXTS } from '../../src/ui/OwnAi'
import { RESTORE_PROBLEM, SAVE_PROBLEM } from '../../src/ui/Backup'
import { FOLDER_DONE, FOLDER_PROBLEM } from '../../src/ui/StorageFolder'
import { type BanValue, type TeamPlayer, type TeamProblem, type TeamWait } from '../../src/core/team'
import { ENTRY_PAGES } from '../../src/core/entry'
import { FIXTURE_LEAGUES } from '../../src/core/fixture'
import { MARKED, ORDERS, PARTS } from '../../src/ui/teams'
import { BEST_NAMES, PLAY_MODES, REALITY_NAMES, SCALES, SENTENCES, type SentenceName } from '../../src/core/reality'
import { LANDMARKS } from '../../src/core/realityPictures'
import { CALLS, LIVE_SITES } from '../../src/core/live'
import { CHAPTERS } from '../../src/ui/reality/Chapter'
import { startI18n, TEXTS } from '../../src/ui/i18n'
import { ago, date, dateTime, day, decimal, wholeNumber } from '../../src/ui/time'

const [en, de] = [TEXTS.en, TEXTS.de].map((files): Record<string, string> => Object.assign({}, ...files)) as [Record<string, string>, Record<string, string>]

type Node = { type: string; [key: string]: unknown }

/** Texts written directly into a screen: between tags, as a fixed value, or in an attribute people read or hear. */
function fixedTexts(file: string, code: string): string[] {
  const found: string[] = []
  const spoken = /^(aria-label|aria-description|title|placeholder|alt)$/
  function visit(node: unknown, inTag: boolean): void {
    if (Array.isArray(node)) return node.forEach((child) => visit(child, inTag))
    if (!node || typeof node !== 'object' || !('type' in node)) return
    const { type, ...rest } = node as Node
    const text = type === 'JSXText' || type === 'Literal' ? rest.value : type === 'TemplateElement' ? (rest.value as { raw: string }).raw : ''
    if (inTag && typeof text === 'string' && /\p{L}/u.test(text)) found.push(text.trim())
    if (type === 'JSXAttribute') return visit(rest.value, spoken.test((rest.name as { name: string }).name))
    // Inside a call such as t('key') or in a comparison, a text is not shown.
    const shown = /^JSX(Element|Fragment)$/.test(type) || (inTag && /^(JSXExpressionContainer|Conditional|Logical|Template)/.test(type))
    for (const [name, child] of Object.entries(rest)) visit(child, shown && name !== 'test')
  }
  visit(parseSync(file, code).program, false)
  return found
}

it('finds fixed texts in every place they can hide', () => {
  const found = (code: string) => fixedTexts('x.tsx', `const x = ${code}`)
  expect(found('<button onClick={go}>Save</button>')).toEqual(['Save'])
  expect(found('<b>{ok ? "Yes" : t("no")}</b>')).toEqual(['Yes'])
  expect(found('<b>{ok && `Done ${n}`}</b>')).toEqual(['Done'])
  expect(found('<nav aria-label="Pages" className="side" />')).toEqual(['Pages'])
  expect(found('<b id={`${id}-hint`} aria-label={`Close ${n}`} />')).toEqual(['Close'])
  expect(found('<b className="a" data-x={y === "z"}>{t("key")} · {n}</b>')).toEqual([])
})

it('only the main program can reach the internet', () => {
  const other = /globalThis\.fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|['"]node:(https?|http2|net|tls|dgram)['"]/
  for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))) {
    const code = readFileSync(join('src', file), 'utf8')
    expect(code, file).not.toMatch(other)
    const name = file.split(/[\\/]/).pop()
    // The last one is the way to the stand-in for the shared database, which only a test has.
    if (/\bfetch\(/.test(code)) expect(['main.ts', 'http.ts', 'testShared.ts'], file).toContain(name)
    // The driver of the shared database opens its own connections, to the address in an activation code.
    if (code.includes('@neondatabase/serverless')) expect(name).toBe('neon.ts')
  }
})

it('@spec NFR-INTL-001.S1 English and German have the same keys', () => {
  expect(Object.keys(de)).toEqual(Object.keys(en))
  const names = (text: string) => (text.match(/{{\w+/g) ?? []).sort()
  // A key in two files would hide one of the texts.
  expect(Object.keys(en).length).toBe(TEXTS.en.flatMap((file) => Object.keys(file)).length)
  for (const key of Object.keys(en)) {
    expect(de[key], key).not.toBe('')
    expect(names(de[key]!), key).toEqual(names(en[key]!))
  }
})

it('@spec NFR-INTL-001.S2 a text missing in German appears in English', async () => {
  const i18n = await startI18n('de')
  expect(i18n.t('nav.overview')).toBe('Profil')
  i18n.addResourceBundle('en', 'translation', { 'only.english': 'Only English' })
  expect(i18n.t('only.english')).toBe('Only English')
})

it('@spec NFR-INTL-001 every text key used on a screen exists, and no screen contains fixed text', () => {
  const files = readdirSync('src/ui', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))
  expect(files.length).toBeGreaterThan(5)
  for (const file of files) {
    const code = readFileSync(join('src/ui', file), 'utf8')
    for (const [, key] of code.matchAll(/\bt\(\s*'([^']+)'/g)) {
      expect(Object.keys(en).some((k) => k === key || k.startsWith(`${key}_`)), `${file}: ${key}`).toBe(true)
    }
    expect(fixedTexts(file, code), file).toEqual([])
  }
})

it('@spec SET-005.S1 says how long ago something was', async () => {
  const { t } = await startI18n('en')
  const now = 1_800_000_000_000
  expect(ago(t, now - 5 * 60_000, now)).toBe('5 min ago')
  expect(ago(t, now - 20_000, now)).toBe('just now')
  expect(ago(t, now + 20_000, now)).toBe('just now')
  expect(ago(t, now - 3 * 3_600_000, now)).toBe('3 h ago')
  expect(ago(t, now - 50 * 3_600_000, now)).toBe('2 d ago')
  expect(t('status.matches', { count: 1, n: '1' })).toBe('1 match stored')
  expect(t('status.matches', { count: 1234, n: wholeNumber('de-CH', 1234) })).toMatch(/^1['’]234 matches stored$/)
})

it('dates follow the regional format of Windows, not the language', () => {
  const at = new Date(2026, 11, 27, 17, 20).getTime()
  expect(dateTime('de-CH', at)).toBe('27.12.26, 17:20')
  expect(dateTime('en-GB', at)).toBe('27/12/2026, 17:20')
})

it('@spec STAT-005.S3 a day begins at midnight by the clock of this PC', async () => {
  const { t } = await startI18n('en')
  const at = (month: number, d: number, hour: number, minute = 0) => new Date(2026, month, d, hour, minute).getTime()
  const now = at(11, 27, 0, 30)
  expect(day(t, 'de-CH', at(11, 27, 0, 1), now)).toBe('today')
  expect(day(t, 'de-CH', at(11, 26, 23, 59), now)).toBe('yesterday')
  expect(day(t, 'de-CH', at(11, 25, 23, 59), now)).toBe('2 d ago')
  expect(day(t, 'de-CH', at(10, 20, 12), now)).toBe('20.11.26')
  // The clocks changed on 25 October, so this day had 25 hours.
  expect(day(t, 'de-CH', at(9, 24, 23), at(9, 26, 1))).toBe('2 d ago')
})

it('numbers follow the regional format of Windows and show a sign where it matters', () => {
  expect(decimal('en-GB', 6.4, 1, true)).toBe('+6.4')
  expect(decimal('en-GB', -0.3, 2, true)).toBe('-0.30')
  expect(decimal('en-GB', 0, 1, true)).toBe('0.0')
  expect(decimal('de-DE', 2.67, 2)).toBe('2,67')
  expect(date('de-CH', new Date(2026, 0, 5).getTime())).toBe('05.01.26')
})

it('@spec NFR-INTL-001 every text key that is put together while running exists', () => {
  const reasons: EmptyReason[] = ['noAccount', 'noneTicked', 'loading', 'noGames', 'notLoaded', 'filtered']
  const problems: Problem[] = ['offline', 'timeout', 'limit', 'server', 'rejected', 'notFound', 'unexpected']
  const aiProblems: AiProblem[] = ['rejected', 'model', 'credit', 'limit', 'declined', 'cutOff', 'timeout', 'offline', 'server', 'moved', 'unexpected']
  const dataProblems: DataProblem[] = ['unreadable', 'newer', 'blocked', 'missing']
  const tiers = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER']
  const checks: RatingCheck[] = ['above', 'below', 'matches', 'none', 'few']
  const suggested: Suggestion['reason'][] = ['opponent', 'start', 'again']
  const teamProblems: TeamProblem[] = ['name', 'players', 'tooMany', 'playerName', 'riotId']
  /** The facts that say what we have against it, and those with a sentence of their own for that. */
  const means: Partial<Record<FactKind, NonNullable<Fact['means']>[]>> = {
    one: ['ban', 'answer', 'none'],
    fresh: ['answer', 'none'],
    strong: ['answer', 'none'],
    lose: ['planB', 'none'],
  }
  const keys = [
    ...['solo', 'team', 'teams', 'facts', 'matches', 'reality'].map((page) => `nav.${page}`),
    'nav.library',
    ...['hard-winning', 'winning', 'even', 'losing', 'hard-losing'].map((call) => `laneMap.call.${call}`),
    ...['open', 'waiting', 'few'].map((state) => `laneMap.${state}`),
    ...['us', 'them'].flatMap((side) => ['spot', 'shoves', 'outscales'].map((part) => `laneMap.${part}.${side}`)),
    ...['us', 'them'].flatMap((side) => [`win.scaling.${side}`, `jungle.duel.${side}`, `jungle.drake.${side}`]),
    ...['outscale', 'tempo', 'one-lane'].map((head) => `win.head.${head}`),
    ...['countergank', 'gank', 'cover', 'free'].map((call) => `jungle.call.${call}`),
    ...['losing', 'enemy-setup', 'their-prio', 'volatile', 'cc', 'carry'].map((why) => `jungle.why.${why}`),
    ...['our-best', 'our-losing', 'lanes'].map((what) => `win.unknown.${what}`),
    'nav.labels',
    'nav.docs',
    'nav.about',
    ...Object.values(POINTS).flatMap((points) => points.map(({ id }) => `about.point.${id}`)),
    ...TUTORIALS.flatMap((id) => [`docs.topic.${id}`, `docs.${id}.why`, ...ITEMS.flatMap((item) => [`docs.${id}.${item}.lead`, `docs.${id}.${item}.text`])]),
    ...['key', 'ai', 'data', 'backup', 'sharing'].map((place) => `docs.to.${place}`),
    ...Object.entries(WISHES).flatMap(([group, wishes]) => [`docs.wishes.${group}`, ...wishes.flatMap((wish) => [`docs.wish.${wish.id}`, ...stepsOf(wish).map((step) => `docs.wish.${wish.id}.${step}`)])]),
    ...['tutorials', 'maths'].map((section) => `docs.${section}`),
    'nav.synergies',
    ...SYNERGY_PARTS.map((part) => `syn.part.${part}`),
    ...DUO_QUEUES.map((queue) => `syn.queue.${queue}`),
    ...TEAM_CHECKS.flatMap((check) => [`syn.check.${check}`, `syn.check.${check}.said`]),
    ...BUILT_IN_RULES.map(({ id }) => `syn.rule.said.${id}`),
    ...['guides', 'own'].map((from) => `syn.rule.from.${from}`),
    ...['stands', 'below', 'luck'].map((verdict) => `syn.duo.${verdict}`),
    ...['cc', 'starts', 'front', 'range'].flatMap((check) => [`lacks.${check}`, `advice.gap.${check}`, `advice.bring.${check}`]),
    ...['physical', 'magic'].map((kind) => `lacks.damage.${kind}`),
    ...['solid', 'leaning', 'luck', 'few'].map((sure) => `syn.sure.${sure}`),
    ...['nobody', 'noTeam', 'notYet', 'toCome', 'ours', 'none'].map((why) => `syn.empty.${why}`),
    ...['they', 'we'].flatMap((side) => [`syn.rule.${side}.0`, `syn.rule.${side}.1`]),
    ...TOPICS.flatMap((topic) => [
      `maths.topic.${topic}`,
      `maths.question.${topic}`,
      ...Array.from({ length: UNKNOWNS[topic] }, (_, i) => `maths.${topic}.not.${i + 1}`),
      ...EXAMPLES[topic]().steps.flatMap(({ id, out }) => [`maths.${topic}.s.${id}`, `maths.${topic}.s.${id}.in`, ...(out.length > 1 ? [`maths.${topic}.s.${id}.out`] : [])]),
      ...FIXED[topic].flatMap(({ id, sure }) => [`maths.n.${id}`, `maths.n.${id}.value`, `maths.sure.${sure}`, ...(sure === 'measured' ? [`maths.n.${id}.note`] : [])]),
    ]),
    ...BUILT_IN.flatMap((id) => [`label.${id}`, `label.${id}.meaning`]),
    ...['empty', 'long', 'taken'].map((problem) => `labels.problem.${problem}`),
    ...REALITY_NAMES.map((name) => `reality.${name}`),
    ...(Object.keys(SCALES) as SentenceName[]).flatMap((name) => SCALES[name].sizes.flatMap((_, size) => Array.from({ length: SENTENCES }, (_, i) => `reality.${name}.${size}.${i}`))),
    ...CHAPTERS.flatMap((id) => [`reality.chapter.${id}`, `reality.kicker.${id}`]),
    ...['everything', 'best'].map((id) => `reality.said.${id}`),
    ...PLAY_MODES.map((mode) => `reality.mode.${mode}`),
    ...BEST_NAMES.map((name) => `reality.best.${name}`),
    ...LANDMARKS.map(([name]) => `reality.landmark.${name}`),
    ...['night', 'morning', 'afternoon', 'evening'].map((part) => `reality.part.${part}`),
    ...['soloKills', 'narrow', 'outnumbered', 'damage', 'flash', 'dodged', 'hit', 'controlWards', 'stolen', 'onMyWay', 'getBack', 'assistMe'].map((name) => `reality.fact.${name}`),
    ...['days', 'hours', 'minutes'].map((unit) => `reality.${unit}`),
    ...QUESTIONS.flatMap((ask) => (ask === 'pair' ? PAIR_IDS.map((id) => `draft.ask.pair.${id}`) : [ask === 'counter' ? 'draft.ask.counter.none' : `draft.ask.${ask}`])),
    ...PAIR_IDS.map((id) => `draft.pair.${id}`),
    ...['own', 'lane', 'together', 'total'].flatMap((column) => [`draft.pair.${column}`, `draft.pair.${column}.meaning`]),
    ...['wait', 'them', 'few'].flatMap((why) => [`draft.missing.${why}`, `draft.missing.${why}.text`]),
    'draft.missing.noOwn.text',
    ...['enemy', 'noEnemy', 'us', 'hidden', 'two'].map((why) => `prep.need.${why}`),
    ...['them', 'us', 'both'].map((about) => `facts.side.${about}`),
    ...FACT_KINDS.flatMap((kind) => [`facts.${kind}`, ...(means[kind]?.map((each) => `facts.${kind}.why.${each}`) ?? [`facts.${kind}.why`])]),
    ...['loses', 'few', 'plain'].map((kind) => `advice.reason.${kind}`),
    ...FACT_QUESTIONS.map((question) => `ask.${question}`),
    ...BRINGS.flatMap((trait) => ['plan.reason.nobody', 'plan.reason.care'].map((part) => `${part}.${trait}`)),
    ...TRAITS.map((trait) => `plan.reason.can.${trait}`),
    ...PLANS.flatMap((plan) => [`plan.${plan}`, `plan.stop.${plan}`]),
    ...['ahead', 'split'].map((kind) => `plan.reason.${kind}`),
    ...PARTS.map((part) => `ana.part.${part}`),
    ...['lanes', 'plays', 'split', 'carry', 'wins'].map((row) => `tn.short.${row}`),
    ...['dragon', 'horde', 'riftHerald'].map((objective) => `tn.why.${objective}`),
    ...['yes', 'usual', 'rarely'].map((word) => `tn.split.${word}`),
    ...['yes', 'some', 'none'].map((word) => `tn.carry.${word}`),
    ...['early', 'scaling', 'comebacks', 'open'].map((how) => `tn.wins.${how}`),
    ...ROLES.map((role) => `tn.role.${role}`),
    ...['invade', 'weakest', 'ours', 'both', ...LANES.map((lane) => `theirs.${lane}`)].map((so) => `tn.so.lane.${so}`),
    ...OBJECTIVES.flatMap((objective) => [`tn.objective.${objective}`, `tn.so.${objective}.give`, `tn.so.${objective}.want`]),
    ...DECIDERS.flatMap((what) => [`tn.first.${what}`, `tn.so.need.${what}`]),
    ...['ahead', 'even', 'behind'].map((id) => `tn.when.${id}`),
    ...['short', 'middle', 'long'].map((id) => `tn.length.${id}`),
    ...['blue', 'red'].map((id) => `tn.sides.${id}`),
    ...['kills', 'pace', 'vision', 'champions'].map((id) => `tn.fights.${id}`),
    ...ORDERS.flatMap((order) => [`only.order.${order}`, `only.said.${order}`]),
    ...['hard', 'easy'].map((kind) => `counter.kind.${kind}`),
    ...['mine', 'general', 'lane'].map((tab) => `counter.tab.${tab}`),
    ...(['otherLane', 'missing', 'failed'] satisfies LaneState[]).map((state) => `counter.lane.${state}`),
    ...['gold', 'cs', 'xp', 'seen', 'own'].flatMap((column) => [`counter.lane.${column}`, `counter.lane.${column}.meaning`]),
    ...['early', 'answer', 'wait'].map((when) => `advice.early.${when}`),
    ...['usual', 'blind', 'answer', 'foe', 'chance', 'games'].flatMap((column) => [`blind.${column}`, `blind.${column}.meaning`]),
    ...['sure', 'likely'].flatMap((sign) => [`smurf.${sign}`, `smurf.${sign}.meaning`, `smurf.${sign}.more`, `smurf.level.${sign}`]),
    ...['mine', 'general'].flatMap((tab) => [`blindPick.tab.${tab}`, `blindPick.list.${tab}`, `blindPick.none.${tab}`, `blindPick.noNumbers.${tab}`, `blindPick.sumOf.${tab}`]),
    ...['blind', 'ok', 'wait', 'few', 'none'].map((verdict) => `blindPick.verdict.${verdict}`),
    ...['good', 'even', 'bad', 'unknown'].map((kind) => `blindPick.reason.${kind}`),
    ...['verdict', 'chance', 'blind', 'own', 'games', 'rate', 'yourGames', 'yourRate', 'all', 'total'].flatMap((column) => [`blindPick.column.${column}`, `blindPick.column.${column}.meaning`]),
    ...Object.entries(CALLS).flatMap(([lane, calls]) => Object.values(calls).flatMap((call) => [`liveGame.call.${call}`, ...(lane === 'none' ? [] : [`liveGame.jungle.${call}`])])),
    ...['looking', 'pausing', 'stopped', 'noKey', 'rejected', 'offline', 'refused', 'server'].flatMap((reason) => [`liveGame.${reason}.title`, `liveGame.${reason}.text`]),
    ...['asking', 'none', 'failed', 'open'].map((state) => `liveGame.account.${state}`),
    ...['easy', 'even', 'hard'].map((verdict) => `liveGame.verdict.${verdict}`),
    ...['oneTrick', 'above', 'below', 'new'].flatMap((label) => [`liveGame.label.${label}`, `liveGame.label.${label}.meaning`]),
    ...['normal', 'clash', 'custom', 'tournament'].map((queue) => `liveGame.queue.${queue}`),
    ...LIVE_SITES.flatMap((site) => [`liveGame.site.${site}`, `liveGame.short.${site}`]),
    ...['us', 'them', 'blue', 'red', 'team'].map((team) => `liveGame.${team}`),
    ...SOURCES.map((source) => `source.${source}`),
    ...checks.map((check) => `pool.check.${check}`),
    ...[...POOL_STATUSES, 'learning'].map((status) => `pool.status.${status}`),
    ...suggested.map((reason) => `pool.ideas.${reason}`),
    ...Object.values(ADD_PROBLEM),
    ...Object.values(FOLDER_PROBLEM),
    ...Object.values(FOLDER_DONE),
    ...Object.values(SAVE_PROBLEM),
    ...Object.values(RESTORE_PROBLEM),
    ...dataProblems.map((problem) => `data.${problem}`),
    ...['record', ...MEASURE_NAMES].flatMap((term) => [`stat.${term}`, `stat.${term}.meaning`]),
    ...MEASURE_NAMES.map((measure) => `stat.value.${measure}`),
    ...PERIODS.map((period) => `filter.period.${period}`),
    ...reasons.flatMap((reason) => [`stat.empty.${reason}`, `stat.empty.${reason}.title`]),
    ...problems.map((problem) => `problem.${problem}`),
    ...MAKERS.map((maker) => `ownAi.maker.${maker}`),
    ...OWN_TEXTS.map((problem) => `ownAi.problem.${problem}`),
    ...aiProblems.map((problem) => `ai.problem.${problem}`),
    ...ROLES.map((role) => `role.${role}`),
    ...STRENGTH_MEASURES.flatMap((measure) => ['', '.short', '.meaning'].map((part) => `strengths.${measure}${part}`)),
    ...STRENGTH_MEASURES.map((measure) => `strengths.call.${measure}`),
    ...[...SAID.weakness.map((about) => `${about}.weakness`), 'soloBalance.weakness', ...SAID.strength.map((about) => `${about}.strength`), ...LANE_MOODS].flatMap((said) => [`strengths.said.${said}`, `strengths.said.${said}_profile`, `strengths.tip.${said}`]),
    ...[...STRENGTH_MEASURES.filter((measure) => measure !== 'soloKills'), 'soloBalance', ...LANE_MOODS].map((about) => `strengths.said.${about}.numbers`),
    ...STRENGTH_GROUPS.map((group) => `strengths.group.${group}`),
    ...['strength', 'weakness', 'even', 'few'].map((verdict) => `strengths.verdict.${verdict}`),
    ...['ahead', 'behind', 'mixed', 'even'].map((side) => `strengths.side.${side}`),
    ...['against', 'champions'].flatMap((title) => [`strengths.${title}`, `strengths.${title}_profile`]),
    ...DEATH_KINDS.map((kind) => `strengths.killed.${kind}`),
    ...['more', 'fewer', 'even', 'few'].map((verdict) => `strengths.killed.verdict.${verdict}`),
    ...Object.values(COUNTED_QUEUES).map((queue) => `queue.${queue}`),
    ...tiers.map((tier) => `rank.${tier}`),
    ...(['worth', 'probably', 'little'] satisfies BanValue['verdict'][]).map((verdict) => `comparison.${verdict}`),
    ...['them', 'us'].flatMap((side) => [`comparison.list.${side}`, `comparison.unplaced.${side}`]),
    ...MARKED.map((each) => `over.marks.${each}`),
    ...['name', 'games', 'share', 'winRate', 'plays', 'mastery', 'last14Days', 'lastPlayedAt'].flatMap((column) => [`player.${column}`, `player.${column}.meaning`]),
    ...FIXTURE_LEAGUES.map((league) => `match.league.${league}`),
    ...[2, 3, 4, 5].map((players) => `comparison.value.of${players}`),
    ...['noOwn', 'nobody', 'open', 'wait', 'none', 'nothing'].map((missing) => `comparison.answers.${missing}`),
    ...['own', 'matchup', 'total'].flatMap((name) => [`comparison.answers.${name}`, `comparison.answers.${name}.meaning`]),
    ...['good', 'even', 'hard'].map((kind) => `comparison.versus.${kind}`),
    ...teamProblems.map((problem) => `teams.problem.${problem}`),
    ...['this', ...Object.keys(ENTRY_PAGES)].map((what) => `entries.overtaken.${what}`),
    ...(['ownUpdate', 'offline', 'key', 'riot'] satisfies TeamWait[]).map((wait) => `teams.wait.${wait}`),
  ]
  expect(keys.filter((key) => !(key in en) && !(`${key}_one` in en))).toEqual([])
})

it('@spec DRAFT-008.S1 every fact has one part to stand out, in both languages', () => {
  for (const texts of [en, de]) {
    const sentences = FACT_KINDS.flatMap((kind) => Object.keys(texts).filter((key) => key === `facts.${kind}` || key.startsWith(`facts.${kind}_`)))
    expect(sentences.length).toBeGreaterThanOrEqual(FACT_KINDS.length)
    for (const key of [...sentences, 'facts.bench.alone']) expect(texts[key]!.match(/<b>[^<]+<\/b>/g), key).toHaveLength(1)
  }
})

it('in German the percent sign has a space that never breaks, so it stays with its number', () => {
  const apart = Object.entries(de).filter(([, text]) => !text.startsWith('https://') && /[^\u00a0]%/.test(text))
  expect(apart).toEqual([])
})

it('@spec SET-036.S4 the steps name pages and buttons by their own texts, the same ones in both languages', async () => {
  const wishes = Object.values(WISHES).flat()
  for (const wish of wishes) expect(wish.steps, wish.id).toBeLessThanOrEqual(4)
  const steps = wishes.flatMap((wish) => stepsOf(wish).map((step) => `docs.wish.${wish.id}.${step}`))
  // No text is left over from a step that is gone.
  expect(Object.keys(en).filter((key) => /^docs\.wish\..*\d$/.test(key)).sort()).toEqual([...steps].sort())
  const named = (text: string) => [...text.matchAll(/\$t\(([^)]+)\)/g)].map(([, key]) => key!).sort()
  for (const [language, texts] of [['en', en], ['de', de]] as const) {
    const { t } = await startI18n(language)
    for (const key of steps) {
      const names = named(texts[key]!)
      expect(names, key).toEqual(named(en[key]!))
      for (const name of names) {
        // A number in it would stay empty.
        expect(texts[name], `${key}: ${name}`).toMatch(/^[^{]+$/)
        expect(t(key), key).toContain(`"${texts[name]}"`)
      }
      // What stands in quotation marks is always such a name.
      expect(texts[key]!.match(/"/g)?.length ?? 0, key).toBe(names.length * 2)
      expect(t(key), key).not.toContain('$t')
    }
  }
})

it('@spec SET-032 no text has a long dash, and the German ones no sharp s', () => {
  const docs = [en, de].flatMap((texts) => Object.entries(texts).filter(([key]) => /^(docs|about)\./.test(key)))
  expect(docs.filter(([, text]) => /[\u2014\u00df]/.test(text))).toEqual([])
})

it('in German the decimals have a point, like the numbers in the tables', () => {
  expect(Object.entries(de).filter(([, text]) => /[0-9],[0-9]/.test(text))).toEqual([])
})
