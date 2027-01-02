import { useTranslation } from 'react-i18next'
import { hasLanes, type GameDetail, type GamePlayer } from '../../core/game'
import { ROLES } from '../../core/match'
import { Portrait } from '../Champion'
import { RoleDrawing } from '../RoleSymbol'
import { decimal } from '../time'

interface Props {
  game: GameDetail
  me: GamePlayer
  attempt: string
  locale: string
}

/** Won or lost, and all ten, beside every view. spec: GAME-007.S3, GAME-009 */
export function Lineup({ game, me, attempt, locale }: Props) {
  const { t } = useTranslation()
  const [mine, theirs] = [true, false].map((own) => game.players.filter(({ side }) => (side === me.side) === own)) as [GamePlayer[], GamePlayer[]]
  const lanes = hasLanes(game)
  const pairs = lanes
    ? ROLES.map((role) => ({ role, pair: [mine, theirs].map((team) => team.find((player) => player.role === role)) }))
    : Array.from({ length: Math.max(mine.length, theirs.length) }, (_, i) => ({ role: null, pair: [mine[i], theirs[i]] }))
  const won = game.won === me.side
  const isOver = game.outcome === 'finished'

  const one = (player: GamePlayer | undefined, own: boolean) => {
    if (!player) return <span />
    const { kills, deaths, assists, gold } = player.numbers
    return (
      <span className={`gd-one ${own ? 'gd-us' : 'gd-them'}${player === me ? ' gd-me' : ''}`} title={player.champion.name}>
        <Portrait champion={player.champion} attempt={attempt} />
        <span className="said">{player.champion.name}</span>
        <b className="mono">{[kills, deaths, assists].join('/')}</b>
        <small className="mono">{gold === null ? t('source.none') : t('game.thousand', { n: decimal(locale, gold / 1_000, 1) })}</small>
      </span>
    )
  }
  return (
    <section className="gd-lineup" aria-label={t('game.lineup')}>
      <p className={`gd-result ${isOver ? (won ? 'gd-won' : 'gd-lost') : ''}`}>{t(isOver ? (won ? 'stat.win' : 'stat.loss') : `game.${game.outcome}`)}</p>
      <ul>
        {pairs.map(({ role, pair: [own, other] }, i) => (
          <li key={role ?? i}>
            {one(own, true)}
            {role ? (
              <span className="gd-role" title={t(`role.${role}`)}>
                <RoleDrawing role={role} />
                <span className="said">{t(`role.${role}`)}</span>
              </span>
            ) : (
              <span />
            )}
            {one(other, false)}
          </li>
        ))}
      </ul>
    </section>
  )
}
