import { useContext, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { GUEST_DAYS, type Guest } from '../../core/guest'
import { ROLES, type RankQueue } from '../../core/match'
import { rankValue } from '../../core/rank'
import { Portrait } from '../Champion'
import { opensPlayer } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { Crest } from '../Crest'
import { LinkMenu } from '../LinkMenu'
import { matchDay, percent } from '../matches/words'
import { Icon } from '../PlayerIcon'
import { RankName } from '../RankName'
import { RoleSymbol } from '../RoleSymbol'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { profileOf } from '../teams'
import { count, day, wholeNumber } from '../time'
import { useNow } from '../useNow'
import { WinRate } from '../WinRate'
import { AddGuestAccount, DeleteGuest } from './Dialogs'
import { Keep } from './Keep'
import { leftOf, loadedOf } from './words'

/** From here on the days that are left stand out. */
const SOON = 3

interface Props {
  guests: Guest[]
  attempt: string
  locale: string
  onDeleted(id: string): void
}

const rate = ({ wins, games }: Guest) => (games > 0 ? (100 * wins) / games : null)

/** All guests, the one that was opened last first. spec: LOOK-004.S1, LOOK-004.S2 */
export function GuestTable({ guests, attempt, locale, onDeleted }: Props) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const openTab = useContext(OpensTabs)
  const [asked, setAsked] = useState<{ guest: Guest; for: 'account' | 'delete' } | null>(null)
  const none = t('source.none')
  const rankOf = (queue: RankQueue) => (guest: Guest) => {
    const rank = guest.ranks[queue]
    return rank ? rankValue(rank) : null
  }
  const { sorted, by } = useSorting(
    {
      name: ({ name }: Guest) => name,
      solo: rankOf('solo'),
      flex: rankOf('flex'),
      role: ({ role }) => role && ROLES.indexOf(role.role),
      games: ({ games }) => games,
      rate,
      last: ({ lastGame }) => lastGame,
      opened: ({ openedAt }) => openedAt,
      // Who is kept stays longest.
      stay: ({ stay }) => (stay.kept ? Number.MAX_SAFE_INTEGER : stay.left),
    },
    { column: 'opened', descending: true },
  )
  const opens = ({ id, name }: Guest) => opensPlayer((behind) => openTab(profileOf(id, name), behind))
  /** Anywhere on the row. What else can be clicked in it does its own. */
  function opensRow(guest: Guest) {
    const { onClick, onAuxClick, onMouseDown } = opens(guest)
    const only = (handler: (event: MouseEvent) => void) => (event: MouseEvent) => {
      if (!(event.target as Element).closest('button, label, .menu, dialog')) handler(event)
    }
    return { 'data-opens': true, onClick: only(onClick), onAuxClick: only(onAuxClick), onMouseDown: only(onMouseDown) }
  }
  const rank = (guest: Guest, queue: RankQueue) => {
    const has = guest.ranks[queue]
    return has ? (
      <span className="gu-rank">
        <Crest tier={has.tier} />
        <span>
          <RankName rank={has} /> <small>{t('profile.points', { n: wholeNumber(locale, has.points) })}</small>
        </span>
      </span>
    ) : (
      none
    )
  }
  function stay({ stay }: Guest) {
    if (stay.kept) return <small>{t('guests.kept')}</small>
    return (
      <>
        <span>{t('guests.until', { date: matchDay(i18n.language, stay.goes, now) })}</span>
        <small className={stay.left <= SOON ? 'gu-soon' : undefined}>{leftOf(t, locale, stay)}</small>
      </>
    )
  }
  return (
    <section className="panel flush gu-list" aria-label={t('nav.guests')}>
      <Scroll rows={guests.length} label={t('nav.guests')}>
        <table className="games">
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('guests.guest')} rising />
              <SortHeading {...by} column="solo" text={t('queue.solo')} />
              <SortHeading {...by} column="flex" text={t('queue.flex')} />
              <SortHeading {...by} column="role" text={t('guests.role')} meaning={t('guests.role.meaning')} rising />
              <th scope="col" data-column="played">
                {t('guests.played')}
              </th>
              <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
              <SortHeading {...by} column="rate" text={t('stat.winRate')} className="number" />
              <SortHeading {...by} column="last" text={t('guests.lastAt')} className="number" />
              <SortHeading {...by} column="opened" text={t('guests.opened')} className="number" />
              <SortHeading {...by} column="stay" text={t('guests.stay')} meaning={t('guests.stay.meaning', { n: GUEST_DAYS })} rising />
              <td />
            </tr>
          </thead>
          <tbody>
            {sorted(guests).map((guest) => (
              <tr key={guest.id} {...opensRow(guest)}>
                <th scope="row" data-column="name">
                  <span className="gu-name">
                    <Icon icon={guest.icon} name={guest.name} attempt={attempt} />
                    <span>
                      <button type="button" {...opens(guest)}>
                        {guest.name}
                      </button>
                      <small>{[guest.accounts.length > 1 && t('guests.accounts', count(locale, guest.accounts.length)), guest.load && loadedOf(t, locale, guest.load)].filter(Boolean).join(', ')}</small>
                    </span>
                  </span>
                </th>
                <td data-column="solo">{rank(guest, 'solo')}</td>
                <td data-column="flex">{rank(guest, 'flex')}</td>
                <td data-column="role">
                  {guest.role ? (
                    <span className="gu-role">
                      <RoleSymbol role={guest.role.role} /> <small>{percent(t, locale, guest.role.share)}</small>
                    </span>
                  ) : (
                    none
                  )}
                </td>
                <td data-column="played">
                  <span className="gu-faces">
                    {guest.champions.map(({ champion, games }) => (
                      <span key={champion.id} title={t('guests.played.of', { name: champion.name, ...count(locale, games) })}>
                        <Portrait champion={champion} attempt={attempt} />
                        <span className="mono" aria-hidden="true">
                          {wholeNumber(locale, games)}
                        </span>
                        <span className="said">{t('guests.played.of', { name: champion.name, ...count(locale, games) })}</span>
                      </span>
                    ))}
                  </span>
                </td>
                <td data-column="games" className="number">{wholeNumber(locale, guest.games)}</td>
                <td data-column="rate" className="number">
                  <WinRate value={rate(guest)} games={guest.games} digits={0} locale={locale} />
                </td>
                <td data-column="last" className="number">{guest.lastGame === null ? none : day(t, locale, guest.lastGame, now)}</td>
                <td data-column="opened" className="number">{day(t, locale, guest.openedAt, now)}</td>
                <td data-column="stay">
                  <span className="gu-stay">
                    <Keep guest={guest} />
                    <span>{stay(guest)}</span>
                  </span>
                </td>
                <td data-column="menu">
                  <LinkMenu
                    accountId={guest.accounts[0]!.id}
                    label={t('account.menu', { name: guest.name })}
                    more={[
                      { text: t('account.add'), onClick: () => setAsked({ guest, for: 'account' }) },
                      { text: t('guests.remove'), onClick: () => setAsked({ guest, for: 'delete' }) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {asked?.for === 'account' && <AddGuestAccount guest={asked.guest} region={asked.guest.accounts[0]!.region} onClose={() => setAsked(null)} />}
      {asked?.for === 'delete' && <DeleteGuest guest={asked.guest} onDeleted={() => onDeleted(asked.guest.id)} onClose={() => setAsked(null)} />}
    </section>
  )
}
