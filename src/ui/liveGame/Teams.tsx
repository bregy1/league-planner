import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { laneMates, LIVE_SITES, NEW_TO_IT, rankedQueue, type LiveGame, type LiveLabel, type LivePlayer } from '../../core/live'
import { ROLES, type Role } from '../../core/match'
import { rankShort } from '../../core/rules'
import { Portrait } from '../Champion'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { RoleDrawing } from '../RoleSymbol'
import { SmurfLabel } from '../Smurf'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'
import { points, show } from '../values'
import { WinRate } from '../WinRate'

interface Props {
  game: LiveGame
  onSwap(first: number, second: number): void
  onPlayer(id: string, name: string): void
  attempt: string
  locale: string
}

/** By the order of `sides`: mine first, or blue and red when nobody knows which one is mine. spec: LIVE-007.S3 */
export const titleOf = ({ isMine }: LiveGame, at: number) => (isMine ? ['liveGame.us', 'liveGame.them'] : ['liveGame.blue', 'liveGame.red'])[at] ?? 'liveGame.team'

const Heads = ({ title, solo = false }: { title: string; solo?: boolean }) => {
  const { t } = useTranslation()
  return (
    <div className="lv-player">
      <span className="lv-champion">{title}</span>
      <span className="lv-rank" title={t(solo ? 'liveGame.rank.solo.meaning' : 'liveGame.rank.meaning')}>
        {t(solo ? 'liveGame.rank.solo' : 'liveGame.rank')}
      </span>
      <span className="lv-rate" title={t('liveGame.rate.meaning')}>
        {t('liveGame.rate')}
      </span>
      <span className="lv-mastery" title={t('liveGame.mastery.meaning')}>
        {t('liveGame.mastery')}
      </span>
    </div>
  )
}

/** Five rows by lane, with the lanes in the middle. spec: LIVE-002, LIVE-003 */
export function Teams({ game, onSwap, onPlayer, attempt, locale }: Props) {
  const { t } = useTranslation()
  /** The number of the player whose lane is being changed. */
  const [from, setFrom] = useState<number | null>(null)
  useEffect(() => {
    if (from === null) return
    const cancel = ({ key }: KeyboardEvent) => key === 'Escape' && setFrom(null)
    addEventListener('keydown', cancel)
    return () => removeEventListener('keydown', cancel)
  }, [from])
  const at = (side: number, role: Role) => game.players.find((player) => player.side === side && player.lane?.role === role)!
  const moving = game.players.find(({ number }) => number === from)
  const me = game.players.find(({ isMe }) => isMe)
  const lit = me?.lane ? laneMates[me.lane.role] : []
  const [left, right] = game.sides as [number, number]
  function press(player: LivePlayer) {
    if (moving && moving !== player && moving.side === player.side) {
      onSwap(moving.number, player.number)
      return setFrom(null)
    }
    setFrom(moving === player ? null : player.number)
  }
  const handle = (player: LivePlayer, role: Role) => {
    const isMoving = player === moving
    const isTarget = !isMoving && moving?.side === player.side
    const unsure = !player.lane!.sure
    const about = { name: player.champion.name, role: t(`role.${role}`) }
    const text = isMoving
      ? t('liveGame.swap.cancel', about)
      : isTarget
        ? t('liveGame.swap.with', about)
        : unsure && player.lane!.other
          ? t('liveGame.swap.unsure', { ...about, other: t(`role.${player.lane!.other}`) })
          : t('liveGame.swap', about)
    return (
      <button
        className={['lv-handle', unsure && !isMoving && 'unsure', isMoving && 'from', isTarget && 'to'].filter(Boolean).join(' ')}
        type="button"
        aria-pressed={isMoving}
        aria-label={text}
        title={text}
        onClick={() => press(player)}
      >
        <RoleDrawing role={role} />
      </button>
    )
  }
  const cell = (player: LivePlayer) => <Player {...{ game, player, onPlayer, attempt, locale }} />
  return (
    <section className="lv-teams" aria-label={t('liveGame.both')}>
      <table>
        <colgroup>
          <col />
          <col className="lv-middle" />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th className="lv-us" scope="col">
              <Heads title={t(titleOf(game, 0))} />
            </th>
            <th className="lv-middle" scope="col">
              <span className="said">{t('liveGame.role')}</span>
            </th>
            <th className="lv-them" scope="col">
              <Heads title={t(titleOf(game, 1))} />
            </th>
          </tr>
        </thead>
        <tbody>
          {ROLES.map((role) => (
            <tr key={role} className={lit.includes(role) ? 'lit' : undefined}>
              <td className="lv-us">{cell(at(left, role))}</td>
              <td className="lv-middle">
                <span className="lv-handles" role="group" aria-label={t(`role.${role}`)}>
                  {handle(at(left, role), role)}
                  {handle(at(right, role), role)}
                </span>
              </td>
              <td className="lv-them">{cell(at(right, role))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {moving ? (
        <p className="lv-foot asks" role="status">
          <span>{t('liveGame.swap.asks', { name: moving.champion.name })}</span>
          <button type="button" onClick={() => setFrom(null)}>
            {t('liveGame.swap.stop')}
          </button>
        </p>
      ) : (
        <Foot game={game}>
          {game.players.some(({ lane }) => !lane!.sure) && <span>{t('liveGame.foot.unsure')}</span>}
          <span>{t('liveGame.foot.lanes')}</span>
        </Foot>
      )}
    </section>
  )
}

/** Two lists, for a mode without lanes. spec: LIVE-009.S2 */
export function Lists({ game, onPlayer, attempt, locale }: Omit<Props, 'onSwap'>) {
  const { t } = useTranslation()
  return (
    <section className="lv-teams" aria-label={t('liveGame.both')}>
      <div className="lv-lists">
        {game.sides.map((side, i) => (
          <table key={side} className={i === 0 ? 'lv-us' : 'lv-them'}>
            <thead>
              <tr>
                <th scope="col">
                  <Heads title={t(titleOf(game, i), { n: i + 1 })} solo />
                </th>
              </tr>
            </thead>
            <tbody>
              {game.players
                .filter((player) => player.side === side)
                .map((player) => (
                  <tr key={player.number} className={player.isMe ? 'lit' : undefined}>
                    <td>
                      <Player {...{ game, player, onPlayer, attempt, locale }} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ))}
      </div>
      <Foot game={game}>
        <span>{t('liveGame.foot.lists')}</span>
      </Foot>
    </section>
  )
}

/** What is missing, and why, before anything else. */
function Foot({ game, children }: { game: LiveGame; children: ReactNode }) {
  const { t } = useTranslation()
  const failed = game.players.filter(({ state }) => state === 'failed').length
  const hidden = game.players.filter(({ isHidden }) => isHidden).length
  return (
    <p className="lv-foot">
      {failed > 0 && <span className="lv-failed">{t('liveGame.foot.failed', { count: failed })}</span>}
      {/* spec: LIVE-007.S2 */}
      {hidden > 0 && <span>{t('liveGame.foot.hidden', { count: hidden })}</span>}
      {children}
    </p>
  )
}

interface PlayerProps extends Omit<Props, 'onSwap'> {
  player: LivePlayer
}

function Player({ game, player, onPlayer, attempt, locale }: PlayerProps) {
  const { t } = useTranslation()
  const { champion, name, tag, isMe, isHidden, isBot, known, shown, state, numbers, labels } = player
  const own = rankedQueue(game.queue) ?? 'solo'
  const standing = shown?.standing
  const games = (standing?.wins ?? 0) + (standing?.losses ?? 0)
  const mastery = numbers.mastery?.champion ?? null
  /** What is there, or why it is not. */
  const part = (isThere: boolean, content: () => ReactNode) =>
    isThere ? (
      content()
    ) : state === 'waiting' ? (
      <span className="lv-wait" role="img" aria-label={t('liveGame.loading')}>
        ···
      </span>
    ) : (
      <span className="dim" title={t('liveGame.noAnswer')}>
        {t('source.none')}
      </span>
    )
  const head = (
    <>
      <Portrait champion={champion} attempt={attempt} />
      <span className="lv-champion" title={champion.name}>
        {champion.name}
      </span>
    </>
  )
  // spec: LIVE-007
  if (isHidden || isBot)
    return (
      <div className="lv-player lv-hidden">
        {head}
        <span className="lv-line">
          <span className="lv-name">{t(isBot ? 'liveGame.bot' : 'liveGame.hidden')}</span>
        </span>
      </div>
    )
  const whole = name === null ? '' : `${name}#${tag}`
  return (
    <div className="lv-player">
      {head}
      <span className="lv-line">
        {known ? (
          // spec: LIVE-008.S1
          <button className="lv-name" type="button" title={t('liveGame.known', { name: known.name, riotId: whole })} onClick={() => onPlayer(known.playerId, known.name)}>
            {name ?? known.name}
          </button>
        ) : (
          <span className="lv-name" title={whole}>
            {name}
            <span className="lv-id"> #{tag}</span>
          </span>
        )}
        {isMe ? <span className="lv-tag you">{t('liveGame.you')}</span> : labels.map((label) => <Label key={label.kind} {...{ label, player, locale }} />)}
      </span>
      <span className="lv-rank">
        {part(numbers.standings !== null, () =>
          standing ? (
            <>
              {shown!.queue !== own && <span className="lv-queue">{t(`queue.${shown!.queue}`)}</span>}
              <Crest tier={standing.tier} />
              <b title={rankName(t, standing)}>
                <span className="lv-short" aria-hidden="true">
                  {rankShort(standing).text}
                </span>
                <span className="lv-long">{rankName(t, standing)}</span>
              </b>
              <span className="lv-points">{t('profile.points', { n: wholeNumber(locale, standing.points) })}</span>
            </>
          ) : (
            <span className="dim">{t('liveGame.unranked')}</span>
          ),
        )}
      </span>
      <span className="lv-rate">
        {part(numbers.standings !== null, () =>
          games > 0 ? (
            <>
              <WinRate value={(100 * standing!.wins!) / games} games={games} digits={0} locale={locale} /> <span className="lv-games">{wholeNumber(locale, games)}</span>
            </>
          ) : (
            t('source.none')
          ),
        )}
      </span>
      <span className="lv-mastery" title={mastery === null ? undefined : t('liveGame.mastery.exact', { n: wholeNumber(locale, mastery), name: champion.name })}>
        {part(mastery !== null, () => (mastery === 0 ? wholeNumber(locale, 0) : points(t, locale, mastery)))}
      </span>
      {(name !== null || isMe) && (
        <span className="lv-links">
          {LIVE_SITES.map((site) => (
            <button
              key={site}
              type="button"
              title={t('liveGame.link', { site: t(`liveGame.site.${site}`), name })}
              aria-label={t('liveGame.link', { site: t(`liveGame.site.${site}`), name })}
              onClick={() => void window.api.openLivePage(site, { player: player.number })}
            >
              <span className="lv-site">{t(`liveGame.short.${site}`)}</span>
              <span className="lv-full">{t(`liveGame.site.${site}`)}</span>
            </button>
          ))}
        </span>
      )}
    </div>
  )
}

/** spec: LIVE-005 */
function Label({ label, player: { champion, numbers }, locale }: { label: LiveLabel; player: LivePlayer; locale: string }) {
  const { t } = useTranslation()
  if (label.kind === 'smurf') return <SmurfLabel smurf={label.smurf} />
  const why = {
    oneTrick: () => t('liveGame.label.oneTrick.meaning', { share: show(t, locale, 'winRate', label.kind === 'oneTrick' ? 100 * label.share : 0, 0), name: champion.name }),
    above: () => t('liveGame.label.above.meaning'),
    below: () => t('liveGame.label.below.meaning'),
    new: () => t('liveGame.label.new.meaning', { n: wholeNumber(locale, numbers.mastery!.champion), name: champion.name, limit: wholeNumber(locale, NEW_TO_IT) }),
  }[label.kind]
  return (
    <Tip className={`lv-tag ${label.kind === 'oneTrick' || label.kind === 'above' ? 'strong' : 'weak'}`} text={why()}>
      {t(`liveGame.label.${label.kind}`)}
    </Tip>
  )
}
