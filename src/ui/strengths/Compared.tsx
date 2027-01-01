import { useId, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { acrossChampions, gamesFor, STRENGTH_MEASURES, STRENGTH_RULE, type ComparedChampion, type StrengthMeasure, type StrengthRow, type StrengthsPage } from '../../core/strengths'
import type { Champion as ChampionData } from '../../core/types'
import { Champion } from '../Champion'
import { listed } from '../comparison/chosen'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting, type SortedBy } from '../SortHeading'
import { wholeNumber } from '../time'
import { agrees, toneOf, valueOf, type Words } from './words'

interface Props {
  page: Extract<StrengthsPage, { kind: 'numbers' }>
  title: string
  words: Words
  mark: ReactNode
  attempt: string
  locale: string
  measure: StrengthMeasure
  /** Also the champions with too few games for a verdict. spec: STAT-043.S5 */
  every: boolean
  onEvery(every: boolean): void
  onMeasure(measure: StrengthMeasure): void
  onChampion(champion: ChampionData): void
}

type Column = 'name' | 'games' | StrengthMeasure
/** By the difference that is shown. */
const byMeasure = Object.fromEntries(STRENGTH_MEASURES.map((measure) => [measure, ({ measures }: ComparedChampion) => measures.find((row) => row.measure === measure)?.gap ?? null])) as Record<StrengthMeasure, (row: ComparedChampion) => number | null>
const COLUMNS: Record<Column, (row: ComparedChampion) => number | string | null> = { name: ({ champion }) => champion.name, games: ({ games }) => games, ...byMeasure }

/** The measures by champion: a habit is there on each of them. spec: STAT-043 */
export function Compared({ page: { champions, measures, games }, title, words, mark, attempt, locale, measure, every, onEvery, onMeasure, onChampion }: Props) {
  const { t } = useTranslation()
  const heading = useId()
  const total = measures.find((row) => row.measure === measure)!
  const { sorted, by } = useSorting(COLUMNS, { column: 'games', descending: true })
  const enough = champions.filter((each) => each.games >= STRENGTH_RULE.games)
  const shown = every ? champions : enough
  const cells = (rows: StrengthRow[]) => rows.map((row) => <Cell key={row.measure} {...{ row, locale }} on={row.measure === measure} />)
  return (
    <section className="panel flush champs compared" aria-labelledby={heading}>
      <header>
        <h2 id={heading}>{title}</h2>
        {mark}
        <span className="hint">{words.rival}</span>
        {/* spec: STAT-043.S6, STAT-043.S7 */}
        {enough.length < champions.length && (
          <div className="choice" role="group" aria-label={t('strengths.champions.which')}>
            {[false, true].map((each) => (
              <button key={String(each)} type="button" aria-pressed={every === each} onClick={() => onEvery(each)}>
                {t(each ? 'strengths.champions.every' : 'strengths.champions.enough', { n: STRENGTH_RULE.games })}
              </button>
            ))}
          </div>
        )}
      </header>
      <p className="sums">
        <strong>{words.name(measure)}:</strong> <Across {...{ total, champions }} />
      </p>
      {/* spec: STAT-043.S4 */}
      <Scroll rows={shown.length} label={title} className="sideways">
        <table className="matrix">
          <colgroup>
            <col className="champ" />
            <col className="games" />
          </colgroup>
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
              <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
              {measures.map((row) => (
                <Heading key={row.measure} measure={row.measure} on={row.measure === measure} {...{ by, onMeasure }} />
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="all">
              <th scope="row">{t('strengths.champions.all')}</th>
              <td className="number">{wholeNumber(locale, games)}</td>
              {cells(measures)}
            </tr>
            {sorted(shown).map((each) => (
              <tr key={each.champion.id}>
                <th scope="row">
                  <Champion champion={each.champion} attempt={attempt} onOpen={onChampion} />
                </th>
                <td className="number">{wholeNumber(locale, each.games)}</td>
                {cells(each.measures)}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <p className="foot key">
        <Signs />
      </p>
    </section>
  )
}

/** What the signs and the colours in the cells stand for. */
export function Signs() {
  const { t } = useTranslation()
  return (
    <>
      <span>
        <i className="cell good">▲</i>
        {t('strengths.verdict.strength')}
      </span>
      <span>
        <i className="cell bad">▼</i>
        {t('strengths.verdict.weakness')}
      </span>
      <span>{t('strengths.key.grey')}</span>
    </>
  )
}

/** The name of a measure above its column. It sorts by it, and looks at it. spec: SET-013 */
function Heading({ measure, on, by, onMeasure }: { measure: StrengthMeasure; on: boolean; by: SortedBy<Column>; onMeasure(measure: StrengthMeasure): void }) {
  const { t } = useTranslation()
  const look =
    <Given extends unknown[]>(sort: (...given: Given) => void) =>
    (...given: Given) => {
      onMeasure(measure)
      sort(...given)
    }
  return <SortHeading {...by} onSort={look(by.onSort)} onBack={by.onBack && look(by.onBack)} column={measure} text={t(`strengths.${measure}.short`)} meaning={t(`strengths.${measure}.meaning`)} className={on ? 'on' : undefined} />
}

interface CellProps {
  row: StrengthRow
  /** In the chosen column. */
  on: boolean
  /** The one to work on first. */
  first?: boolean
  locale: string
}

/** From so far away on, in usual spreads, the colour is at its strongest. */
const STRONGEST = 0.6

/** The difference. With a verdict an arrow takes the place of the sign, so that the colour is never alone. spec: STAT-043.S1, STAT-043.S2 */
export function Cell({ row, on, first = false, locale }: CellProps) {
  const { t } = useTranslation()
  const { measure, mine, theirs, gap, distance, verdict } = row
  const name = t(`strengths.${measure}`)
  if (gap === null) return <td className={on ? 'on' : undefined}>{t('source.none')}</td>
  const clear = verdict === 'strength' || verdict === 'weakness'
  const value = (each: number | null, signed = false) => valueOf(t, locale, measure, each, signed)
  const strength = Math.round(14 + 40 * Math.min(1, Math.abs(distance!) / STRONGEST))
  return (
    <td
      className={[on && 'on', clear && 'clear', toneOf(verdict), first && 'workOn'].filter(Boolean).join(' ')}
      style={clear ? ({ '--strength': `${strength}%` } as CSSProperties) : undefined}
      title={`${t('strengths.cell', { name, mine: value(mine), theirs: value(theirs) })} ${t(`strengths.verdict.${verdict}`)}`}
    >
      {clear ? (
        <>
          <span className="said">{t(`strengths.verdict.${verdict}`)} </span>
          <span aria-hidden="true">{verdict === 'strength' ? '▲' : '▼'}</span>
          {agrees(row) && value(Math.abs(gap))}
        </>
      ) : (
        value(gap, true)
      )}
    </td>
  )
}

/** The chosen measure in one line: a habit, or a problem with some champions. */
function Across({ total, champions }: { total: StrengthRow } & Pick<StrengthsPage & { kind: 'numbers' }, 'champions'>) {
  const { t, i18n } = useTranslation()
  const { kind, on, notOn, open } = acrossChampions(total, champions)
  // spec: STAT-043.S8
  const games = gamesFor(total.measure)
  const list = (some: ChampionData[]) => listed(i18n.language, some.map(({ name }) => name))
  if (kind === 'none') return t('strengths.across.none', { n: games })
  if (kind === 'even') return t('strengths.across.even')
  if (on.length === 0) return t('strengths.across.nowhere')
  if (on.length > 1 && notOn.length + open.length === 0) return t('strengths.across.each', { n: games, names: list(on) })
  return [t('strengths.across.on', { names: list(on) }), notOn.length > 0 && t('strengths.across.not', { names: list(notOn) }), open.length > 0 && t('strengths.across.open', { names: list(open) })].filter(Boolean).join(', ')
}
