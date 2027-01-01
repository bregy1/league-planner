import { useId, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { gamesFor, STRENGTH_GROUPS, STRENGTH_MEASURES, STRENGTH_RULE, STRENGTHS, type StrengthMeasure, type StrengthRow, type StrengthsPage } from '../../core/strengths'
import { listed } from '../comparison/chosen'
import { decimal } from '../time'
import { Tip } from '../Tip'
import { toneOf, type Words } from './words'

/** So far from the middle the scale goes, in usual spreads. Few games have wide ranges. */
const reachOf = (games: number) => (games < 60 ? 1.1 : games < 120 ? 0.8 : 0.5)
/** The dot is a little wide, so that it stays inside. */
const EDGE = 0.94

interface Props {
  page: Extract<StrengthsPage, { kind: 'numbers' }>
  words: Words
  mark: ReactNode
  locale: string
  /** The one that is looked at, here and by champion. */
  measure: StrengthMeasure
  onMeasure(measure: StrengthMeasure): void
  /** "449 games as Mid" */
  counted: string
}

/** Every measure on one scale, with what it is worth. spec: STAT-040 */
export function Measures({ page: { measures, games }, words, mark, locale, measure, onMeasure, counted }: Props) {
  const { t, i18n } = useTranslation()
  const title = useId()
  const reach = reachOf(games)
  const at = (distance: number) => 50 + 50 * Math.max(-EDGE, Math.min(EDGE, distance / reach))
  const groups = STRENGTH_GROUPS.map((group) => ({ group, rows: measures.filter((row) => STRENGTHS[row.measure].group === group) })).filter(({ rows }) => rows.length > 0)
  const missing = words.notMeasured(STRENGTH_MEASURES)
  return (
    <section className="panel flush measures" aria-labelledby={title} style={{ '--band': `${(50 * STRENGTH_RULE.distance) / reach}%` } as CSSProperties}>
      <header>
        <h2 id={title}>{t('strengths.title')}</h2>
        {mark}
        <span className="hint">
          {words.rival}, {counted}
        </span>
      </header>
      {games >= STRENGTH_RULE.games && (
        <p className="sums">
          {groups.map(({ group, rows }) => (
            <span key={group}>
              {words.group(group)} <Side rows={rows} />
            </span>
          ))}
        </p>
      )}
      <table>
        <colgroup>
          <col className="group" />
          <col className="measure" />
          <col />
          <col className="value" />
          <col className="value" />
          <col className="worth" />
          <col className="verdict" />
        </colgroup>
        <thead>
          <tr>
            <td />
            <th scope="col">{t('strengths.measure')}</th>
            <th scope="col" className="ends">
              <span>{t('strengths.scale.behind')}</span>
              <span>{t('strengths.scale.even')}</span>
              <span>{t('strengths.scale.ahead')}</span>
            </th>
            <th scope="col" className="number">
              {words.you}
            </th>
            <th scope="col" className="number">
              {words.they}
            </th>
            <th scope="col" className="number">
              <Tip className="term" text={t('strengths.points.meaning')}>
                {t('strengths.points')}
              </Tip>
            </th>
            <th scope="col">
              <span className="said">{t('strengths.verdict')}</span>
            </th>
          </tr>
        </thead>
        {groups.map(({ group, rows }) => (
          <tbody key={group}>
            {rows.map((row, i) => (
              <tr key={row.measure} data-measure={row.measure} className={row.measure === measure ? 'on' : undefined} onClick={() => onMeasure(row.measure)}>
                {i === 0 && (
                  <th scope="rowgroup" rowSpan={rows.length} className="group">
                    {words.group(group)}
                  </th>
                )}
                <th scope="row" className="measure">
                  {/* The click goes on to the row. */}
                  <Tip className="pick" text={t(`strengths.${row.measure}.meaning`)} aria-pressed={row.measure === measure}>
                    {words.name(row.measure)}
                  </Tip>
                  {/* spec: STAT-040.S9 */}
                  {row.against === 'usual' && <small>{t('strengths.against.usual')}</small>}
                </th>
                <Plot {...{ row, at, words, locale }} />
                <td className="number">{words.value(row.measure, row.mine)}</td>
                <td className="number">{words.value(row.measure, row.theirs)}</td>
                <td className={`number ${toneOf(row.verdict)}`}>{row.worth === null ? t('source.none') : decimal(locale, row.worth, 1, true)}</td>
                <td className={`verdict ${toneOf(row.verdict)}`}>{t(`strengths.verdict.${row.verdict}`)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      <div className="foot">
        {missing.length > 0 && <p>{t('strengths.notMeasured', { role: words.role, measures: listed(i18n.language, missing, 'unit') })}</p>}
        <p className="key">
          <span>
            <i className="dot" />
            {t('strengths.key.average')}
          </span>
          <span>
            <i className="likely" />
            {t('strengths.key.range')}
          </span>
          <span>
            <i className="close" />
            {t('strengths.key.band')}
          </span>
        </p>
        <details>
          <summary>{t('strengths.how')}</summary>
          <p>{t('strengths.how.text', { n: STRENGTH_RULE.games, solo: gamesFor('soloKills') })}</p>
        </details>
      </div>
    </section>
  )
}

/** What the measures of a group say together. */
function Side({ rows }: { rows: StrengthRow[] }) {
  const { t } = useTranslation()
  const [up, down] = (['strength', 'weakness'] as const).map((verdict) => rows.some((row) => row.verdict === verdict))
  const side = up && down ? 'mixed' : up ? 'ahead' : down ? 'behind' : 'even'
  return <em className={{ mixed: '', ahead: 'good', behind: 'bad', even: '' }[side]}>{t(`strengths.side.${side}`)}</em>
}

interface PlotProps {
  row: StrengthRow
  /** The place on the scale, in percent. */
  at(distance: number): number
  words: Words
  locale: string
}

/** Where the difference lies, with its likely range. spec: STAT-040.S6 */
function Plot({ row: { measure, mine, theirs, distance, range, verdict }, at, words, locale }: PlotProps) {
  const { t } = useTranslation()
  if (distance === null) return <td className="line" />
  const n = (value: number) => decimal(locale, value, 2, true)
  const says = [
    t('strengths.plot', { name: words.name(measure), mine: words.value(measure, mine), theirs: words.value(measure, theirs), distance: n(distance) }),
    range && t('strengths.plot.range', { from: n(range[0]), to: n(range[1]) }),
  ]
  const text = says.filter(Boolean).join(' ')
  return (
    <td className={`line ${toneOf(verdict)}`}>
      <div role="img" aria-label={text} title={text}>
        {range && <i className="likely" style={{ left: `${at(range[0])}%`, width: `${at(range[1]) - at(range[0])}%` }} />}
        <i className="dot" style={{ left: `${at(distance)}%` }} />
      </div>
    </td>
  )
}
