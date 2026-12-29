import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { ChampionUse, FactsPage, Lane, LanePlayer } from '../../core/team'
import { FEW } from '../../core/types'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { MARKED, type Marked, type Side } from '../teams'
import { count, day } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { points, show } from '../values'
import { isOpen, rankName, SIDES, usesOf } from './chosen'
import { HIGH, isHigh, isMany, isMarked, shownOf } from './marks'
import { opensPlayer } from './openPlayers'

/** spec: SCOUT-012.S2 */
const MOST = 6

/** A player in a role, and perhaps one of their champions. */
export interface Target {
  side: Side
  role: Role
  player: { id: string; name: string }
  champion: number | null
}
/** Also the ID of its button, so that the keyboard finds back to it. */
export const idOfTarget = ({ player: { id }, champion }: { player: { id: string }; champion: number | null }) => (champion === null ? `who-${id}` : `who-${id}-${champion}`)

interface Props {
  page: FactsPage
  marked: Marked
  onMarked(marked: Marked): void
  /** All champions are shown, not only the most played. */
  all: boolean
  onAll(all: boolean): void
  onOpen(target: Target, tab: boolean): void
  onPlay(role: Role, side: Side, player: { id: string; name: string }): void
  attempt: string
  locale: string
}

/** Five roles from top to support, each with the enemy above and our player below. spec: SCOUT-012 */
export function Ten({ page, marked, onMarked, all, onAll, onPlay, ...props }: Props) {
  const { t } = useTranslation()
  const { locale } = props
  const more = page.lanes.some((lane) => SIDES.some((side) => usesOf(lane, side).length > MOST))
  const sides = page.own ? SIDES : (['them'] as const)
  return (
    <section className="ov-ten" aria-label={t('comparison.board')}>
      <div className="ov-marks" role="group" aria-label={t('over.marks')}>
        <span className="dim" aria-hidden="true">
          {t('over.marks')}
        </span>
        {MARKED.map((each) => (
          <button key={each} type="button" aria-pressed={marked === each} onClick={() => onMarked(each)}>
            {t(`over.marks.${each}`)}
          </button>
        ))}
        {more && (
          <button type="button" className="ov-all" aria-expanded={all} onClick={() => onAll(!all)}>
            {all ? t('comparison.all.fewer', { n: MOST }) : t('comparison.all')}
          </button>
        )}
      </div>
      <div className="ov-lanes">
        {page.lanes.map((lane) => (
          <section key={lane.role} className="ov-lane" aria-label={t(`role.${lane.role}`)} data-alone={!page.own || undefined}>
            <header>
              <h2>{t(`role.${lane.role}`)}</h2>
              <Stand lane={lane} side="them" open={isOpen(page, lane, 'them')} onPlay={onPlay} />
            </header>
            {sides.map((side) => (
              <Half key={side} {...{ lane, side, all, marked, onPlay }} open={isOpen(page, lane, side)} {...props} />
            ))}
          </section>
        ))}
      </div>
      <p className="ov-key">
        <span>
          <b className="ov-tag solid">{t('over.otp')}</b> {t('over.otp.legend')}
        </span>
        <span>{t('over.mastery.legend')}</span>
        <span>{t('comparison.legend.both')}</span>
        <span>{t('over.few.legend', { few: FEW })}</span>
        <span>{t('over.winRate.legend')}</span>
        <span>{t('over.open.legend')}</span>
      </p>
    </section>
  )
}

interface SideProps extends Pick<Props, 'onPlay'> {
  lane: Lane
  side: Side
  /** It is not known yet who plays here. */
  open: boolean
}

/** The way to a substitute and back. spec: SCOUT-020 */
function Stand({ lane, side, open, onPlay }: SideProps) {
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
      <Tip className="ov-stand" label={`${short}. ${text}`} text={text} onClick={() => onPlay(lane.role, side, other)}>
        {short}
      </Tip>
    )
  }
  return (
    <Choice
      className="ov-stand"
      label={t('comparison.substitute.choose', { role: t(`role.${lane.role}`) })}
      value={now?.id ?? ''}
      options={[...(now ? [] : [['', t(open ? 'comparison.open' : 'comparison.nobody')] as const]), ...choice.map(({ id, name, captain }) => [id, captain ? `${name}, ${t('teams.captain')}` : name] as const)]}
      onChange={(id) => onPlay(lane.role, side, choice.find((each) => each.id === id)!)}
    />
  )
}

type HalfProps = SideProps & Pick<Props, 'all' | 'marked' | 'onOpen' | 'attempt' | 'locale'>

/** One player: who, and below that what they play. */
function Half({ lane, side, open, all, marked, onPlay, onOpen, attempt, locale }: HalfProps) {
  const { t } = useTranslation()
  const player = lane[side]
  const [last, setLast] = useState<number | null>(null)
  const uses: ChampionUse[] = usesOf(lane, side)
  const shown = all ? uses : shownOf(uses, MOST, marked)
  const stop = shown.find(({ champion }) => champion.id === last) ?? shown[0]
  const target = (champion: number | null): Target => ({ side, role: lane.role, player: player!, champion })
  return (
    <>
      <div className={`ov-player ${side}`}>
        {player ? <Who player={player} target={target(null)} onOpen={onOpen} locale={locale} /> : <b>{t(open ? 'comparison.open' : 'comparison.nobody')}</b>}
        {side === 'us' && <Stand {...{ lane, side, open, onPlay }} />}
        {side === 'them' && player?.also && <Also also={player.also} locale={locale} />}
      </div>
      {/* spec: SCOUT-012.S7 */}
      {!player || shown.length === 0 ? (
        <p className={`ov-list none ${side}`}>{t(whyEmpty(player, open))}</p>
      ) : (
        <ul className={`ov-list ${side}`} aria-label={t(`comparison.list.${side}`, { name: player.name })} onKeyDown={move}>
          {shown.map((use) => (
            <Use
              key={use.champion.id}
              {...{ use, onOpen, attempt, locale }}
              target={target(use.champion.id)}
              byMastery={player.stage === 'mastery'}
              faded={!isMarked(use, marked)}
              // One tab stop for the whole list; the arrow keys move inside. spec: NFR-ACC-001.S1
              reachable={use === stop}
              onReach={() => setLast(use.champion.id)}
            />
          ))}
        </ul>
      )}
    </>
  )
}

function whyEmpty(player: LanePlayer | null, open: boolean) {
  if (!player) return open ? 'comparison.open.text' : 'comparison.nobody.text'
  // Riot may know no mastery either.
  return player.stage === 'mastery' ? 'comparison.nothing.yet' : 'comparison.nothing'
}

function move(event: KeyboardEvent<HTMLUListElement>) {
  const { key, target, currentTarget, ctrlKey, altKey, metaKey } = event
  if (ctrlKey || altKey || metaKey || !(target instanceof Element)) return
  const rows = [...currentTarget.children]
  const row = rows.findIndex((each) => each.contains(target))
  const next = { ArrowUp: row - 1, ArrowDown: row + 1, Home: 0, End: rows.length - 1 }[key]
  if (next === undefined) return
  event.preventDefault()
  rows[next]?.querySelector('button')!.focus()
}

/** Rank and games, without saying who is better. spec: SCOUT-012.S3 */
function Who({ player, target, onOpen, locale }: { player: LanePlayer; target: Target; locale: string } & Pick<Props, 'onOpen'>) {
  const { t } = useTranslation()
  const { name, accounts, substitute, captain, stage, gamesInRole, few } = player
  const games = t('stat.games', count(locale, gamesInRole))
  return (
    <Tip id={idOfTarget(target)} className="ov-who" text={t('over.open')} {...opensPlayer((tab) => onOpen(target, tab))}>
      <b>
        {name} {captain && <small className="captain">{t('teams.captain')}</small>}
      </b>
      {substitute && <small>{t('comparison.substitute')}</small>}
      <small>
        {rankName(t, accounts[0]?.rank)} · {stage === 'mastery' ? t('comparison.games.follow') : few && gamesInRole > 0 ? t('comparison.games.few', { games }) : games}
      </small>
    </Tip>
  )
}

/** spec: SCOUT-012.S5 */
function Also({ also: { role, champion, games }, locale }: { also: NonNullable<LanePlayer['also']>; locale: string }) {
  const { t } = useTranslation()
  return (
    <Tip className="ov-also" text={t('comparison.also.meaning', count(locale, games))}>
      {t('comparison.also', { role: t(`role.${role}`), champion: champion.name })}
    </Tip>
  )
}

interface UseProps extends Pick<Props, 'onOpen' | 'attempt' | 'locale'> {
  use: ChampionUse
  target: Target
  /** The games are still to come (SCOUT-013). */
  byMastery: boolean
  faded: boolean
  reachable: boolean
  onReach(): void
}

/** A number that stands out is brighter and heavier. spec: SCOUT-012.S10 */
const Strong = ({ high, children }: { high: boolean; children: ReactNode }) => (high ? <b>{children}</b> : children)

/** One champion of a player, the picture as large as its share. spec: SCOUT-012.S1, SCOUT-012.S4, SCOUT-012.S9 */
function Use({ use, target, byMastery, faded, reachable, onReach, onOpen, attempt, locale }: UseProps) {
  const { t } = useTranslation()
  const { champion, games, winRate, share, both, oneTrick, isNew } = use
  const about = useAbout(use, byMastery, locale)
  const percent = (value: number | null) => show(t, locale, 'winRate', value, 0)
  const few = use.few && !byMastery
  const size = Math.round(Math.min(38, 22 + 28 * share))
  const mastery = points(t, locale, use.mastery)
  const played = t('stat.games', count(locale, games))
  const spoken = [
    champion.name,
    oneTrick && t('over.otp.spoken'),
    !byMastery && played,
    !byMastery && t('comparison.use.won', { share: percent(winRate) }),
    use.mastery !== null && t('comparison.use.mastery', { n: mastery }),
  ]
  const look = ['ov-use', few && 'few', both && 'both', faded && 'faded']
  return (
    <li>
      <Tip
        id={idOfTarget(target)}
        className={look.filter(Boolean).join(' ')}
        label={spoken.filter(Boolean).join(', ')}
        text={about}
        tabIndex={reachable ? 0 : -1}
        onFocus={onReach}
        {...opensPlayer((tab) => onOpen(target, tab))}
      >
        <span className="ov-face" style={{ width: size, height: size }}>
          <Portrait champion={champion} attempt={attempt} />
        </span>
        <span className="ov-text">
          <span className="ov-name">
            <span>{champion.name}</span>
            {oneTrick && <span className="ov-tag solid">{t('over.otp')}</span>}
            {isNew && <span className="ov-tag">{t('comparison.mark.new')}</span>}
            {both && <span className="ov-tag">⇄</span>}
          </span>
          {!byMastery && (
            <span>
              <Strong high={isMany(use)}>{played}</Strong> · {percent(winRate)}
            </span>
          )}
          {use.mastery !== null && (
            <span>
              <Strong high={isHigh(use)}>◆ {mastery}</Strong>
            </span>
          )}
        </span>
      </Tip>
    </li>
  )
}

/** What the marks of a champion mean, and when it was played. */
export function useAbout(use: ChampionUse, byMastery: boolean, locale: string): string {
  const { t } = useTranslation()
  const now = useNow()
  const { share, both, few, isNew, oneTrick, last14Days, lastPlayedAt } = use
  const last = lastPlayedAt !== null && t('comparison.use.last', { day: day(t, locale, lastPlayedAt, now) })
  const parts = byMastery
    ? [t('over.byMastery')]
    : [
        t('over.share', { share: show(t, locale, 'winRate', 100 * share, 0) }),
        last14Days > 0 ? t('comparison.use.recent', count(locale, last14Days)) : last,
        oneTrick && t('over.otp.meaning', { mastery: points(t, locale, HIGH.mastery) }),
        isNew && t('comparison.mark.new.meaning'),
        few && t('comparison.mark.few.meaning', { few: FEW }),
      ]
  return [...parts, both && t('comparison.mark.both.meaning')].filter(Boolean).join(' ')
}
