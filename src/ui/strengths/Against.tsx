import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { rounded, type MetOpponent, type MetOpponents } from '../../core/strengths'
import type { Champion as ChampionData } from '../../core/types'
import { Portrait } from '../Champion'
import { SortHeading, useSorting } from '../SortHeading'
import { decimal, wholeNumber } from '../time'
import { Difference, Gold } from '../values'
import type { Words } from './words'

/** A bar over the whole half stands for at least so many points, so that small differences look small. */
const WIDEST = 12

interface Props {
  against: MetOpponents
  title: string
  words: Words
  mark: ReactNode
  attempt: string
  locale: string
  /** Opens the counter pick against this champion, in the role of the page. */
  onEnemy(champion: ChampionData): void
}

/** The lane opponents the player does worst and best against. spec: STAT-042 */
export function Against({ against: { winRate, met, worst, best }, title, words, mark, attempt, locale, onEnemy }: Props) {
  const { t } = useTranslation()
  const heading = useId()
  const widest = Math.max(WIDEST, ...[...worst, ...best].map(({ points }) => Math.abs(points)))
  /** In the order of the page until a heading is pressed. Each of the two lists stays together. spec: SET-013 */
  const { sorted, by } = useSorting<MetOpponent, 'name' | 'record' | 'points' | 'gold'>({
    name: ({ champion }) => champion.name,
    record: ({ wins, losses }) => wins / (wins + losses),
    points: ({ points }) => points,
    gold: ({ gold }) => gold,
  })
  const row = (each: MetOpponent) => <Row key={each.champion.id} {...each} {...{ widest, attempt, locale, onEnemy }} />
  return (
    <section className="panel flush foes against" aria-labelledby={heading}>
      <header>
        <h2 id={heading}>{title}</h2>
        {mark}
      </header>
      {worst.length + best.length === 0 ? (
        <p className="note">{met === 0 ? t('strengths.against.none') : t('strengths.against.nobody')}</p>
      ) : (
        <table>
          <colgroup>
            <col className="champ" />
            <col className="won" />
            <col />
            <col className="points" />
            <col className="gold" />
          </colgroup>
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('strengths.against.vs')} rising />
              <SortHeading {...by} column="record" text={t('strengths.against.record')} className="number" />
              <th scope="col" className="middle">
                {winRate !== null && words.average(t('stat.value.winRate', { n: decimal(locale, winRate, 0) }))}
              </th>
              <SortHeading {...by} column="points" text={t('strengths.against.points')} className="number" />
              <SortHeading {...by} column="gold" text={t('strengths.against.gold')} meaning={t('strengths.against.gold.meaning')} className="number" />
            </tr>
          </thead>
          <tbody>{sorted(worst).map(row)}</tbody>
          {best.length > 0 && (
            <tbody className="minor">
              <tr className="sub">
                <th colSpan={5} scope="rowgroup">
                  {t('strengths.against.best')}
                </th>
              </tr>
              {sorted(best).map(row)}
            </tbody>
          )}
        </table>
      )}
      <p className="foot">{t('strengths.against.how')}</p>
    </section>
  )
}

interface RowProps extends MetOpponent, Pick<Props, 'attempt' | 'locale' | 'onEnemy'> {
  widest: number
}

function Row({ champion, wins, losses, points, gold, widest, attempt, locale, onEnemy }: RowProps) {
  const { t } = useTranslation()
  return (
    <tr>
      <th scope="row">
        <button className="champion" type="button" title={t('strengths.against.open', { name: champion.name })} onClick={() => onEnemy(champion)}>
          <Portrait champion={champion} attempt={attempt} />
          <span>{champion.name}</span>
        </button>
      </th>
      <td className="number">
        {wholeNumber(locale, wins)}–{wholeNumber(locale, losses)}
      </td>
      <td className="diverge">
        <i className={points < 0 ? 'bad' : 'good'} style={{ width: `${(50 * Math.abs(points)) / widest}%` }} />
      </td>
      <td className="number">
        <Difference value={points} digits={0} locale={locale} />
      </td>
      <td className="number">
        {/* More digits would say more than so few games know. */}
        <Gold value={gold === null ? null : rounded(gold, -1)} t={t} locale={locale} />
      </td>
    </tr>
  )
}
