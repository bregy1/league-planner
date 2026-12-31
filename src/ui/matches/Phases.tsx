// What the phases of a draft add to the advice: which lane is blind, and what each ban is for. spec: DRAFT-014.S4, DRAFT-019 to DRAFT-021
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { LIKELY, type BanKind, type BlindAdvice, type BlindLane, type DraftAdvice } from '../../core/advice'
import type { Role } from '../../core/match'
import { Portrait } from '../Champion'
import { PlayerInText } from '../lanes/PlayerInText'
import { RoleDrawing, RoleSymbol } from '../RoleSymbol'
import { count } from '../time'
import { Tip } from '../Tip'
import { show } from '../values'
import { List, Whose } from './Advice'
import { counteredShare, percent, points } from './words'

/** So many are listed for one ban. */
const MOST = 5

/** The lane the bans protect: the one the player chose, as long as it still can be blind, else the proposed one. spec: DRAFT-020.S3, DRAFT-020.S4 */
export const blindOfGame = (blind: BlindAdvice | null, chosen: Role | undefined): BlindLane | undefined =>
  blind?.lanes.find(({ role }) => role === chosen) ?? blind?.lanes.find(({ role }) => role === blind.proposed?.role)

interface LaneProps {
  blind: BlindAdvice
  chosen: Role | undefined
  onBlind(role: Role): void
  locale: string
}

/** One row: which of our open roles is picked before its opponent. spec: DRAFT-020 */
export function BlindRow({ blind, chosen, onBlind, locale }: LaneProps) {
  const { t } = useTranslation()
  const id = useId()
  const lane = blindOfGame(blind, chosen)
  const { lanes, proposed, answers } = blind
  /** In a few words, why it is this one. */
  function why() {
    if (lanes.length === 1) {
      const [answer] = answers
      return answer && t('advice.blind.only', { role: t(`role.${answer.role}`), champion: answer.champion.name })
    }
    if (lane && lane.role !== proposed?.role) return t('advice.blind.chosen')
    if (!lane) return t('advice.blind.unknown')
    if (proposed!.why === 'early') return t('advice.blind.early')
    return t('advice.blind.safest', { champion: lane.safest!.champion.name, share: counteredShare(t, locale, lane.safest!.chance) })
  }
  return (
    <div className="blindRow">
      <b id={id}>{t('advice.blind')}</b>
      {lanes.length === 1 ? (
        <span className="only">
          <RoleDrawing role={lanes[0]!.role} />
          {t(`role.${lanes[0]!.role}`)}
        </span>
      ) : (
        <span className="filter" role="group" aria-labelledby={id}>
          {lanes.map(({ role }) => (
            <button key={role} type="button" aria-pressed={role === lane?.role} onClick={() => onBlind(role)}>
              <RoleDrawing role={role} />
              {t(`role.${role}`)}
            </button>
          ))}
        </span>
      )}
      <small>{why()}</small>
    </div>
  )
}

/** The kinds of a ban in the first three bans, and in the last two. */
export const EARLY_KINDS: BanKind[] = ['target', 'op', 'protect']
export const LATE_KINDS: BanKind[] = ['comp']

/** A short word on the row, the most important first. spec: DRAFT-014.S4, DRAFT-021.S2 */
export function Kinds({ kinds, shown, role }: { kinds: BanKind[]; shown: BanKind[]; role: Role }) {
  const { t } = useTranslation()
  return kinds
    .filter((kind) => shown.includes(kind))
    .map((kind) => (
      <Tip key={kind} className="tag" text={t(`advice.kind.${kind}.meaning`, { role: t(`role.${role}`) })}>
        {t(`advice.kind.${kind}`)}
      </Tip>
    ))
}

interface ListProps {
  advice: DraftAdvice
  attempt: string
  locale: string
}

/** Bans to look at, without points. spec: DRAFT-019 */
export function Strong({ advice, older, attempt, locale }: ListProps & { older: string | null }) {
  const { t } = useTranslation()
  if (advice.strong.length === 0) return null
  return (
    <List title={t('advice.strong')} about={older === null ? t('advice.strong.about') : t('advice.strong.older', { patch: older })}>
      {advice.strong.map(({ champion, role, winRate, games, knownBy }) => (
        <div key={champion.id} className="line">
          <Whose role={role} side="them" player={null} />
          <Portrait champion={champion} attempt={attempt} />
          <span className="what">
            <b>{champion.name}</b>
            <small>
              {t('advice.strong.games', count(locale, games))}
              {knownBy.map(({ side, role, player }) => (
                <span key={player.id}>
                  {' · '}
                  {t(`advice.strong.known.${side}`)} <PlayerInText {...{ player, role, side, champion }} named={false} />
                </span>
              ))}
            </small>
          </span>
          <span className="value">{show(t, locale, 'winRate', winRate, 1)}</span>
        </div>
      ))}
    </List>
  )
}

/** What would hurt the blind pick most. spec: DRAFT-021.S1, DRAFT-021.S3, DRAFT-021.S5 */
export function Protect({ lane, attempt, locale }: { lane: BlindLane; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const { role, best, chance, protect, bans } = lane
  const about = protect && best ? t('advice.protect.about', { champion: best.name }) : ''
  const share = (value: number) => (value >= LIKELY ? percent(t, locale, value) : t('can.under', { share: percent(t, locale, LIKELY) }))
  return (
    <List title={t('advice.protect', { role: t(`role.${role}`) })} about={about}>
      {bans.slice(0, MOST).map(({ champion, player, chance, ahead }) => (
        <div key={champion.id} className="line">
          <Whose role={role} side="them" player={player} />
          <Portrait champion={champion} attempt={attempt} />
          <span className="what">
            <b>{champion.name}</b>
            <small>{t('advice.ban.likely', { share: share(chance) })}</small>
          </span>
          <span className="value">{points(locale, ahead)}</span>
        </div>
      ))}
      {bans.length === 0 && (
        <div className="line quietLine only">
          {[t('advice.ban.none'), !protect && best && chance !== null && t('advice.protect.safe', { champion: best.name, share: counteredShare(t, locale, chance) })].filter(Boolean).join(' · ')}
        </div>
      )}
    </List>
  )
}

/** What is good into our picks together. spec: DRAFT-021.S2 */
export function Comp({ advice, attempt, locale }: ListProps) {
  const { t } = useTranslation()
  if (advice.comp.length === 0) return null
  return (
    <List title={t('advice.comp')} about={t('advice.comp.about')}>
      {advice.comp.slice(0, MOST).map(({ champion, role, player, chance, into }) => (
        <div key={champion.id} className="line">
          <Whose role={role} side="them" player={player} />
          <Portrait champion={champion} attempt={attempt} />
          <span className="what">
            <b>{champion.name}</b>
            <small className="into">
              <span>{t('advice.ban.likely', { share: percent(t, locale, chance) })}</span>
              {into.map((pick) => (
                <span key={pick.role}>
                  <RoleSymbol role={pick.role} /> {pick.champion.name}
                </span>
              ))}
            </small>
          </span>
        </div>
      ))}
    </List>
  )
}
