import type { TFunction } from 'i18next'
import type { ButtonHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { REALLY } from '../../core/compare'
import type { Both, ChampionUse, PlayedElsewhere } from '../../core/team'
import { FEW, type Held } from '../../core/types'
import { Portrait } from '../Champion'
import { HeldMark } from '../HeldMark'
import { count, day, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { points, show } from '../values'
import { HIGH, isHigh, isMany } from './marks'

/** One row of a player: a champion that was played, one that is known by its mastery only, or one of another role. */
export type Row = { champion: ChampionUse['champion']; mastery: number | null; both: Both | null; use: ChampionUse | null; held?: Held; elsewhere?: Pick<PlayedElsewhere, 'games' | 'role'>; pale?: boolean }

interface Props {
  row: Row
  /** The games are still to come (SCOUT-013). */
  byMastery: boolean
  /** The pointer or the keyboard is on the same champion on the other side. spec: SCOUT-012.S16 */
  twin: boolean
  /** One line with columns; this share of the games fills the bar. Without it two short lines. spec: SCOUT-012.S15 */
  full?: number
  button: ButtonHTMLAttributes<HTMLButtonElement>
  now: number
  attempt: string
  locale: string
}

/** One champion of a player. spec: SCOUT-012.S1, SCOUT-012.S4, SCOUT-012.S9, SCOUT-012.S12, SCOUT-012.S14 */
export function Use({ row: { champion, mastery, use, held, both, elsewhere, pale }, byMastery, twin, full, button, now, attempt, locale }: Props) {
  const { t } = useTranslation()
  const played = byMastery ? null : use
  const winRate = played && show(t, locale, 'winRate', played.winRate, 0)
  const games = played && t('stat.games', count(locale, played.games))
  const unplayed = !use && withoutUse(t, elsewhere, locale)
  const spoken = [
    champion.name,
    held && t(`pool.status.${held}`),
    use?.oneTrick && t('over.otp.spoken'),
    games,
    winRate && t('comparison.use.won', { share: winRate }),
    unplayed,
    mastery !== null && t('comparison.use.mastery', { n: points(t, locale, mastery) }),
  ]
  const look = [full === undefined ? 'ov-use' : 'ov-use line', !use && 'only', played?.few && 'few', pale && 'pale', twin && 'twin']
  const many = played && isMany(played) ? 'high' : undefined
  const high = isHigh({ mastery }) ? 'high' : undefined
  return (
    <Tip className={look.filter(Boolean).join(' ')} label={spoken.filter(Boolean).join(', ')} text={use ? aboutOf(t, use, byMastery, locale, now) : t(elsewhere ? 'only.elsewhere.meaning' : 'only.meaning')} {...button}>
      <span className="ov-face">
        <Portrait champion={champion} attempt={attempt} />
      </span>
      <span className="ov-name">
        <span>{champion.name}</span>
        {use?.oneTrick && <b className="ov-tag">{t('over.otp')}</b>}
        {use?.isNew && <b className="ov-tag">{t('comparison.mark.new')}</b>}
        {both === 'sure' && <span className="ov-both">⇄</span>}
        {/* spec: POOL-012.S6 */}
        <HeldMark held={held} />
      </span>
      {full === undefined ? (
        <span className="ov-about">
          {played ? (
            <span>
              <span className={many}>{games}</span> · {winRate}
            </span>
          ) : (
            unplayed && <span>{unplayed}</span>
          )}
          {mastery !== null && <span className={high}>◆ {points(t, locale, mastery)}</span>}
        </span>
      ) : (
        <>
          {played ? (
            <>
              <span className={many}>{wholeNumber(locale, played.games)}</span>
              <span className="ov-share">
                <span style={{ width: `${(100 * played.share) / full}%` }} />
              </span>
              <span>{winRate}</span>
            </>
          ) : (
            <span className="ov-none">{unplayed}</span>
          )}
          <span className={high}>{points(t, locale, mastery)}</span>
        </>
      )}
    </Tip>
  )
}

/** spec: SCOUT-012.S19 */
export const reallyPlayed = (t: TFunction, locale: string) => ({ games: REALLY.games, mastery: points(t, locale, REALLY.mastery) })
export const bothMeaning = (t: TFunction, both: Both, locale: string) => t(both === 'sure' ? 'comparison.mark.both.meaning' : 'comparison.mark.both.some', reallyPlayed(t, locale))

/** What is known in place of games in this role. spec: SCOUT-012.S12, SCOUT-012.S18 */
export function withoutUse(t: TFunction, elsewhere: Row['elsewhere'], locale: string): string {
  if (!elsewhere) return t('only.none')
  const games = t('stat.games', count(locale, elsewhere.games))
  return elsewhere.role ? t('only.elsewhere', { games, role: t(`role.${elsewhere.role}`) }) : games
}

export function useAbout(use: ChampionUse, byMastery: boolean, locale: string): string {
  const { t } = useTranslation()
  return aboutOf(t, use, byMastery, locale, useNow())
}

/** What the marks of a champion mean, and when it was played. */
function aboutOf(t: TFunction, use: ChampionUse, byMastery: boolean, locale: string, now: number): string {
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
  return [...parts, both && bothMeaning(t, both, locale)].filter(Boolean).join(' ')
}
