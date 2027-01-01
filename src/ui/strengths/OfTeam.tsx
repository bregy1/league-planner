import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { STRENGTH_MEASURES, type StrengthMeasure, type StrengthRow, type TeamStrengthRow } from '../../core/strengths'
import type { Team } from '../../core/team'
import { listed } from '../comparison/chosen'
import { opensPlayer } from '../comparison/openPlayers'
import { RoleSymbol } from '../RoleSymbol'
import { SortHeading, useSorting } from '../SortHeading'
import { count, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { Cell, Signs } from './Compared'
import { agrees, toneOf, valueOf, wordsFor } from './words'

interface Props {
  team: Team
  locale: string
  /** Opens the strengths of this player. `behind`: in a tab behind the page. */
  onPlayer(player: { id: string; name: string }, role: Role, behind: boolean): void
}

type Column = 'name' | 'games' | StrengthMeasure | 'first'
const rowOf = ({ measures }: TeamStrengthRow, measure: StrengthMeasure | null) => measures.find((row) => row?.measure === measure)
/** By the difference that is shown, and the last one by what it costs. A role that nobody plays stands at the end. */
const COLUMNS: Record<Column, (row: TeamStrengthRow) => number | string | null> = {
  name: ({ player }) => player?.name ?? null,
  games: ({ player, games }) => player && games,
  first: (row) => (row.first ? -rowOf(row, row.first)!.worth! : null),
  ...(Object.fromEntries(STRENGTH_MEASURES.map((measure) => [measure, (row: TeamStrengthRow) => rowOf(row, measure)?.gap ?? null])) as Record<StrengthMeasure, (row: TeamStrengthRow) => number | null>),
}

/** The five of a team, each against their own lane opponents. spec: SCOUT-050 */
export function OfTeam({ team, locale, onPlayer }: Props) {
  const { t, i18n } = useTranslation()
  const title = useId()
  // `team` is another one with every new answer of the page.
  const data = useAnswer(() => window.api.getTeamStrengths(team.id, []), [team])
  // It begins in the order of the roles. spec: SET-013.S1
  const { sorted, by } = useSorting(COLUMNS)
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
      {/* spec: SCOUT-050.S2, SCOUT-050.S3 */}
      <p className="sums">
        {shared.length === 0
          ? t(waiting > 0 ? 'strengths.team.shared.waiting' : 'strengths.team.shared.none')
          : [
              t(waiting > 0 ? 'strengths.team.shared.soFar' : 'strengths.team.shared'),
              shared.map(({ measure, players }) => t('strengths.team.shared.each', { name: t(`strengths.${measure}`), players: list(players) })).join(' · '),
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
            <SortHeading {...by} column="name" text={t('strengths.team.player')} rising />
            <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
            {STRENGTH_MEASURES.map((measure) => (
              <SortHeading key={measure} {...by} column={measure} text={t(`strengths.${measure}.short`)} meaning={t(`strengths.${measure}.meaning`)} />
            ))}
            <SortHeading {...by} column="first" text={last} className="last" />
          </tr>
        </thead>
        <tbody>
          {sorted(rows).map((row) => {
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
function ToDo({ row: { role, missing, waiting, measures, first }, locale }: { row: TeamStrengthRow; locale: string }): ReactNode {
  const { t } = useTranslation()
  if (missing > 0 && waiting > 0) return t('strengths.team.waiting')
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
