import { useTranslation } from 'react-i18next'
import { valueOf, type GameDetail, type GamePlayer, type GameValue } from '../../core/game'
import { ROLES } from '../../core/match'
import { Champion } from '../Champion'
import { RoleSymbol } from '../RoleSymbol'
import { SortHeading, useSorting } from '../SortHeading'
import { decimal } from '../time'
import { showValue } from './shown'

/** In the order of the table. Score, role and name have columns of their own. spec: GAME-002 */
const COLUMNS = ['kp', 'gold', 'cs', 'damage', 'vision'] as const satisfies GameValue[]
/** In the score it is the kills. spec: GAME-002.S5 */
const MARKED = ['kills', ...COLUMNS] as const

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
  const text = (value: (typeof MARKED)[number], n: number | null) => showValue(t, locale, value, 'total', n)
  /** The highest number of all ten as it is shown, so that two that look the same are both marked. spec: GAME-002.S5, GAME-002.S6 */
  const highest = Object.fromEntries(
    MARKED.map((value) => {
      const most = Math.max(...game.players.map((player) => valueOf(game, player, value) ?? 0))
      return [value, most > 0 ? text(value, most) : null]
    }),
  )
  const most = Math.max(...game.players.map(({ numbers }) => numbers.gold ?? 0)) || 1
  const number = (player: GamePlayer, value: (typeof MARKED)[number]) => {
    const shown = text(value, valueOf(game, player, value))
    return shown === highest[value] ? (
      <mark className="gd-most" title={t('game.most')}>
        {shown}
      </mark>
    ) : (
      shown
    )
  }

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
        <span className="kda">
          {number(player, 'kills')}
          {[player.numbers.deaths, player.numbers.assists].map((n) => ` / ${decimal(locale, n ?? 0, 0)}`)}
        </span>
      </td>
      {COLUMNS.map((column) => (
        <td key={column} data-column={column} className="number">
          {column === 'gold' ? (
            // spec: GAME-002.S7
            <span className="gd-bar">
              <i style={{ width: `${(100 * (player.numbers.gold ?? 0)) / most}%` }} />
              <span>{number(player, column)}</span>
            </span>
          ) : (
            number(player, column)
          )}
        </td>
      ))}
    </tr>
  )
  const team = (players: GamePlayer[], own: boolean) => (
    <tbody>
      <tr className={`gd-team ${own ? 'gd-us' : 'gd-them'}`}>
        <th scope="rowgroup" colSpan={columns}>
          {t(own ? 'game.own' : 'game.enemy')}
          {game.won !== null && game.outcome === 'finished' && <span className={(game.won === me.side) === own ? 'gd-won' : 'gd-lost'}>{t((game.won === me.side) === own ? 'stat.win' : 'stat.loss')}</span>}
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
