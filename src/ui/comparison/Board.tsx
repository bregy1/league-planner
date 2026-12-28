import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { ChampionUse, ComparisonPage, Lane, LanePlayer } from '../../core/team'
import { FEW } from '../../core/types'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { count, day } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { points, show } from '../values'
import { idOf, isOpen, rankName, same, SIDES, usesOf, type Chosen, type Side } from './chosen'
import { Still } from './Still'

/** spec: SCOUT-012.S2 */
export const MOST = 6

export interface BoardProps {
  page: ComparisonPage
  chosen: Chosen | null
  /** Where the ban is played that is pointed at in the list. */
  pointed: Chosen[]
  /** All champions are shown, not only the most played. */
  all: boolean
  onAll(all: boolean): void
  /** Shown as well, although they are not among the most played: IDs of `idOf`. */
  pinned: ReadonlySet<string>
  onChoose(chosen: Chosen): void
  onGone(place: Chosen, name: string): void
  onPlay(role: Role, side: Side, player: { id: string; name: string }): void
  attempt: string
  locale: string
}

/** Five roles from top to support, each with both players. spec: SCOUT-012 */
export function Board({ children, ...props }: BoardProps & { children: ReactNode }) {
  const { t } = useTranslation()
  const { page, all, onAll, onPlay, locale } = props
  const more = page.lanes.some((lane) => SIDES.some((side) => shownOf(lane, side, { ...props, all: false }).length < usesOf(lane, side).length))
  return (
    <section className="boardBox" aria-label={t('comparison.board')}>
      <Still className="board">
        {page.lanes.map((lane) => (
          <section key={lane.role} className="lane" aria-label={t(`role.${lane.role}`)} data-alone={!page.own || undefined}>
            <header>
              <h2>{t(`role.${lane.role}`)}</h2>
              <Stand lane={lane} side="them" open={isOpen(page, lane, 'them')} onPlay={onPlay} />
            </header>
            <Player lane={lane} side="them" open={isOpen(page, lane, 'them')} onPlay={onPlay} locale={locale} />
            <Champions lane={lane} side="them" {...props} />
            <div className="band">
              <Rank player={lane.them} label={t('comparison.them')} locale={locale} />
              {page.own && <Rank player={lane.us} label={t('comparison.us')} locale={locale} />}
            </div>
            {page.own && (
              <>
                <Player lane={lane} side="us" open={isOpen(page, lane, 'us')} onPlay={onPlay} locale={locale} />
                <Champions lane={lane} side="us" {...props} />
              </>
            )}
          </section>
        ))}
      </Still>
      <p className="key">
        <span>{t('comparison.legend.bar')}</span>
        <span>{t('comparison.legend.few', { few: FEW })}</span>
        <span>{t('comparison.legend.both')}</span>
        <span>{t('comparison.legend.gone')}</span>
        {(more || all) && (
          <button type="button" className="small" aria-expanded={all} onClick={() => onAll(!all)}>
            {all ? t('comparison.all.fewer', { n: MOST }) : t('comparison.all')}
          </button>
        )}
      </p>
      {children}
    </section>
  )
}

/** The most played that are left, all that are gone, and what was chosen or is worth a ban. */
function shownOf(lane: Lane, side: Side, { page, chosen, all, pinned }: Pick<BoardProps, 'page' | 'chosen' | 'all' | 'pinned'>): ChampionUse[] {
  const uses = usesOf(lane, side)
  if (all) return uses
  const most = new Set<ChampionUse>(uses.filter(({ gone }) => !gone).slice(0, MOST))
  return uses.filter((use) => {
    const place: Chosen = { side, role: lane.role, champion: use.champion.id }
    return most.has(use) || use.gone || pinned.has(idOf(place)) || same(chosen, place) || isBan(page, place)
  })
}

const isBan = ({ bans }: ComparisonPage, { side, role, champion }: Chosen) =>
  side === 'them' && bans.some((ban) => ban.roles.includes(role) && ban.champion.id === champion)

type LaneProps = Pick<BoardProps, 'onPlay'> & { lane: Lane; side: Side; open: boolean }

/** The way to a substitute and back. spec: SCOUT-020 */
function Stand({ lane, side, open, onPlay }: LaneProps) {
  const { t } = useTranslation()
  const now = lane[side]
  const choice = lane.choice[side]
  const others = choice.filter(({ id }) => id !== now?.id)
  const [other] = others
  if (!other) return null
  if (others.length === 1) {
    const text = t('comparison.substitute.play', { name: other.name })
    // The list begins with the player of the first line-up.
    const short = t(now && other === choice[0] ? 'comparison.substitute.or' : 'comparison.substitute.short', { name: other.name })
    return (
      <Tip className="stand" label={`${short}. ${text}`} text={text} onClick={() => onPlay(lane.role, side, other)}>
        {short}
      </Tip>
    )
  }
  return (
    <Choice
      className="stand"
      label={t('comparison.substitute.choose', { role: t(`role.${lane.role}`) })}
      value={now?.id ?? ''}
      options={[...(now ? [] : [['', t(open ? 'comparison.open' : 'comparison.nobody')] as const]), ...choice.map(({ id, name }) => [id, name] as const)]}
      onChange={(id) => onPlay(lane.role, side, choice.find((each) => each.id === id)!)}
    />
  )
}

function Player({ lane, side, open, onPlay, locale }: LaneProps & { locale: string }) {
  const { t } = useTranslation()
  const player = lane[side]
  // spec: SCOUT-012.S5
  const also = side === 'them' && player?.also
  return (
    <div className={`player ${side}`}>
      <b>{player?.name ?? t(open ? 'comparison.open' : 'comparison.nobody')}</b>
      {player?.substitute && <small>{t('comparison.substitute')}</small>}
      {side === 'us' && <Stand lane={lane} side="us" open={open} onPlay={onPlay} />}
      {also && (
        <Tip className="also" text={t('comparison.also.meaning', count(locale, also.games))}>
          {t('comparison.also', { role: t(`role.${also.role}`), champion: also.champion.name })}
        </Tip>
      )}
    </div>
  )
}

/** Rank and games stand side by side, without saying who is better. spec: SCOUT-012.S3 */
function Rank({ player, label, locale }: { player: LanePlayer | null; label: string; locale: string }) {
  const { t } = useTranslation()
  const games = player && t('stat.games', count(locale, player.gamesInRole))
  const few = player?.few && player.gamesInRole > 0
  return (
    <div>
      <span>{label}</span>
      <b>{player ? rankName(t, player.accounts[0]?.rank) : t('source.none')}</b>
      <span>{player?.stage === 'mastery' ? t('comparison.games.follow') : few ? t('comparison.games.few', { games }) : games}</span>
    </div>
  )
}

/** One tab stop for the whole list; the arrow keys move inside. spec: NFR-ACC-001.S1 */
function Champions({ lane, side, ...props }: BoardProps & { lane: Lane; side: Side }) {
  const { t } = useTranslation()
  const { chosen, page } = props
  const [last, setLast] = useState<number | null>(null)
  const player = lane[side]
  const uses = shownOf(lane, side, props)
  // spec: SCOUT-012.S7
  if (!player || uses.length === 0) {
    return <p className={`list none ${side}`}>{t(whyEmpty(player, isOpen(page, lane, side)))}</p>
  }
  const placeOf = ({ champion }: ChampionUse): Chosen => ({ side, role: lane.role, champion: champion.id })
  const stop = uses.find(({ champion }) => champion.id === last) ?? uses.find((use) => same(chosen, placeOf(use))) ?? uses[0]
  return (
    <ul className={`list ${side}`} id={`${side}-${lane.role}`} aria-label={t(`comparison.list.${side}`, { name: player.name })} onKeyDown={move}>
      {uses.map((use) => (
        <Use
          key={use.champion.id}
          {...props}
          use={use}
          place={placeOf(use)}
          ban={isBan(page, placeOf(use))}
          byMastery={player.stage === 'mastery'}
          reachable={use === stop}
          onReach={() => setLast(use.champion.id)}
        />
      ))}
    </ul>
  )
}

function whyEmpty(player: LanePlayer | null, open: boolean) {
  if (!player) return open ? 'comparison.open.text' : 'comparison.nobody.text'
  // Riot may know no mastery either.
  return player.stage === 'mastery' ? 'comparison.nothing.yet' : 'comparison.nothing'
}

/** Up and down go through the champions, left and right between a champion and its button. */
function move(event: KeyboardEvent<HTMLUListElement>) {
  const { key, target, currentTarget, ctrlKey, altKey, metaKey } = event
  if (ctrlKey || altKey || metaKey || !(target instanceof Element)) return
  const rows = [...currentTarget.children]
  const row = rows.findIndex((each) => each.contains(target))
  const end = rows.length - 1
  const next = { ArrowUp: Math.max(0, row - 1), ArrowDown: Math.min(end, row + 1), Home: 0, End: end, ArrowLeft: row, ArrowRight: row }[key]
  if (next === undefined) return
  event.preventDefault()
  const second = key === 'ArrowRight' || (key !== 'ArrowLeft' && target.matches('.goneButton'))
  rows[next]!.querySelectorAll('button')[second ? 1 : 0]!.focus()
}

interface UseProps extends Pick<BoardProps, 'chosen' | 'pointed' | 'onChoose' | 'onGone' | 'attempt' | 'locale'> {
  use: ChampionUse
  place: Chosen
  ban: boolean
  /** The games are still to come (SCOUT-013). */
  byMastery: boolean
  reachable: boolean
  onReach(): void
}

/** One champion of a player: the picture and the bar are as large as its share. spec: SCOUT-012.S1, SCOUT-012.S4, SCOUT-018.S1 */
function Use({ use, place, ban, byMastery, reachable, onReach, chosen, pointed, onChoose, onGone, attempt, locale }: UseProps) {
  const { t } = useTranslation()
  const now = useNow()
  const { champion, games, winRate, share, gone, both, last14Days, lastPlayedAt } = use
  const { name } = champion
  const percent = (value: number | null) => show(t, locale, 'winRate', value, 0)
  const played = t('stat.games', count(locale, games))
  const mastery = t('comparison.use.mastery', { n: points(t, locale, use.mastery) })
  const few = use.few && !gone && !byMastery
  const isNew = use.isNew && !gone
  const inNumbers = [t('comparison.use.share', { share: percent(100 * share) }), played, t('comparison.use.won', { share: percent(winRate) })]
  const spoken = [name, ...(gone ? [t('comparison.mark.gone')] : byMastery ? [mastery] : inNumbers), ...(ban ? [t('comparison.mark.ban')] : [])].join(', ')
  const last = lastPlayedAt !== null && t('comparison.use.last', { day: day(t, locale, lastPlayedAt, now) })
  const recent = last14Days > 0 ? t('comparison.use.recent', count(locale, last14Days)) : last
  // The name first, because a narrow lane cuts long ones.
  const about = [
    `${name}.`,
    gone ? t('comparison.gone.meaning') : !byMastery && recent,
    isNew && t('comparison.mark.new.meaning'),
    both && t('comparison.mark.both.meaning'),
    few && t('comparison.mark.few.meaning', { few: FEW }),
  ]
  const size = gone ? 22 : Math.round(Math.min(34, 17 + share * 28))
  const look = ['chip', few && 'thin', ban && 'banned', pointed.some((each) => same(each, place)) && 'marked']
  return (
    <li className={gone ? 'use gone' : 'use'} data-champion={champion.id}>
      <Tip
        id={idOf(place)}
        className={look.filter(Boolean).join(' ')}
        aria-pressed={same(chosen, place)}
        label={spoken}
        text={about.filter(Boolean).join(' ')}
        tabIndex={reachable ? 0 : -1}
        data-place={idOf(place)}
        onFocus={onReach}
        onClick={() => onChoose(place)}
      >
        <span className="face" style={{ width: size, height: size }}>
          <Portrait champion={champion} attempt={attempt} />
        </span>
        <span className="text">
          <span>
            {!gone && <span className="share">{byMastery ? points(t, locale, use.mastery) : percent(100 * share)}</span>}
            <span className="called">{name}</span>
            {ban && <span className="tag solid">{t('comparison.mark.ban')}</span>}
            {isNew && <span className="tag">{t('comparison.mark.new')}</span>}
            {both && <span className="tag">⇄</span>}
          </span>
          {!gone && (
            <span className="meter">
              <i style={{ width: `${100 * share}%` }} />
            </span>
          )}
          <span className="meta">{gone ? t('comparison.mark.gone') : byMastery ? t('comparison.record.mastery') : `${played} · ${percent(winRate)}`}</span>
        </span>
      </Tip>
      <Tip
        className="goneButton"
        label={t(gone ? 'comparison.gone.back' : 'comparison.gone.mark', { name })}
        text={t(gone ? 'comparison.gone.back.meaning' : 'comparison.gone.mark.meaning')}
        tabIndex={-1}
        data-place={idOf(place)}
        onFocus={onReach}
        onClick={() => onGone(place, name)}
      >
        {gone ? t('comparison.gone.back.short') : '×'}
      </Tip>
    </li>
  )
}
