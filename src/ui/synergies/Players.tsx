import { useTranslation } from 'react-i18next'
import { DUO_COLOURED, DUO_QUEUES, type Duo, type DuosPage } from '../../core/synergy'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { WinRate } from '../WinRate'
import { Percent, type Shared } from './common'
import { stays } from '../stays'

/** spec: SYN-008 */
export function Players(props: Shared & { onTeams(): void }) {
  const { view, onView, changes, onTeams } = props
  const { t } = useTranslation()
  const page = useAnswer(() => window.api.getDuos(view.queue), [view.queue, changes])
  if (page === undefined) return null
  if (page === null || page.players.length < 2) {
    return (
      <section className="panel">
        <p>{t(page === null ? 'syn.players.noTeam' : 'syn.players.one')}</p>
        <button type="button" onClick={onTeams}>
          {t('syn.players.toTeams')}
        </button>
      </section>
    )
  }
  return (
    <>
      <div ref={stays} className="synFilters stays">
        <div className="choice" role="group" aria-label={t('syn.queue')}>
          {DUO_QUEUES.map((queue) => (
            <button key={queue} type="button" aria-pressed={view.queue === queue} onClick={() => onView({ queue })}>
              {t(`syn.queue.${queue}`)}
            </button>
          ))}
        </div>
      </div>
      {/* spec: SYN-008.S7 */}
      {page.loading && <p role="status">{t('syn.players.loading')}</p>}
      <Matrix page={page} {...props} />
      {/* spec: SYN-008.S6 */}
      <p className="hint advice">{t('syn.players.noAdvice')}</p>
    </>
  )
}

function Matrix({ page, view, onView, locale }: Shared & { page: DuosPage }) {
  const { t } = useTranslation()
  const { players, duos, groups } = page
  const rate = (wins: number, games: number) => (100 * wins) / games
  const games = (count: number) => t('syn.games', { count, n: wholeNumber(locale, count) })
  const duoOf = (a: number, b: number) => duos.find((duo) => duo.a === Math.min(a, b) && duo.b === Math.max(a, b))!
  const open = duos.find((duo) => duo.a === view.duo[0] && duo.b === view.duo[1]) ?? duos[0]!
  return (
    <>
      <div className="playersGrid">
        <section className="panel flush" aria-label={t('syn.matrix')}>
          <header>
            <h2>{t('syn.matrix')}</h2>
          </header>
          <table className="synTable matrix">
            <thead>
              <tr>
                <td />
                {players.map(({ id, name }) => (
                  <th key={id} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {players.map((player, row) => (
                <tr key={player.id}>
                  <th scope="row">{player.name}</th>
                  {players.map((other, column) => {
                    if (row === column) {
                      return (
                        <td key={other.id} className="own" title={t('syn.matrix.alone', { name: player.name })}>
                          {player.games > 0 && <Percent value={rate(player.wins, player.games)} locale={locale} />}
                          <small>{games(player.games)}</small>
                        </td>
                      )
                    }
                    const duo = duoOf(row, column)
                    const { together } = duo
                    return (
                      <td key={other.id}>
                        <button
                          type="button"
                          className="quiet"
                          aria-pressed={duo === open}
                          aria-label={t('syn.matrix.pair', { a: player.name, b: other.name, count: together.games })}
                          onClick={() => onView({ duo: [duo.a, duo.b] })}
                        >
                          {together.games === 0 ? (
                            <span className="hint">{t('source.none')}</span>
                          ) : together.games < DUO_COLOURED ? (
                            // spec: SYN-008.S4
                            <Percent value={rate(together.wins, together.games)} locale={locale} />
                          ) : (
                            <WinRate value={rate(together.wins, together.games)} games={together.games} digits={0} locale={locale} />
                          )}
                          <small>{games(together.games)}</small>
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="foot">
            <span className="hint">{t('syn.matrix.about')}</span>
          </p>
        </section>
        <Pair duo={open} {...{ page, view, locale }} />
      </div>
      <section className="panel flush" aria-label={t('syn.groups')}>
        <header>
          <h2>{t('syn.groups')}</h2>
        </header>
        {groups.length === 0 ? (
          <p className="note">{t('syn.groups.none')}</p>
        ) : (
          <table className="synTable">
            <thead>
              <tr>
                <th>{t('syn.groups.together')}</th>
                <th className="number">{t('syn.column.games')}</th>
                <th className="number">{t('syn.column.won')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr key={group.players.join()}>
                  <th scope="row">{group.players.map((place) => players[place]!.name).join(', ')}</th>
                  <td className="number">{wholeNumber(locale, group.games)}</td>
                  <td className="number">
                    <WinRate value={rate(group.wins, group.games)} games={group.games} digits={0} locale={locale} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}

/** spec: SYN-008.S1, SYN-008.S2 */
function Pair({ duo, page, view, locale }: { duo: Duo; page: DuosPage; view: Shared['view']; locale: string }) {
  const { t } = useTranslation()
  const [a, b] = [page.players[duo.a]!.name, page.players[duo.b]!.name]
  const { together, range, expected } = duo
  const line = (name: string, { games, wins }: { games: number; wins: number }) => (
    <div>
      <dt>{name}</dt>
      <dd>
        {t('syn.games', { count: games, n: wholeNumber(locale, games) })} {games > 0 && <WinRate value={(100 * wins) / games} games={games} digits={0} locale={locale} />}
      </dd>
    </div>
  )
  return (
    <section className="panel flush duoOpen" aria-label={t('syn.duo', { a, b })}>
      <header>
        <h2>{t('syn.duo', { a, b })}</h2>
        {duo.verdict && <span className={`verdict ${duo.verdict}`}>{t(`syn.duo.${duo.verdict}`)}</span>}
      </header>
      <div className="body">
        {together.games === 0 || !range ? (
          <p>{t('syn.duo.none')}</p>
        ) : (
          <>
            <p className="wonTogether">
              <Percent value={(100 * together.wins) / together.games} locale={locale} /> {t('syn.duo.won', { count: together.games, n: wholeNumber(locale, together.games) })}
            </p>
            <p>{t('syn.duo.range', { low: Math.round(range[0]), high: Math.round(range[1]) })}</p>
            <p>{expected === null ? t('syn.duo.noAlone') : t('syn.duo.expected', { n: Math.round(expected) })}</p>
          </>
        )}
        <dl className="steps">
          {view.queue !== 'flex' && line(t('queue.solo'), duo.solo)}
          {view.queue !== 'solo' && line(t('queue.flex'), duo.flex)}
          {line(t('syn.duo.without', { name: a, other: b }), duo.alone[0])}
          {line(t('syn.duo.without', { name: b, other: a }), duo.alone[1])}
        </dl>
      </div>
    </section>
  )
}
