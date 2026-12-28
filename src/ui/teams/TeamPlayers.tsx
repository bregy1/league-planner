import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../../core/match'
import { rankShort } from '../../core/rules'
import type { Team, TeamPlayer, TeamsPage } from '../../core/team'
import { Choice } from '../Choice'
import { count, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { CorrectRiotId } from './CorrectRiotId'
import { FewGames } from './FewGames'
import { LoadAll } from './LoadAll'
import { gamesOf, isOpen, loadedPlayers, waitOf, whatNow } from './progress'

interface Actions {
  /** Null: from their games. */
  onRole(player: TeamPlayer, role: Role | null): Promise<void>
  onCorrected(riotId: string): void
  locale: string
}

interface Props extends Actions {
  team: Team
  page: TeamsPage
  onRenew(): void
  onAll(): void
  onCompare(): void
}

/** The players of the chosen enemy team. spec: SCOUT-005, SCOUT-007, SCOUT-008.S3, SCOUT-011 */
export function TeamPlayers({ team, page, onRenew, onAll, onCompare, ...actions }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { id, name, players } = team
  const { locale } = actions
  const missing = players.flatMap(({ accounts }) => accounts).filter(({ notFound }) => notFound).length
  const open = players.some(isOpen)
  const doing = !open ? 'players' : waitOf(team, page) ? 'waiting' : 'loading'
  const title = missing > 0 ? t('teams.box.notFound', count(locale, missing)) : t(`teams.box.${doing}`)
  const hints = [loadedPlayers(t, locale, team), ...whatNow(t, team, page, now), t(open ? 'teams.box.keepWorking' : 'teams.box.roles')]
  const sum = (of: (player: TeamPlayer) => number) => players.reduce((all, player) => all + of(player), 0)
  const all = sum(({ games, expected }) => Math.max(games, expected))
  const games = sum((player) => player.games)
  return (
    <section className="panel flush teams-box" aria-label={t('teams.box', { name })} data-team={id}>
      <header>
        <h2 tabIndex={-1}>
          {title} · <span className="mine">{name}</span>
        </h2>
        <span className="hint">{hints.join(' · ')}</span>
        <div className="teams-buttons">
          <Tip text={t('teams.box.renew.meaning')} label={t('teams.box.renew.of', { name })} onClick={onRenew}>
            {t('teams.box.renew')}
          </Tip>
          <LoadAll team={team} label={t('teams.all.of', { name })} onAll={onAll} />
          <button type="button" onClick={onCompare}>
            {t('teams.box.compare')}
          </button>
        </div>
      </header>
      <div
        className="teams-progress"
        role="progressbar"
        aria-label={t('teams.box.progress')}
        aria-valuemin={0}
        aria-valuemax={all}
        aria-valuenow={games}
        aria-valuetext={t('sync.progress', { n: wholeNumber(locale, games), all: wholeNumber(locale, all) })}
      >
        <i style={{ width: `${all > 0 ? (100 * games) / all : open ? 0 : 100}%` }} />
      </div>
      <div className="teams-scroll">
        <table className="teams-table teams-players">
          <thead>
            <tr>
              {(['player', 'role', 'accounts', 'state', 'result'] as const).map((column) => (
                <th key={column} scope="col">
                  {t(`teams.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((player) => (
              <Row key={player.id} player={player} {...actions} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Row({ player, onRole, onCorrected, locale }: Actions & { player: TeamPlayer }) {
  const { t } = useTranslation()
  const { name, substitute, accounts, state, games, champions } = player
  const missing = accounts.filter(({ notFound }) => notFound)
  return (
    <tr>
      <th scope="row">
        {name}
        {substitute && <span className="dim"> {t('teams.substitute')}</span>}
      </th>
      <td>
        <PlayerRole player={player} onRole={onRole} />
      </td>
      <td>
        <ul className="teams-accounts">
          {accounts.map(({ id, name, tag, rank }) => (
            <li key={id}>
              <span className="mono mine">
                {name}#{tag}
              </span>{' '}
              <span className="mono dim">{rankShort(rank).text}</span>
            </li>
          ))}
        </ul>
      </td>
      <td>
        <span className="teams-state" data-state={state}>
          {t(`teams.state.${state}`)}
        </span>
      </td>
      <td className="teams-result">
        {(state !== 'notFound' || games > 0) && (
          <p>
            {gamesOf(t, locale, player)}
            {!isOpen(player) && games > 0 && (
              <>
                , <span className="whole">{t('teams.champions', count(locale, champions))}</span>
              </>
            )}{' '}
            <FewGames {...{ player, locale }} />
          </p>
        )}
        {missing.map((account) => (
          <CorrectRiotId key={account.id} account={account} onCorrected={onCorrected} />
        ))}
      </td>
    </tr>
  )
}

/** spec: SCOUT-011 — the role follows the click at once; the app confirms it when it is stored. */
function PlayerRole({ player, onRole }: { player: TeamPlayer; onRole: Actions['onRole'] }) {
  const { t } = useTranslation()
  const { name, role, chosen } = player
  const [next, setNext] = useState<Role | null>()
  useEffect(() => {
    if (next === chosen.role) setNext(undefined)
  }, [next, chosen.role])
  const mine = next === undefined ? chosen.role : next
  // The entry for "not chosen" names the suggestion, so that the same role can still be chosen for good.
  const named = (each: Role) => t(`role.${each}`)
  const open = mine ? t('teams.role.fromGames') : role ? t('teams.role.suggestion', { role: named(role) }) : t('teams.role.later')

  function choose(value: Role | '') {
    setNext(value || null)
    onRole(player, value || null).catch(() => setNext(undefined))
  }
  return (
    <Choice
      className={`teams-role${mine ? ' mine' : ''}`}
      label={t('teams.role.of', { name })}
      value={mine ?? ''}
      options={[['', open], ...ROLES.map((each) => [each, each === mine ? t('teams.role.byYou', { role: named(each) }) : named(each)] as const)]}
      onChange={choose}
      opensFirst
    />
  )
}
