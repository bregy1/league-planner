import { useTranslation } from 'react-i18next'
import type { AnalysisPage, BringsRow } from '../../core/analysis'
import { called } from '../comparison/chosen'
import { RoleSymbol } from '../RoleSymbol'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'
import { lookOf, useTeamWords } from './words'

/** How many players of each team usually bring something, around one axis. spec: SCOUT-028 */
export function BringsBox({ page, rows, locale }: { page: AnalysisPage; rows: BringsRow[]; locale: string }) {
  const { t, i18n } = useTranslation()
  const words = useTeamWords(page.teams)
  const isAlone = page.teams.length === 1
  const names = (who: BringsRow['who'][number]) => new Intl.ListFormat(i18n.language).format(who.map((each) => called(t, each)))
  const marks = (who: BringsRow['who'][number], team: number, label: string) => {
    // spec: SCOUT-028.S5
    if (who.length === 0) return <span className="dim">{t(page.teams[team]!.enough ? 'brings.nobody' : 'brings.unknown')}</span>
    return (
      <Tip className={`brought ${lookOf(page.teams, team)}`} label={`${label}: ${wholeNumber(locale, who.length)}, ${names(who)}`} text={names(who)}>
        <b>{wholeNumber(locale, who.length)}</b>
        {who.map(({ id, role }) => (
          <i key={id}>
            <RoleSymbol role={role} />
          </i>
        ))}
      </Tip>
    )
  }
  return (
    <section className="an-box" aria-label={t(isAlone ? 'brings.title.alone' : 'brings.title')}>
      <header>
        <h2>{t(isAlone ? 'brings.title.alone' : 'brings.title')}</h2>
        <small>{t('brings.about')}</small>
      </header>
      <table className="an-brings" data-alone={isAlone || undefined}>
        <thead>
          <tr>
            {!isAlone && <th scope="col">{words[0]!.name}</th>}
            <td />
            <th scope="col">{words.at(-1)!.name}</th>
            {!isAlone && <th scope="col">{t('brings.follows')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ trait, who, leads }) => {
            const label = t(`brings.${trait}`)
            return (
              <tr key={trait} data-trait={trait}>
                {!isAlone && <td className="left">{marks(who[0]!, 0, label)}</td>}
                <th scope="row">{label}</th>
                <td className="right">{marks(who.at(-1)!, who.length - 1, label)}</td>
                {/* spec: SCOUT-028.S3 */}
                {!isAlone && (
                  <td className="say">
                    {leads !== null && t(`brings.say.${trait}`, { Lead: words[leads]!.start, other: words[1 - leads]!.object })}
                    {leads === 1 && page.teams[0]!.own && ` ${t(`brings.care.${trait}`)}`}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
