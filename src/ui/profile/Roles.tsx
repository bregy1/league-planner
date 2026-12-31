import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../../core/match'
import type { Account, Group } from '../../core/types'
import { RoleDrawing } from '../RoleSymbol'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'
import { WinRate } from '../WinRate'
import { CombinedMark } from './Combined'

/** The played roles, the most played first. spec: STAT-035.S4 */
export function Roles({ roles, ticked, locale }: { roles: Group[]; ticked: Account[]; locale: string }) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting(
    {
      role: ({ key }: Group) => ROLES.indexOf(key as Role),
      games: ({ games }) => games,
      winRate: ({ winRate }) => winRate,
    },
    { column: 'games', descending: true },
  )
  if (roles.length === 0) return null
  return (
    <section className="panel flush" aria-label={t('profile.roles')}>
      {ticked.length > 1 && (
        <header>
          <h2>{t('profile.roles')}</h2>
          <CombinedMark {...{ ticked, locale }} />
        </header>
      )}
      <table className="games">
        <thead>
          <tr>
            <SortHeading {...by} column="role" text={t('stat.by.role')} rising />
            <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
            <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
          </tr>
        </thead>
        <tbody>
          {sorted(roles).map(({ key, games, winRate }) => (
            <tr key={key}>
              <th scope="row">
                <span className="roleName">
                  <RoleDrawing role={key as Role} />
                  {t(`role.${key}`)}
                </span>
              </th>
              <td className="number">{wholeNumber(locale, games)}</td>
              <td className="number">
                <WinRate value={winRate} games={games} locale={locale} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
