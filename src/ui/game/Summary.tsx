import { useTranslation } from 'react-i18next'
import { hasLanes, type GameDetail, type GamePlayer } from '../../core/game'
import { LEAD, lanesOfGame, type LaneOfGame } from '../../core/lanesOfGame'
import { Portrait } from '../Champion'
import { at, Rift, SPOTS } from '../lanes/Rift'
import { RoleDrawing } from '../RoleSymbol'
import { decimal, wholeNumber } from '../time'
import { NoMinutes } from './NoMinutes'
import type { MinutesOfGame } from './useMinutes'

interface Props {
  game: GameDetail
  me: GamePlayer
  minutes: MinutesOfGame
  attempt: string
  locale: string
}

const sideOf = ({ lead }: LaneOfGame) => (lead === 'even' ? '' : lead === 'ahead' || lead === 'farAhead' ? 'us' : 'them')
const isFar = ({ lead }: LaneOfGame) => lead === 'farAhead' || lead === 'farBehind'
/** How far up the lane our colour goes, in percent of it: at the limit of "far ahead" it is three quarters. */
const front = ({ lane, gold }: LaneOfGame) => Math.min(85, Math.max(15, 50 + (25 * gold) / LEAD[lane].far))

/** Kills and gold of both teams, and who won which lane. spec: GAME-007, GAME-008 */
export function Summary({ game, me, minutes, attempt, locale }: Props) {
  const { t } = useTranslation()
  const sums = (value: 'kills' | 'gold') =>
    [true, false].map((own) => game.players.filter(({ side }) => (side === me.side) === own).reduce<number | null>((sum, { numbers }) => (sum === null || numbers[value] === null ? null : sum + numbers[value]), 0))
  const line = (value: 'kills' | 'gold') => {
    const [mine, theirs] = sums(value)
    const known = mine !== null && theirs !== null && mine !== undefined && theirs !== undefined
    const number = (n: number | null | undefined) => (known ? wholeNumber(locale, n!) : t('source.none'))
    return (
      <div className="gd-total">
        <span className="gd-what">{t(value === 'gold' ? 'game.short.gold' : 'game.value.kills')}</span>
        <b className="mono gd-us">
          <span className="said">{t('game.own')}: </span>
          {number(mine)}
        </b>
        {known && mine + theirs > 0 ? (
          <span className="gd-split" aria-hidden="true">
            <i style={{ flexGrow: mine }} />
            <i style={{ flexGrow: theirs }} />
          </span>
        ) : (
          <span />
        )}
        <b className="mono gd-them">
          <span className="said">{t('game.enemy')}: </span>
          {number(theirs)}
        </b>
        <span className={`mono gd-gap ${known && mine !== theirs ? (mine > theirs ? 'gd-us' : 'gd-them') : ''}`}>{known && decimal(locale, mine - theirs, 0, true)}</span>
      </div>
    )
  }
  const found = minutes.course && lanesOfGame(game, me, minutes.course)
  const state = minutes.state === 'stored' ? (found ? 'stored' : 'gone') : minutes.state
  const signed = (n: number) => decimal(locale, n, 0, true)
  const spot = (player: GamePlayer) => (
    <span key={player.number} title={player.champion.name}>
      <Portrait champion={player.champion} attempt={attempt} />
    </span>
  )
  return (
    <section className={`gd-summary${found ? ' gd-withMap' : ''}`} aria-label={t('game.summary')}>
      <div className="gd-sums">
        {line('kills')}
        {line('gold')}
        {found ? (
          <table className="gd-lanes">
            <thead>
              <tr>
                <th colSpan={2}>{t('game.lanes', { n: found.minute })}</th>
                <th className="number">{t('game.short.gold')}</th>
                <th className="number">{t('game.short.cs')}</th>
                <th className="number">{t('game.lead.short.xp')}</th>
              </tr>
            </thead>
            <tbody>
              {found.lanes.map((lane) => (
                <tr key={lane.lane} className={sideOf(lane) && `gd-${sideOf(lane)}`}>
                  <th scope="row">{t(`role.${lane.lane}`)}</th>
                  <td>
                    <span className={`gd-lead${isFar(lane) ? ' gd-far' : ''}`}>{t(`game.lanes.${lane.lead}`)}</span>
                  </td>
                  <td className="number">{signed(lane.gold)}</td>
                  <td className="number">{signed(lane.cs)}</td>
                  <td className="number">{signed(lane.xp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          hasLanes(game) && state && state !== 'stored' && <NoMinutes state={state} again={minutes.again} />
        )}
      </div>
      {found && (
        // The same as in the table beside it, so it is only to look at.
        <div className="laneMap" aria-hidden="true">
          <Rift lanes={found.lanes.map((lane) => ({ lane: lane.lane, up: front(lane) }))} us={t('game.base.own')} them={t('game.base.enemy')}>
            {found.lanes.map((lane) => (
              <div key={lane.lane}>
                <div className="at" style={at(SPOTS[lane.lane].us)}>
                  <div className="spot us">
                    {lane.lane === 'JUNGLE' && <RoleDrawing role="JUNGLE" />}
                    {lane.mine.map(spot)}
                  </div>
                </div>
                <div className="at" style={at(SPOTS[lane.lane].them)}>
                  <div className="spot them">
                    {lane.lane === 'JUNGLE' && <RoleDrawing role="JUNGLE" />}
                    {lane.theirs.map(spot)}
                  </div>
                </div>
                <div className="at" style={at(SPOTS[lane.lane].call)}>
                  <span className={`call ${sideOf(lane)}${isFar(lane) ? ' gd-far' : ''}`}>{signed(lane.gold)}</span>
                </div>
              </div>
            ))}
          </Rift>
        </div>
      )}
    </section>
  )
}
