import { useTranslation } from 'react-i18next'
import type { AnalysisPage, LaneEdge } from '../../core/analysis'
import { Portrait } from '../Champion'
import { PlayerSmurfLabel } from '../Smurf'
import { decimal } from '../time'
import { lookOf, Name, useTeamWords, type OpenWho } from './words'

/** So many points fill half of the bar. */
const FULL = 8

interface Props {
  page: AnalysisPage
  edges: LaneEdge[]
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** Who is ahead in which lane, before anybody has picked. spec: SCOUT-027 */
export function Lanes({ page, edges, onOpen, attempt, locale }: Props) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const wordOf = ({ word }: LaneEdge) => (word === null ? t('lanes.unknown') : word === 'even' ? t('lanes.even') : t('lanes.ahead', { Team: words[word === 'ahead' ? 0 : 1]!.start }))
  return (
    <section className="an-box" aria-label={t('lanes.title')}>
      <header>
        <h2>{t('lanes.title')}</h2>
        <small>{t('lanes.about')}</small>
      </header>
      <div className="an-lanes">
        {edges.map((edge) => {
          const { role, points: ahead, advice, best, onlyBad } = edge
          return (
            <section key={role} className="an-lane" data-role={role} data-advice={advice ?? undefined}>
              <h3>
                {t(`role.${role}`)}
                {advice && <b> · {t(`lanes.${advice}`)}</b>}
              </h3>
              <p className="word">
                {wordOf(edge)} <small>{ahead === null ? t(onlyBad ? 'lanes.unknown.onlyBad' : 'lanes.unknown.text') : t('lanes.points', { n: decimal(locale, Math.abs(ahead), 1) })}</small>
              </p>
              <div className="scale" aria-hidden="true">
                {/* Its side and its colour are those of the team that is ahead. */}
                {ahead !== null && <i className={lookOf(page.teams, ahead > 0 ? 0 : 1)} data-of={ahead > 0 ? 'first' : 'second'} style={{ width: `${Math.min(50, (50 * Math.abs(ahead)) / FULL)}%` }} />}
              </div>
              {([0, 1] as const).map((team) => {
                const { player, smurf } = page.teams[team]!.pool.find((each) => each.role === role)!
                const champion = best[team]
                return (
                  <p key={team} className={`an-of ${lookOf(page.teams, team)}`}>
                    {champion ? <Portrait champion={champion} attempt={attempt} /> : <span className="portrait" />}
                    <span>
                      {/* Else only the order and the colour say whose player it is. */}
                      <span className="said">{words[team]!.name}: </span>
                      {player ? <Name who={{ ...player, role }} team={team} at={`lane${team}`} onOpen={onOpen} /> : t('comparison.nobody')}
                      <PlayerSmurfLabel smurf={smurf} />
                      <small>{champion?.name ?? t('source.none')}</small>
                    </span>
                  </p>
                )
              })}
            </section>
          )
        })}
      </div>
    </section>
  )
}
