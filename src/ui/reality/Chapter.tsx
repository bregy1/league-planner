import type { TFunction } from 'i18next'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { comparisonsOf, durationParts, isTold, sentenceOf, type RealityMoment, type RealityName, type RealityResult, type SentenceName } from '../../core/reality'
import { pictured, squareOf, squaresOf, SQUARES_HIGH, towerOf, weekOf } from '../../core/realityPictures'
import { OpensTabs } from '../comparison/PlayerName'
import { opensPlayer } from '../comparison/openPlayers'
import { count, date, decimal, wholeNumber } from '../time'
import { Everything } from './Everything'
import { Art, ChampionMap, colourOf, Keyboard, marksEach, Pentas, People, peopleEach, Pyramid, QuestionMark, Squares, Tower, Week, type KeyCounts } from './pictures'

export const CHAPTERS = ['time', 'champions', 'kills', 'hands', 'gold', 'people', 'pings', 'hour', 'everything', 'best', 'life'] as const
export type ChapterId = (typeof CHAPTERS)[number]

const HOUR = 3_600
const DAY = 24 * HOUR

export const knownOf = ({ numbers }: RealityResult) => new Map(numbers.map((number) => [number.name, number]))

/** Without those that have nothing to show. spec: REAL-005.S5 */
export function chaptersOf(result: RealityResult): ChapterId[] {
  const known = knownOf(result)
  const some = (name: RealityName) => (known.get(name)?.sum ?? 0) > 0
  const isThere: Partial<Record<ChapterId, boolean>> = {
    ...{ champions: result.champions.length > 0, kills: some('kills'), hands: some('casts'), gold: some('gold') },
    ...{ people: result.people !== null, pings: known.has('pings'), best: result.best.length > 0 },
  }
  return CHAPTERS.filter((id) => isThere[id] ?? true)
}

/** What every text of a chapter needs. */
export interface Words {
  t: TFunction
  locale: string
  /** Of the texts, for the names of days and months. */
  language: string
}

/** spec: REAL-002.S5 */
export function duration({ t, locale }: Words, seconds: number, units = 2): string {
  const parts = durationParts(seconds).slice(0, units).map(([unit, amount]) => t(`reality.${unit}`, count(locale, amount)))
  return parts.join(' ') || t('reality.minutes.none')
}
/** spec: REAL-003 */
export function joke({ t, locale }: Words, name: SentenceName, value: number, at: number): string {
  return t(sentenceOf(name, value, at), Object.fromEntries(Object.entries(comparisonsOf(name, value)).map(([gap, each]) => [gap, wholeNumber(locale, each)])))
}
export const hours = ({ t, locale }: Pick<Words, 't' | 'locale'>, seconds: number) => (seconds < HOUR ? duration({ t, locale, language: '' }, seconds, 1) : t('reality.hours', count(locale, Math.round(seconds / HOUR))))
/** Without a year, and in the language of the text around it. */
const inYear = ({ language }: Words, seconds: number, withTime: boolean) =>
  new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'long', timeZone: 'UTC', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(Date.UTC(2027, 0, 1) + seconds * 1_000)
/** 1 June 2026 is a Monday. */
const weekday = ({ language }: Words, day: number) => new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2026, 5, 1 + day))
const clock = ({ locale }: Words, hour: number) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 5, 1, hour))
const PARTS = ['night', 'morning', 'afternoon', 'evening'] as const
function topHour(words: Words, result: RealityResult) {
  const { parts, top } = weekOf(result)
  return { hour: (top.part * 24) / parts, text: [weekday(words, top.day), parts === 4 ? words.t(`reality.part.${PARTS[top.part]!}`) : clock(words, top.part)].join(', ') }
}

interface Hero {
  /** What is counted up, and from where. Null for what is no number. */
  from: number
  to: number | null
  show(value: number): { big: string; small?: string; before?: string }
}
function heroOf(words: Words, id: ChapterId, result: RealityResult): Hero {
  const { t, locale } = words
  const known = knownOf(result)
  const time = (value: number) => {
    const [big, small] = durationParts(value).map(([unit, amount]) => t(`reality.${unit}`, count(locale, amount)))
    return { big: big ?? t('reality.minutes.none'), small }
  }
  /** The number of a text is large, and the words around it are small. */
  const counted = (key: string, to: number): Hero => ({
    ...{ from: 0, to },
    show(value) {
      const [before, after] = t(key, { count: to, n: '\n' }).split('\n')
      return { before: before!.trim(), big: wholeNumber(locale, Math.round(value)), small: after!.trim() }
    },
  })
  const sum = (name: RealityName) => known.get(name)?.sum ?? 0
  switch (id) {
    case 'time':
      return { from: 0, to: sum('time'), show: time }
    case 'champions': {
      const { champion, seconds } = result.champions[0]!
      return { from: 0, to: seconds, show: (value) => ({ big: hours(words, value), small: t('reality.of', { champion: champion.name }) }) }
    }
    case 'kills':
      return counted('reality.hero.kills', sum('kills'))
    case 'hands':
      return counted('reality.hero.hands', sum('casts'))
    case 'gold':
      return counted('reality.hero.gold', sum('gold'))
    case 'people':
      return counted('reality.hero.people', result.people!.met)
    case 'pings':
      return counted('reality.hero.pings', sum('pings'))
    case 'everything':
      return counted('reality.hero.everything', result.games)
    case 'hour':
      return { from: 0, to: null, show: () => ({ big: topHour(words, result).text }) }
    case 'best':
      return { from: 0, to: null, show: () => ({ big: t('reality.hero.best') }) }
    case 'life':
      return result.life ? { from: sum('time'), to: result.life.seconds, show: (value) => ({ before: '≈', big: time(value).big }) } : { from: 0, to: sum('time'), show: time }
  }
}
const plain = ({ before, big, small }: ReturnType<Hero['show']>) => [before, big, small].filter(Boolean).join(' ')

/** What the list says of a chapter that was opened. spec: REAL-005.S2 */
export function shortOf(words: Words, id: ChapterId, result: RealityResult): string {
  if (id === 'champions') return result.champions[0]!.champion.name
  if (id === 'best') return bestText(words, result.best[0]!)
  const { to, show } = heroOf(words, id, result)
  const { before, big } = show(to ?? 0)
  return id === 'life' && before ? `${before} ${big}` : big
}

function sentence(words: Words, id: ChapterId, result: RealityResult): string {
  const { t } = words
  const known = knownOf(result)
  const told = (name: SentenceName, value: number) => joke(words, name, value, result.at)
  const sum = (name: RealityName) => (isTold(name) ? told(name, known.get(name)?.sum ?? 0) : '')
  switch (id) {
    case 'hands':
      return sum('casts')
    case 'champions':
      return told('favourite', result.champions[0]!.seconds)
    case 'people':
      return told('people', result.people!.met)
    case 'hour':
      return told('hour', topHour(words, result).hour)
    case 'life':
      return result.life ? told('life', result.life.seconds) : t('reality.whole')
    case 'everything':
    case 'best':
      return t(`reality.said.${id}`)
    default:
      return sum(id)
  }
}

type Fact = [value: string, what: string] | false | undefined
function Facts({ facts, loud }: { facts: Fact[]; loud?: boolean }) {
  const shown = facts.filter((fact) => !!fact)
  if (shown.length === 0) return null
  return (
    <dl className="rc-facts" data-loud={loud}>
      {shown.map(([value, what]) => (
        <div key={what}>
          <dt>{what}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const bestText = (words: Words, { name, value }: RealityResult['best'][number]) => (name === 'time' ? duration(words, value) : wholeNumber(words.locale, value))

/** spec: REAL-010 */
function Best({ words, result, attempt }: { words: Words; result: RealityResult; attempt: string }) {
  const { t, locale } = words
  const openTab = useContext(OpensTabs)
  const entry = ({ match, champion, score }: RealityMoment) => ({ id: match, champion: champion.name, enemy: null, score })
  return (
    <ul className="rc-cards">
      {result.best.map((best, i) => {
        const content = (
          <Art champion={best.champion} attempt={attempt}>
            <b>{bestText(words, best)}</b>
            <span>{t(`reality.best.${best.name}`)}</span>
            <small>{[best.champion.name, t(`reality.mode.${best.mode}`), date(locale, best.startedAt)].join(', ')}</small>
          </Art>
        )
        const opens = opensPlayer((behind) => openTab({ id: best.match, list: [entry(best)], of: null, from: null, nr: 0 }, behind))
        return (
          <li key={best.name} style={{ '--n': i } as React.CSSProperties}>
            {/* Arena has no two teams. spec: GAME-001.S5 */}
            {best.mode === 'arena' ? <div>{content}</div> : <button type="button" {...opens}>{content}</button>}
          </li>
        )
      })}
    </ul>
  )
}

/** The picture, and the numbers below or beside it. */
function Content({ words, id, result, attempt }: { words: Words; id: ChapterId; result: RealityResult; attempt: string }) {
  const { t, locale } = words
  const n = (value: number) => wholeNumber(locale, value)
  const known = knownOf(result)
  const sum = (name: RealityName) => known.get(name)?.sum ?? 0
  /** Only what is there. */
  const fact = (name: RealityName, key = name): Fact => sum(name) > 0 && [n(sum(name)), t(`reality.fact.${key}`, { count: sum(name) })]
  const time = sum('time')
  const split = (picture: ReactNode, caption: ReactNode, aside: ReactNode) => (
    <div className="rc-split">
      <div className="rc-figure">
        {picture}
        {caption && <p className="rc-caption">{caption}</p>}
      </div>
      <div className="rc-aside">{aside}</div>
    </div>
  )
  const whole = (picture: ReactNode, caption: ReactNode, facts: ReactNode = null) => (
    <>
      <div className="rc-figure">
        {picture}
        {caption && <p className="rc-caption">{caption}</p>}
      </div>
      {facts}
    </>
  )
  const squareText = (square: number) => t(square === HOUR ? 'reality.square.hour' : square < HOUR ? 'reality.square.minutes' : 'reality.square.hours')

  switch (id) {
    case 'time': {
      const square = squareOf(time)
      const parts = squaresOf(result.modes, square).map(({ mode, squares }) => ({ key: mode, fill: colourOf(mode), squares }))
      const list = result.modes.map(({ mode, seconds }) => `${t(`reality.mode.${mode}`)} ${hours(words, seconds)}`).join(', ')
      return split(
        <Squares label={list} parts={parts} />,
        <>
          <b>{squareText(square)}</b> {square === HOUR && time > DAY && t('reality.play', { until: inYear(words, time, true) })}
        </>,
        <>
          <ul className="rc-modes">
            {result.modes.map(({ mode, games, seconds }) => (
              <li key={mode}>
                <i style={{ background: colourOf(mode) }} />
                <b>{t(`reality.mode.${mode}`)}</b>
                <span className="mono">{hours(words, seconds)}</span>
                <span className="mono">{t('reality.games', count(locale, games))}</span>
              </li>
            ))}
          </ul>
          {/* spec: REAL-006.S4 */}
          {sum('dead') > 0 && <p className="rc-caption">{t('reality.fact.dead', { time: duration(words, sum('dead')) })}</p>}
        </>,
      )
    }
    case 'champions': {
      const { shown, others } = pictured(result)
      return whole(
        <ChampionMap champions={shown.map((each) => ({ ...each, text: hours(words, each.seconds) }))} attempt={attempt} />,
        <>
          <b>{t('reality.larger')}</b> {others.champions > 0 && t('reality.others', { ...count(locale, others.champions), time: hours(words, others.seconds) })}
        </>,
      )
    }
    case 'kills': {
      const all = (['pentas', 'quadras', 'triples', 'doubles'] as const).map((name) => ({ key: name, count: sum(name) }))
      const highest = all.findIndex((step) => step.count > 0)
      const steps = (highest === -1 ? [] : all.slice(highest)).map((step) => ({ name: t(`reality.${step.key}`), count: n(step.count) }))
      return split(
        <Pyramid steps={steps} top={<Pentas pentas={result.pentas} attempt={attempt} dayOf={(at) => date(locale, at)} empty={t('reality.reserved')} />} />,
        null,
        <Facts facts={[fact('soloKills'), fact('narrow'), fact('outnumbered'), fact('damage')]} />,
      )
    }
    case 'hands': {
      const keys: KeyCounts = {}
      for (const key of ['q', 'w', 'e', 'r', 'd', 'f'] as const) if (known.has(key)) keys[key] = { value: sum(key), text: n(sum(key)) }
      const every = time / sum('casts')
      const most = known.get('q')?.most ?? 0
      return whole(
        <Keyboard keys={keys} />,
        every >= 2 && <b>{t('reality.every', { n: n(Math.round(every)) })}</b>,
        <Facts facts={[fact('flash'), fact('dodged'), fact('hit'), most > 0 && [n(most), t('reality.fact.mostQ', { count: most })]]} />,
      )
    }
    case 'gold': {
      const { metres, marks } = towerOf(sum('gold'))
      const high = (value: number) => (value < 1_000 ? t('reality.metres', { n: n(value) }) : t('reality.kilometres', { n: decimal(locale, value / 1_000, value % 1_000 === 0 ? 0 : 1) }))
      const waves = comparisonsOf('minions', sum('minions')).waves!
      const teams = comparisonsOf('turrets', sum('turrets')).teams!
      return whole(
        <Tower
          label={[t('reality.tower', { high: high(metres) }), ...marks.map(({ name, metres: height }) => `${t(`reality.landmark.${name}`)} ${high(height)}`)].join(', ')}
          marks={marks.map(({ name, metres: height, share }) => ({ name, share, text: `${t(`reality.landmark.${name}`)}, ${high(height)}` }))}
          text={t('reality.tower', { high: high(metres) })}
          small={t('reality.sword')}
        />,
        null,
        <Facts
          facts={[
            sum('minions') > 0 && [n(sum('minions')), t(waves > 1 ? 'reality.fact.minions' : 'reality.minions', { waves: n(waves) })],
            fact('controlWards'),
            sum('turrets') > 0 && [n(sum('turrets')), t(teams > 1 ? 'reality.fact.turrets' : 'reality.turrets', { teams: n(teams) })],
            fact('stolen'),
          ]}
        />,
      )
    }
    case 'people': {
      const { met, again, often, most } = result.people!
      const each = peopleEach(met)
      return split(
        <People label={t('reality.hero.people', count(locale, met))} figures={Math.round(met / each)} marked={Math.round(again / each)} />,
        <>
          <b>{t('reality.figure', count(locale, each))}</b> {again >= each && t('reality.green')}
        </>,
        <>
          {most > 1 && <Facts loud facts={[[n(most), t('reality.fact.most')]]} />}
          <Facts facts={[again > 0 && [n(again), t('reality.fact.again', { count: again })], often > 0 && [n(often), t('reality.fact.often', { count: often })]]} />
        </>,
      )
    }
    case 'pings': {
      const pings = sum('pings')
      const each = marksEach(pings)
      const most = known.get('pings')?.most ?? 0
      return split(
        <QuestionMark label={t('reality.hero.pings', count(locale, pings))} marks={Math.round(pings / each)} />,
        pings > 0 && <b>{t('reality.mark', count(locale, each))}</b>,
        <Facts facts={[fact('onMyWay'), fact('getBack'), fact('assistMe'), most > 1 && [n(most), t('reality.fact.mostPings')]]} />,
      )
    }
    case 'hour': {
      const { parts, days } = weekOf(result)
      const { played, most, longestRun } = result.days
      const names = Array.from({ length: 7 }, (_, day) => weekday(words, day))
      const heads = Array.from({ length: parts }, (_, i) => (parts === 4 ? t(`reality.part.${PARTS[i]!}`) : i % 6 === 0 || i === 23 ? clock(words, i) : null))
      const [year, month, day] = most.day.split('-').map(Number) as [number, number, number]
      return whole(
        <Week label={t('reality.week', { top: topHour(words, result).text })} days={days} names={names} parts={heads} />,
        <b>{t('reality.brighter')}</b>,
        <Facts
          facts={[
            [t('reality.games', count(locale, most.games)), t('reality.fact.biggest', { day: date(locale, new Date(year, month - 1, day).getTime()), time: duration(words, most.seconds) })],
            longestRun > 1 && [t('reality.days', count(locale, longestRun)), t('reality.fact.run')],
            result.night > 0 && [t('reality.games', count(locale, result.night)), t('reality.fact.night')],
            [t('reality.days', count(locale, played)), t('reality.fact.played')],
          ]}
        />,
      )
    }
    case 'everything':
      return <Everything words={words} result={result} />
    case 'best':
      return <Best words={words} result={result} attempt={attempt} />
    case 'life': {
      const { life } = result
      const all = life?.seconds ?? time
      const square = squareOf(all)
      const counted = squaresOf(result.modes, square)
      const known = counted.reduce((before, { squares }) => before + squares, 0)
      const squares = Math.round(all / square)
      const rows = Math.max(SQUARES_HIGH / 2, Math.ceil(Math.sqrt(squares / 2.6)))
      const parts = [...counted.map(({ mode, squares: own }) => ({ key: mode as string, fill: colourOf(mode), squares: own })), { key: 'before', fill: '#3f4d33', squares: Math.max(0, squares - known) }]
      return whole(
        <Squares label={t('reality.life', { known: duration(words, time), all: duration(words, all, 1) })} parts={parts} rows={rows} zoom={life ? Math.min(6, Math.max(1.5, squares / Math.max(1, known))) : undefined} />,
        life ? (
          <>
            <b>{t('reality.before')}</b> {t('reality.guess', { points: n(life.points), minutes: n(Math.round(time / result.games / 60)) })}
          </>
        ) : (
          <b>{squareText(square)}</b>
        ),
        life && (
          <Facts
            facts={[
              [`≈ ${hours(words, life.seconds)}`, t('reality.fact.inAll')],
              [`≈ ${t('reality.games', count(locale, life.games))}`, t('reality.fact.since')],
              life.seconds > 2 * DAY && life.seconds < 365 * DAY && [t('reality.until', { day: inYear(words, life.seconds, false) }), t('reality.fact.clock')],
            ]}
          />
        ),
      )
    }
  }
}

const COUNTING = 900
/** The picture of the last chapter moves away first. spec: REAL-011.S4 */
const ZOOM = 3_200

/** Counts up once, and is there at once for who asks for less motion. spec: REAL-005.S4 */
function useCounted({ from, to }: Hero, runs: boolean, wait: number): number {
  const isStill = !runs || to === null || matchMedia('(prefers-reduced-motion: reduce)').matches
  const [share, setShare] = useState(isStill ? 1 : 0)
  useEffect(() => {
    if (isStill) return
    const begin = performance.now() + wait
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, Math.max(0, (now - begin) / COUNTING))
      setShare(1 - (1 - part) ** 3)
      if (part < 1) frame = requestAnimationFrame(step)
    })
    // A window that is not shown has no frames.
    const end = setTimeout(() => setShare(1), wait + COUNTING + 300)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(end)
    }
  }, [])
  return from + ((to ?? 0) - from) * share
}

interface Props {
  id: ChapterId
  result: RealityResult
  locale: string
  attempt: string
  /** It is opened for the first time. */
  fresh: boolean
  /** It was chosen on this page, so the keyboard and the screen reader go to its heading. */
  takesFocus: boolean
  foot: ReactNode
}

/** spec: REAL-005 */
export function Chapter({ id, result, locale, attempt, fresh: isFresh, takesFocus, foot }: Props) {
  const { t, i18n } = useTranslation()
  const words: Words = { t, locale, language: i18n.language }
  const [fresh] = useState(isFresh)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takesFocus) heading.current?.focus({ preventScroll: true })
  }, [])
  const hero = heroOf(words, id, result)
  const { before, big, small } = hero.show(useCounted(hero, fresh, id === 'life' && result.life ? ZOOM : 0))
  return (
    <article className="rc-chapter" data-chapter={id} data-fresh={fresh || undefined}>
      <header>
        <p className="rc-kicker">{t(`reality.kicker.${id}`)}</p>
        <h2 ref={heading} tabIndex={-1} aria-label={plain(hero.show(hero.to ?? 0))}>
          {before && <small>{before} </small>}
          {big}
          {small && <small> {small}</small>}
        </h2>
        <p className="joke">{sentence(words, id, result)}</p>
      </header>
      <Content words={words} id={id} result={result} attempt={attempt} />
      <footer>{foot}</footer>
    </article>
  )
}
