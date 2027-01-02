import { useTranslation } from 'react-i18next'
import { callOf, type LaneCall, type LiveEnemy, type LiveGame, type LivePlayer } from '../../core/live'
import type { Role } from '../../core/match'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { Note } from '../MatchupDetail'
import { wholeNumber } from '../time'
import type { Entries } from '../useEntries'
import { Gold, Points, show } from '../values'

const COLOURS = { won: 'win', even: '', lost: 'lose' }

interface Props {
  game: LiveGame
  me: LivePlayer
  enemies: LiveEnemy[]
  entries: Entries
  onSwap(first: number, second: number): void
  /** Opens the counter pick against this champion. spec: LIVE-004.S4 */
  onCounter(role: Role, enemy: number): void
  attempt: string
  locale: string
}

/** My lane: what to do, then the numbers, and my note beside them. spec: LIVE-004 */
export function MyLane({ game, me, enemies, entries, onSwap, onCounter, attempt, locale }: Props) {
  const { t } = useTranslation()
  const first = enemies[0]!
  const isTwo = enemies.length > 1
  const pictured = (champion: Champion) => <Portrait champion={champion} attempt={attempt} />
  const opens = ({ champion, role }: LiveEnemy, pair: boolean) => (
    <button
      className="lv-match"
      type="button"
      title={t('liveGame.toCounter', { name: champion.name, role: t(`role.${role}`) })}
      aria-label={t('liveGame.toCounter', { name: champion.name, role: t(`role.${role}`) })}
      onClick={() => onCounter(role, champion.id)}
    >
      {pair && (
        <>
          {pictured(me.champion)}
          {me.champion.name}
          <span>{t('liveGame.into')}</span>
        </>
      )}
      {pictured(champion)}
      {champion.name}
      <b aria-hidden="true">›</b>
    </button>
  )
  // spec: LIVE-004.S6
  const lane = game.players.find((player) => player.side !== me.side && player.lane?.role === first.role)
  const rival = lane?.lane?.other ? game.players.find((player) => player.side === lane.side && player.lane?.role === lane.lane!.other) : undefined
  const does = calling(t, first, me.lane!.role)
  const call = rival ? t('liveGame.if', { name: first.champion.name, call: does }) : does
  const swaps = (text: string) =>
    rival && (
      <button type="button" title={t('liveGame.rival', { name: rival.champion.name })} onClick={() => onSwap(lane!.number, rival.number)}>
        {text}
      </button>
    )
  const record = ({ row: { wins, losses } }: LiveEnemy) =>
    wins + losses > 0 ? (
      <>
        {t('liveGame.of', { n: wholeNumber(locale, wins), all: wholeNumber(locale, wins + losses) })} <small>{t('liveGame.won')}</small>
      </>
    ) : (
      <span className="dim">{wholeNumber(locale, 0)}</span>
    )
  const hasMatchup = first.call.matchup !== null
  return (
    <section className="lv-lane" aria-label={t('liveGame.lane')}>
      <div className={`lv-call lv-glass ${COLOURS[first.call.lane ?? 'even']}`}>
        <div className="lv-pair">
          <h2 className={isTwo && rival ? 'said' : undefined}>{t('liveGame.lane')}</h2>
          {isTwo ? (
            <>
              {!rival && pictured(me.champion)}
              <p className={rival ? 'lv-say lv-if' : 'lv-say'}>{call}</p>
              {rival && swaps(t('liveGame.rival.short', { name: rival.champion.name }))}
            </>
          ) : (
            <>
              {opens(first, true)}
              <Verdict of={first.call.matchup} />
              {rival && swaps(t('liveGame.rival', { name: rival.champion.name }))}
            </>
          )}
        </div>
        {isTwo ? (
          <table className="lv-two">
            <thead>
              <tr>
                <th scope="col">{t('liveGame.pair', { name: me.champion.name })}</th>
                <th scope="col">{t('counter.matchup')}</th>
                <th scope="col" className="number">
                  {t('counter.expect')}
                </th>
                <th scope="col" className="number">
                  {t('liveGame.points')}
                </th>
                <th scope="col" className="number">
                  {t('stat.gold')}
                </th>
                <th scope="col" className="number">
                  {t('counter.games')}
                </th>
              </tr>
            </thead>
            <tbody>
              {enemies.map((enemy) => (
                <tr key={enemy.role}>
                  <th scope="row">{opens(enemy, false)}</th>
                  <td>{enemy.call.matchup ? <Verdict of={enemy.call.matchup} /> : t('source.none')}</td>
                  <td className="number">{show(t, locale, 'winRate', enemy.call.matchup ? enemy.row.total : null)}</td>
                  <td className="number">
                    <Points value={enemy.call.matchup ? enemy.row.lane : null} locale={locale} />
                  </td>
                  <td className="number">
                    <Gold value={enemy.gold} t={t} locale={locale} />
                  </td>
                  <td className="number">{record(enemy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <p className="lv-say">{call}</p>
            <dl className="lv-numbers">
              {hasMatchup && (
                <>
                  <div title={t('liveGame.expect.meaning')}>
                    <dt>{t('counter.expect')}</dt>
                    <dd>{show(t, locale, 'winRate', first.row.total)}</dd>
                  </div>
                  <div title={t('counter.matchup.meaning')}>
                    <dt>{t('counter.matchup')}</dt>
                    <dd>
                      <Points value={first.row.lane} locale={locale} />
                    </dd>
                  </div>
                </>
              )}
              {first.gold !== null && (
                <div title={t('liveGame.gold.meaning', { name: first.champion.name })}>
                  <dt>{t('stat.gold')}</dt>
                  <dd>
                    <Gold value={first.gold} t={t} locale={locale} />
                  </dd>
                </div>
              )}
              <div title={t('liveGame.games.meaning')}>
                <dt>{t('counter.games')}</dt>
                <dd>{record(first)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
      <div className="lv-notes lv-glass">
        {/* spec: LIVE-004.S3 */}
        {enemies.map(({ row }) => (
          <Note
            key={`${row.champion.id} ${row.opponent.id}`}
            stored={row.note}
            onStore={(note) => entries.enter(row, { note })}
            locale={locale}
            label={isTwo ? t('liveGame.note', { name: row.opponent.name }) : undefined}
          />
        ))}
      </div>
    </section>
  )
}

function calling(t: ReturnType<typeof useTranslation>['t'], { call, isLoading }: LiveEnemy, role: Role): string {
  const key = callOf(call)
  if (key === 'none' && isLoading) return t('liveGame.call.loading')
  // In the jungle there is no lane to win. spec: LIVE-004.S1
  return t(role === 'JUNGLE' && call.lane ? `liveGame.jungle.${key}` : `liveGame.call.${key}`)
}

const SIGNS = { easy: 'M4 13l5 5L20 6', even: 'M5 9h14M5 15h14', hard: 'M5 5l14 14M19 5L5 19' }

/** The word with a sign, so that the colour says nothing alone. */
function Verdict({ of }: { of: LaneCall['matchup'] }) {
  const { t } = useTranslation()
  return (
    of && (
      <span className={`lv-verdict ${of}`} title={t('liveGame.verdict.meaning')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={SIGNS[of]} />
        </svg>
        {t(`liveGame.verdict.${of}`)}
      </span>
    )
  )
}
