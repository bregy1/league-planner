import { useTranslation } from 'react-i18next'
import type { AnalysisPage } from '../../core/analysis'
import { wholeNumber } from '../time'
import { Card } from './Card'
import { Filled, lookOf, Name, Names, useTeamWords, type OpenWho } from './words'

interface Props {
  page: AnalysisPage
  alone: NonNullable<AnalysisPage['alone']>
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** One team without another one beside it: what most of it brings, and what is missing. spec: SCOUT-028.S6 */
export function Alone({ page, alone, onOpen, attempt, locale }: Props) {
  const { t } = useTranslation()
  const [words] = useTeamWords(page.teams)
  const { most, nobody, thin } = alone
  const { own, pool } = page.teams[0]!
  const [best, ...others] = most ?? []
  const [gap, ...gaps] = nobody ?? []
  const missing = gap ? t(`alone.nobody.${gap}`) : thin.length > 0 ? t('alone.thin.title', { count: thin.length, n: wholeNumber(locale, thin.length) }) : nobody && t('alone.nobody.none')
  /** The best known champion of the one it is about, or else of the first one. */
  const bestOf = (role: string | undefined) => pool.find((each) => each.role === role)?.champions.find(({ held }) => !held)?.champion
  const face = bestOf(best?.who[0]?.role) ?? pool.flatMap(({ role }) => bestOf(role) ?? [])[0] ?? null
  return (
    <div className="an-plans">
      {most === null ? (
        <section className="an-note">
          <h2>{t('alone.few')}</h2>
          <p>{t('alone.few.text')}</p>
        </section>
      ) : (
        <Card look={lookOf(page.teams, 0)} about={own ? t('alone.most.own') : t('alone.most', { name: words!.name })} title={t(best ? `alone.most.${best.trait}` : 'alone.most.none')} face={face} attempt={attempt}>
          {!best && <p>{t('alone.most.none.text')}</p>}
          <ul>
            {[best, ...others].flatMap((row) =>
              row ? (
                <li key={row.trait}>
                  <Filled text={t(`plan.reason.can.${row.trait}`, { count: row.who.length })} parts={{ who: <Names who={row.who} team={0} at={`most-${row.trait}`} onOpen={onOpen} look={lookOf(page.teams, 0)} /> }} />
                </li>
              ) : (
                []
              ),
            )}
          </ul>
        </Card>
      )}
      {missing && (
        <Card look="plain" about={t('alone.missing')} title={missing} face={null} attempt={attempt}>
          <ul>
            {gaps.map((trait) => (
              <li key={trait} className="care">
                {t(`alone.nobody.${trait}`)}
              </li>
            ))}
            {thin.map(({ who, known }) => (
              <li key={who.id} className="care">
                <Filled text={t('alone.thin', { count: known, n: wholeNumber(locale, known) })} parts={{ who: <Name who={who} team={0} at="thin" onOpen={onOpen} look={lookOf(page.teams, 0)} /> }} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
