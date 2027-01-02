import type { ReactNode } from 'react'
import type { Role } from '../../core/match'
import { LABEL_GAMES, type ArenaPlaces, type LabelRow, type NormalRole } from '../../core/modes'
import { RoleDrawing } from '../RoleSymbol'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'
import { show } from '../values'
import { WinRate } from '../WinRate'
import { rateOf, type Words } from './columns'

interface BoxProps {
  words: Words
  mark: ReactNode
}

/** How often each role was played, here and in ranked. spec: MODE-003.S3 */
export function NormalRoles({ roles, words: { t, locale }, mark }: BoxProps & { roles: NormalRole[] }) {
  const { sorted, by } = useSorting(
    { games: ({ games }: NormalRole) => games, winRate: rateOf, share: ({ share }) => share, ranked: ({ ranked }) => ranked },
    { column: 'games', descending: true },
  )
  if (roles.length === 0) return null
  const share = (value: number | null) => show(t, locale, 'winRate', value, 0)
  return (
    <section className="panel flush splits" aria-label={t('modes.roles')}>
      <header>
        <h2>{t('modes.roles')}</h2>
        {mark}
      </header>
      <table className="games">
        <thead>
          <tr>
            <th scope="col">{t('stat.by.role')}</th>
            <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
            <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
            <SortHeading {...by} column="share" text={t('modes.share.column')} className="number" />
            <SortHeading {...by} column="ranked" text={t('modes.inRanked')} meaning={t('modes.roles.ranked.meaning')} className="number" />
          </tr>
        </thead>
        <tbody>
          {sorted(roles).map((row) => (
            <tr key={row.role}>
              <th scope="row">
                <span className="roleName">
                  <RoleDrawing role={row.role as Role} />
                  {t(`role.${row.role}`)}
                </span>
              </th>
              <td className="number">{wholeNumber(locale, row.games)}</td>
              <td className="number">
                <WinRate value={rateOf(row)} games={row.games} locale={locale} />
              </td>
              <td className="number">{share(row.share)}</td>
              <td className="number">{share(row.ranked)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** spec: MODE-004.S1, MODE-004.S2 */
export function AramLabels({ labels, names, words: { t, locale }, mark }: BoxProps & { labels: LabelRow[]; names: Record<string, string> }) {
  const nameOf = ({ label }: LabelRow) => names[label] ?? t(`label.${label}`)
  const { sorted, by } = useSorting({ name: nameOf, games: ({ games }: LabelRow) => games, winRate: rateOf }, { column: 'games', descending: true })
  const n = wholeNumber(locale, LABEL_GAMES)
  return (
    <section className="panel flush splits" aria-label={t('modes.labels')}>
      <header>
        <h2>{t('modes.labels')}</h2>
        {mark}
      </header>
      {labels.length === 0 ? (
        <p className="note">{t('modes.labels.none', { n })}</p>
      ) : (
        <>
          <p className="mo-note">{t('modes.labels.note', { n })}</p>
          <Scroll rows={labels.length} label={t('modes.labels')}>
            <table className="games">
              <thead>
                <tr>
                  <SortHeading {...by} column="name" text={t('modes.label')} rising />
                  <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
                  <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
                </tr>
              </thead>
              <tbody>
                {sorted(labels).map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{nameOf(row)}</th>
                    <td className="number">{wholeNumber(locale, row.games)}</td>
                    <td className="number">
                      <WinRate value={rateOf(row)} games={row.games} locale={locale} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </>
      )}
    </section>
  )
}

/** How often each place was reached, the upper half green. spec: MODE-005.S3 */
export function Places({ places, games, note, words: { t, locale }, mark }: BoxProps & { places: ArenaPlaces; games: number; note: ReactNode }) {
  const most = Math.max(1, ...places.map((each) => each.games))
  return (
    <section className="panel flush learn" aria-label={t('modes.places')}>
      <header>
        <h2>{t('modes.places')}</h2>
        {mark}
      </header>
      {note}
      <ol className="mo-places">
        {places.map(({ place, games: reached }) => (
          <li key={place} className={place <= places.length / 2 ? 'mo-won' : 'mo-lost'}>
            <span className="mono">{t('stat.place.short', { n: place })}</span>
            <i aria-hidden="true">
              <b style={{ inlineSize: `${(100 * reached) / most}%` }} />
            </i>
            <span className="mono">{wholeNumber(locale, reached)}</span>
            <small className="mono">{show(t, locale, 'winRate', games === 0 ? null : (100 * reached) / games, 0)}</small>
          </li>
        ))}
      </ol>
    </section>
  )
}
