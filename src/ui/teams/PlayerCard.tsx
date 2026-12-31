import type { CSSProperties, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { rankValue } from '../../core/rank'
import { smurfOf, smurfPlayer } from '../../core/smurf'
import type { TeamPlayer, TopChampion } from '../../core/team'
import type { Rank } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import { LinkMenu } from '../LinkMenu'
import { rankName } from '../comparison/chosen'
import { RankName } from '../RankName'
import { opensPlayer } from '../comparison/openPlayers'
import { PlayerIcon } from '../PlayerIcon'
import { RoleDrawing } from '../RoleSymbol'
import { SmurfLabel } from '../Smurf'
import { count, wholeNumber } from '../time'
import { points } from '../values'
import { CorrectRiotId } from './CorrectRiotId'
import { PlayerRole } from './PlayerRole'
import { gamesOf, isOpen, missingOf } from './progress'

export interface CardProps {
  player: TeamPlayer
  /** Opens SCR-profile, here or in a tab. */
  onOpen(tab: boolean): void
  onRole(player: TeamPlayer, role: Role | null): Promise<void>
  onCorrected(riotId: string): void
  attempt: string
  locale: string
}

/** Where the keyboard goes on after "Back". */
export const idOfCard = (player: string) => `teams-player-${player}`

/** A click anywhere opens the player, except on what does something else. The keyboard has the name for it. */
function opens(onOpen: CardProps['onOpen']) {
  const { onClick, onAuxClick, onMouseDown } = opensPlayer(onOpen)
  const only = (then: (event: MouseEvent) => void) => (event: MouseEvent) => {
    if (!(event.target as Element).closest('select, form, .more, .menu')) then(event)
  }
  return { 'data-opens': true, onClick: only(onClick), onAuxClick: only(onAuxClick), onMouseDown: only(onMouseDown) }
}

function Name({ player: { id, name }, onOpen }: Pick<CardProps, 'player' | 'onOpen'>) {
  const { t } = useTranslation()
  // A long word gets smaller letters instead of a break in the middle.
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length))
  return (
    <button id={idOfCard(id)} className="teams-who" type="button" title={t('teams.card.open', { name })} style={{ '--longest': longest } as CSSProperties}>
      {name}
    </button>
  )
}

/** How often, or how many points while the games are not there yet. */
function useOften(locale: string) {
  const { t } = useTranslation()
  return ({ champion: { name }, games, mastery }: TopChampion) =>
    mastery === null
      ? { short: wholeNumber(locale, games), long: `${name}: ${t('stat.games', count(locale, games))}` }
      : { short: points(t, locale, mastery), long: `${name}: ${t('comparison.use.mastery', { n: points(t, locale, mastery) })}` }
}

function Champions({ player: { champions }, attempt, locale, numbers = false }: Pick<CardProps, 'player' | 'attempt' | 'locale'> & { numbers?: boolean }) {
  const often = useOften(locale)
  return (
    <ul className="teams-played">
      {champions.map((each) => {
        const { short, long } = often(each)
        return (
          <li key={each.champion.id} title={long}>
            <Portrait champion={each.champion} attempt={attempt} />
            {numbers && <span aria-hidden="true">{short}</span>}
            <span className="teams-said">{long}</span>
          </li>
        )
      })}
    </ul>
  )
}

function Accounts({ player, onCorrected }: Pick<CardProps, 'player' | 'onCorrected'>) {
  const { t } = useTranslation()
  if (player.me) return <p className="teams-accounts dim">{t('teams.me.accounts')}</p>
  return (
    <ul className="teams-accounts">
      {player.accounts.map((account) => (
        <li key={account.id} title={account.notFound ? undefined : `${account.name}#${account.tag}, ${rankName(t, account.rank)}`}>
          {account.notFound ? <CorrectRiotId account={account} onCorrected={onCorrected} /> : <>{account.name}<span className="tag">#{account.tag}</span></>}
          {/* Else it stands at the name of the player. */}
          {!smurfPlayer(player.accounts).whole && <SmurfLabel smurf={smurfOf(account)} />}
        </li>
      ))}
    </ul>
  )
}

const best = ({ accounts }: TeamPlayer) =>
  accounts.flatMap(({ rank }) => rank ?? []).reduce<Rank | null>((high, rank) => (high && rankValue(high) >= rankValue(rank) ? high : rank), null)

/** One of the first five. spec: SCOUT-032, SCOUT-005, SCOUT-007 */
export function PlayerCard({ player, onOpen, onRole, onCorrected, attempt, locale }: CardProps) {
  const { t } = useTranslation()
  const { captain, champions, games, expected, gamesInRole, state } = player
  const first = champions[0]?.champion
  const rank = best(player)
  const open = isOpen(player)
  return (
    <li className="teams-card" {...opens(onOpen)}>
      <div className="face">{first && <Artwork key={first.id} champion={first} attempt={attempt} />}</div>
      <PlayerRole {...{ player, onRole }} />
      {captain && <small className="captain">{t('teams.captain')}</small>}
      <div className="in">
        <div className="teams-head">
          <PlayerIcon accounts={player.accounts} name={player.name} attempt={attempt} />
          <Name {...{ player, onOpen }} />
        </div>
        {/* Before Riot has answered, nobody knows whether there is one. */}
        {(rank || state === 'loaded') && <span><RankName rank={rank} /></span>}
        <SmurfLabel smurf={smurfPlayer(player.accounts).whole} ofPlayer />
        {(state !== 'notFound' || games > 0) && (
          <span className="dim" title={!open && games > 0 ? t('teams.games.role', { ...count(locale, games), role: wholeNumber(locale, gamesInRole) }) : undefined}>
            {gamesOf(t, locale, player)}
          </span>
        )}
        {champions.length > 0 && <Champions {...{ player, attempt, locale }} numbers />}
        <Accounts {...{ player, onCorrected }} />
        {open && expected > 0 && (
          <span className="teams-bar">
            <i style={{ width: `${(100 * games) / expected}%` }} />
          </span>
        )}
      </div>
      {/* In the corner, so that it takes no room from the name. Last, so that the name comes first. spec: ACC-016.S5 */}
      {player.linkAccount && <LinkMenu accountId={player.linkAccount} label={t('links.of', { name: player.name })} />}
    </li>
  )
}

/** The place of a role that nobody has. `role`: null as long as somebody is there whose role is not known. spec: SCOUT-032.S6 */
export function EmptyCard({ role, onChange }: { role: Role | null; onChange(): void }) {
  const { t } = useTranslation()
  return (
    <li className="teams-card" data-empty>
      <button type="button" onClick={onChange}>
        <span className="teams-role" title={role ? t(`role.${role}`) : undefined}>
          <RoleDrawing role={role} />
        </span>
        <span>{role ? t('teams.card.nobody', { role: t(`role.${role}`) }) : t('teams.card.free')}</span>{' '}
        <span className="change">{t('teams.change')}</span>
      </button>
    </li>
  )
}

interface SubstitutesProps extends Omit<CardProps, 'player' | 'onOpen'> {
  players: TeamPlayer[]
  opensAs(player: TeamPlayer): CardProps['onOpen']
}

/** spec: SCOUT-032.S5 */
export function Substitutes({ players, opensAs, onRole, onCorrected, attempt, locale }: SubstitutesProps) {
  const { t } = useTranslation()
  const chip = (player: TeamPlayer) => {
    const onOpen = opensAs(player)
    return (
      <li key={player.id} {...opens(onOpen)}>
        <PlayerRole {...{ player, onRole }} />
        <Name {...{ player, onOpen }} />
        {player.captain && <small className="dim">{t('teams.captain')}</small>}
        <SmurfLabel smurf={smurfPlayer(player.accounts).whole} ofPlayer />
        {player.champions.length > 0 && <Champions {...{ player, attempt, locale }} />}
        {isOpen(player) && <small className="dim">{gamesOf(t, locale, player)}</small>}
        {missingOf(player).map((account) => (
          <CorrectRiotId key={account.id} account={account} onCorrected={onCorrected} />
        ))}
      </li>
    )
  }
  return (
    <section className="teams-subs" aria-label={t('teams.substitutes')}>
      <h3>{t('teams.substitutes')}</h3>
      <ul>{players.map(chip)}</ul>
    </section>
  )
}
