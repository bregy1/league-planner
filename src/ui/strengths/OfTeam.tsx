import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { STRENGTH_MEASURES, type StrengthRow, type TeamStrengthRow } from '../../core/strengths'
import type { Team } from '../../core/team'
import { listed } from '../comparison/chosen'
import { opensPlayer } from '../comparison/openPlayers'
import { RoleSymbol } from '../RoleSymbol'
import { count, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useAnswer } from '../useAnswer'
import { Cell, Signs } from './Compared'
import { agrees, toneOf, valueOf, wordsFor } from './words'

interface Props {
  team: Team
  locale: string
  /** Opens the strengths of this player. `behind`: in a tab behind the page. */
  onPlayer(player: { id: string; name: string }, role: Role, behind: boolean): void
}

/** The five of a team, each against their own lane opponents. spec: SCOUT-050 */
export function OfTeam({ team, locale, onPlayer }: Props) {
  const { t, i18n } = useTranslation()
  const title = useId()
  // `team` is another one with every new answer of the page.
  const data = useAnswer(() => window.api.getTeamStrengths(team.id, []), [team])
  if (!data) return null
  const { rows, shared, waiting } = data
  /** spec: SCOUT-050.S6 */
  const last = t(team.kind === 'own' ? 'strengths.team.first' : 'strengths.team.weakSpot')
  const nameOf = (id: string) => rows.find(({ player }) => player?.id === id)!.player!.name
  const list = (ids: string[]) => listed(i18n.language, ids.map(nameOf))
  return (
    <section className="panel flush squad" aria-labelledby={title}>
      <header>
        <h3 id={title}>{t('strengths.team')}</h3>
        <span className="hint">{t('strengths.team.rival')}</span>
        {/* spec: STAT-040.S10 */}
        {waiting > 0 && <span className="hint">{t('strengths.waiting', count(locale, waiting))}</span>}
      </header>
      {/* spec: SCOUT-050.S2 */}
      <p className="sums">
        {shared.length === 0
          ? t('strengths.team.shared.none')
          : [
              t('strengths.team.shared'),
              shared
                .slice(0, MOST_SHARED)
                .map(({ measure, players }) => t('strengths.team.shared.each', { name: t(`strengths.${measure}`), players: list(players) }))
                .join(' · '),
            ].join(' ')}
      </p>
      <table className="matrix">
        <colgroup>
          <col className="player" />
          <col className="games" />
          <col span={STRENGTH_MEASURES.length} />
          <col className="last" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{t('strengths.team.player')}</th>
            <th scope="col" className="number">
              {t('stat.games')}
            </th>
            {STRENGTH_MEASURES.map((measure) => (
              <th key={measure} scope="col">
                <Tip className="pick" text={t(`strengths.${measure}.meaning`)}>
                  {t(`strengths.${measure}.short`)}
                </Tip>
              </th>
            ))}
            <th scope="col" className="last">
              {last}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const { role, player, games, measures, first } = row
            const says = player && <ToDo {...{ row, locale }} />
            return (
              <tr key={role}>
                <th scope="row">
                  <div>
                    <RoleSymbol role={role} />
                    {player ? (
                      <span>
                        {/* spec: SCOUT-050.S5 */}
                        <button type="button" className="name" {...opensPlayer((behind) => onPlayer(player, role, behind))}>
                          {player.name}
                        </button>
                        {/* In a narrow window in place of the last column. */}
                        <small>
                          {first && `${last}: `}
                          {says}
                        </small>
                      </span>
                    ) : (
                      <span className="hint">{t('teams.card.nobody', { role: t(`role.${role}`) })}</span>
                    )}
                  </div>
                </th>
                <td className="number">{wholeNumber(locale, games)}</td>
                {measures.map((each, i) => (each ? <Cell key={i} row={each} on={false} first={each.measure === first} locale={locale} /> : <NotMeasured key={i} role={role} />))}
                <td className="last">{says}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="foot key">
        <Signs />
        <span>
          <i className="cell workOn" />
          {last}
        </span>
        <span>{t('strengths.team.key')}</span>
      </p>
    </section>
  )
}

/** So many measures are named in the line above the table. */
const MOST_SHARED = 3

/** spec: SCOUT-050.S4 */
function NotMeasured({ role }: { role: Role }) {
  const { t } = useTranslation()
  const text = t('strengths.team.notMeasured', { role: t(`role.${role}`) })
  return (
    <td title={text}>
      <span aria-hidden="true">·</span>
      <span className="said">{text}</span>
    </td>
  )
}

/** What to work on first, or why there is nothing. spec: SCOUT-050.S1, SCOUT-050.S3 */
function ToDo({ row: { role, missing, measures, first }, locale }: { row: TeamStrengthRow; locale: string }): ReactNode {
  const { t } = useTranslation()
  if (missing > 0) return t('strengths.team.missing', count(locale, missing))
  const found = measures.find((row): row is StrengthRow => row !== null && row.measure === first)
  if (!found) return t('strengths.team.nothing')
  return (
    <>
      <b>{wordsFor(t, locale, role, true).name(found.measure)}</b>{' '}
      {agrees(found) && (
        <span className={`mono ${toneOf(found.verdict)}`}>
          <span aria-hidden="true">▼</span>
          {valueOf(t, locale, found.measure, Math.abs(found.gap!))}
        </span>
      )}
    </>
  )
}
