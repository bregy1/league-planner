import { useTranslation } from 'react-i18next'
import { valueOf, type GameDetail, type GamePlayer, type GameValue } from '../../core/game'
import { ROLES } from '../../core/match'
import { Champion } from '../Champion'
import { RoleSymbol } from '../RoleSymbol'
import { SortHeading, useSorting } from '../SortHeading'
import { ScoreLine } from '../values'
import { showValue } from './shown'

/** In the order of the table. Score, role and name have columns of their own. spec: GAME-002 */
const COLUMNS = ['kp', 'gold', 'cs', 'damage', 'perGold', 'turrets', 'taken', 'vision'] as const satisfies GameValue[]

interface Props {
  game: GameDetail
  me: GamePlayer
  attempt: string
  locale: string
}

/** spec: GAME-002 */
export function TeamsTable({ game, me, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting<GamePlayer, 'role' | 'champion' | 'name' | 'score' | (typeof COLUMNS)[number]>({
    role: ({ role }) => role && ROLES.indexOf(role),
    champion: ({ champion }) => champion.name,
    name: ({ name }) => name,
    score: ({ numbers }) => numbers.kills,
    ...(Object.fromEntries(COLUMNS.map((column) => [column, (player: GamePlayer) => valueOf(game, player, column)])) as Record<
      (typeof COLUMNS)[number],
      (player: GamePlayer) => number | null
    >),
  })
  const lane = ({ role }: GamePlayer) => (role ? ROLES.indexOf(role) : ROLES.length)
  const isOurs = ({ side }: GamePlayer) => side === me.side
  const [ours, theirs] = [true, false].map((own) => game.players.filter((player) => isOurs(player) === own).toSorted((a, b) => lane(a) - lane(b))) as [GamePlayer[], GamePlayer[]]
  const hasNames = game.players.some(({ name }) => name !== null)
  const columns = COLUMNS.length + (hasNames ? 4 : 3)

  const row = (player: GamePlayer, withTeam: boolean) => (
    <tr key={player.number} className={`${isOurs(player) ? 'gd-us' : 'gd-them'}${player === me ? ' gd-me' : ''}`}>
      <td data-column="role">{player.role ? <RoleSymbol role={player.role} /> : t('source.none')}</td>
      <td data-column="champion">
        <Champion champion={player.champion} attempt={attempt} />
        {withTeam && <span className="said">{t(isOurs(player) ? 'game.own' : 'game.enemy')}</span>}
      </td>
      {hasNames && (
        <td data-column="name" className="gd-name" title={player.name ?? undefined}>
          {player.name ?? t('source.none')}
        </td>
      )}
      <td data-column="score" className="number score">
        <ScoreLine score={{ kills: player.numbers.kills ?? 0, deaths: player.numbers.deaths ?? 0, assists: player.numbers.assists ?? 0 }} locale={locale} />
      </td>
      {COLUMNS.map((column) => (
        <td key={column} data-column={column} className="number">
          {showValue(t, locale, column, 'total', valueOf(game, player, column))}
        </td>
      ))}
    </tr>
  )
  const team = (players: GamePlayer[], own: boolean) => (
    <tbody>
      <tr className={`gd-team ${own ? 'gd-us' : 'gd-them'}`}>
        <th scope="rowgroup" colSpan={columns}>
          {t(own ? 'game.own' : 'game.enemy')}
          {game.won !== null && game.outcome === 'finished' && <span> · {t((game.won === me.side) === own ? 'stat.win' : 'stat.loss')}</span>}
        </th>
      </tr>
      {players.map((player) => row(player, false))}
    </tbody>
  )
  return (
    <section className="panel flush gd-teams" aria-label={t('game.view.teams')}>
      <table className="games">
        <thead>
          <tr>
            <SortHeading {...by} column="role" text={t('stat.recent.role')} rising />
            <SortHeading {...by} column="champion" text={t('stat.recent.champion')} rising />
            {hasNames && <SortHeading {...by} column="name" text={t('game.name')} rising />}
            <SortHeading {...by} column="score" text={t('stat.recent.score')} className="number" />
            {COLUMNS.map((column) => (
              <SortHeading key={column} {...by} column={column} text={t(`game.short.${column}`)} meaning={t(`game.value.${column}`)} className="number" />
            ))}
          </tr>
        </thead>
        {by.sorting ? (
          <tbody>{sorted([...ours, ...theirs]).map((player) => row(player, true))}</tbody>
        ) : (
          <>
            {team(ours, true)}
            {team(theirs, false)}
          </>
        )}
      </table>
    </section>
  )
}
