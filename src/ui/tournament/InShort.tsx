import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { ENOUGH, percent, USUAL, type Summary, type TournamentStats } from '../../core/tournament'
import { count, decimal, wholeNumber } from '../time'
import { gamesIn, listed, percentText, type Column } from './words'

interface Said {
  /** Pale: it is nothing that a team is known for. */
  weak: boolean
  word: string
  why: string
}
type Words = (t: TFunction, locale: string, language: string, stats: TournamentStats, summary: Summary) => Said

const lanes: Words = (t, locale, language, { lanes, known }, { lanes: clear }) => {
  const n = (value: number) => wholeNumber(locale, value)
  if (clear === null) return { weak: true, word: t('tn.word.unknown'), why: t('tn.why.minutes', count(locale, known)) }
  const why = (some: typeof lanes) => some.map((row) => t('tn.why.lane', { lane: t(`role.${row.lane}`), n: n(row.ahead), all: n(gamesIn(row)) })).join(', ')
  if (clear.length > 0) {
    const rows = clear.map((lane) => lanes.find((row) => row.lane === lane)!)
    return { weak: false, word: listed(language, clear.map((lane) => t(`role.${lane}`))), why: why(rows) }
  }
  const often = lanes.reduce((best, row) => (percent(row.ahead, gamesIn(row)) > percent(best.ahead, gamesIn(best)) ? row : best))
  return { weak: true, word: t('tn.word.noLane'), why: t('tn.why.noLane', { lane: why([often]) }) }
}

const plays: Words = (t, locale, language, { objectives }, { plays: clear }) => {
  if (clear === null) return { weak: true, word: t('tn.word.unknown'), why: t('tn.why.objectives') }
  const shown = objectives.filter(({ objective, all }) => all > 0 && (objective === 'dragon' || objective === 'horde' || clear.includes(objective)))
  return {
    weak: clear.length === 0,
    word: clear.length > 0 ? listed(language, clear.map((objective) => t(`tn.objective.${objective}`))) : t('tn.word.noObjective'),
    why: shown.map(({ objective, taken, all }) => t(`tn.why.${objective}`, { share: percentText(t, locale, percent(taken, all)) })).join(', '),
  }
}

const split: Words = (t, locale, _, { split: { of } }, { split: found }) => {
  if (!found) return { weak: true, word: t('tn.word.unknown'), why: t('tn.why.turrets') }
  const { word, row } = found
  return {
    weak: word !== 'yes',
    word: t(`tn.split.${word}`, { role: t(`role.${row.role}`) }),
    why: t('tn.why.split', { role: t(`role.${row.role}`), n: wholeNumber(locale, row.games), all: wholeNumber(locale, of), usual: percentText(t, locale, USUAL.alone[row.role]) }),
  }
}

const carry: Words = (t, locale, _, { carry: { of, any } }, { carry: found }) => {
  if (!found) return { weak: true, word: t('tn.word.unknown'), why: t('tn.why.damage') }
  const { word, row } = found
  const all = wholeNumber(locale, of)
  return {
    weak: word === 'none',
    word: t(`tn.carry.${word}`, { role: t(`tn.role.${row.role}`) }),
    why:
      word === 'none'
        ? t('tn.why.spread', { n: wholeNumber(locale, any), all })
        : t('tn.why.carry', { n: wholeNumber(locale, row.games), all, share: percentText(t, locale, row.damage), usual: percentText(t, locale, USUAL.damage[row.role]) }),
  }
}

const wins: Words = (t, locale, _, { at15, length }, { wins: how }) => {
  if (how === null) return { weak: true, word: t('tn.word.unknown'), why: t('tn.why.wins') }
  const n = (value: number) => wholeNumber(locale, value)
  const [one, two] = how === 'scaling' ? [length.long, length.short] : [at15.ahead, at15.behind]
  return {
    weak: how === 'open',
    word: t(`tn.wins.${how}`),
    why: t(how === 'scaling' ? 'tn.why.scaling' : 'tn.why.lead', { won: n(one.won), all: n(one.games), otherWon: n(two.won), otherAll: n(two.games) }),
  }
}

const ROWS: [string, Words][] = [['lanes', lanes], ['plays', plays], ['split', split], ['carry', carry], ['wins', wins]]

/** How a team plays, in one breath. spec: SCOUT-055 */
export function InShort({ team: { name, look, stats, summary, own }, locale }: { team: Column; locale: string }) {
  const { t, i18n } = useTranslation()
  const { games, won, seconds } = stats
  const context = own ? 'own' : undefined
  return (
    <section className={`tn-team tn-${look}`} aria-label={name}>
      <header>
        <h2>{name}</h2>
        {games > 0 && <small>{t('tn.games', { ...count(locale, games), won: wholeNumber(locale, won), minutes: decimal(locale, seconds / 60, 0) })}</small>}
      </header>
      {games === 0 ? (
        <p>{t('tn.none', { context })}</p>
      ) : summary === null ? (
        <p className="tn-few">{t('tn.few', { context, enough: ENOUGH })}</p>
      ) : (
        <dl>
          {ROWS.map(([row, words]) => {
            const { weak, word, why } = words(t, locale, i18n.language, stats, summary)
            return (
              <div key={row} data-row={row} className={weak ? 'tn-weak' : undefined}>
                <dt>{t(`tn.short.${row}`)}</dt>
                <dd>
                  <b>{word}</b>
                  <small>{why}</small>
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </section>
  )
}
