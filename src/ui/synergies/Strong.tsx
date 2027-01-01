import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { RATINGS, type StrongChampion, type StrongPage } from '../../core/strong'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { Scroll } from '../Scroll'
import { stays } from '../stays'
import { Tick } from '../Tick'
import { decimal, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { WinRate } from '../WinRate'
import { LaneChoice, Signed, TogetherHead, Two, type Shared } from './common'

interface Props extends Shared {
  /** Opens the counters of a champion in a role. */
  onCounter(role: Role, championId: number): void
}

/** What OP.GG calls strong in a patch. spec: SYN-012, SYN-013 */
export function Strong({ view, onView, locale, attempt, changes, onCounter }: Props) {
  const { t } = useTranslation()
  const { lane, strongPatch, strongOurs } = view
  const query = { lane, patch: strongPatch, ours: strongOurs }
  // spec: SYN-012.S6 — what is missing is loaded while the part is open. Nothing is asked about a patch that is over.
  const isNow = strongPatch === null
  useEffect(() => {
    void window.api.wantOnPage(isNow ? { kind: 'pairs', lane } : null)
    return () => void window.api.wantOnPage(null)
  }, [lane, isNow])
  // After the wish, so that the first answer knows that something is being loaded.
  const page = useAnswer(() => window.api.getStrong(query), [JSON.stringify(query), changes])
  if (!page) return null
  const { patch, patches, waits, roles, team, failing } = page
  return (
    <>
      <div ref={stays} className="synFilters stays">
        {/* spec: SYN-013.S1 */}
        {patches.length > 1 && (
          <Choice
            label={t('syn.strong.patch')}
            value={strongPatch ?? ''}
            options={patches.map((each) => [each === newestOf(page) ? '' : each, t('syn.strong.patch.one', { patch: each })] as const)}
            onChange={(value) => onView({ strongPatch: value || null })}
          />
        )}
        {team && <Tick text={t('syn.strong.ours')} meaning={t('syn.strong.ours.meaning')} checked={strongOurs} onChange={(ours) => onView({ strongOurs: ours })} />}
        {/* spec: SYN-013.S3 */}
        {!isNow && <strong className="earlier">{t('syn.strong.earlier', { patch })}</strong>}
      </div>
      <div className="numbers">
        {isNow && waits && (
          <p className="warn" role="status">
            {t(waits.few ? 'syn.strong.few' : 'syn.strong.waits', { patch: waits.patch, last: patch })}
          </p>
        )}
        {failing && <p className="warn">{t('syn.strong.failing')}</p>}
        <p className="hint">
          {t('syn.strong.source')}{' '}
          <button className="link" type="button" title={t('counter.public.open')} onClick={() => void window.api.openSource('opgg')}>
            {t('source.opgg')}
          </button>
          {patch !== null && t('syn.strong.about', { patch })}
        </p>
      </div>
      {patch === null ? (
        <p className="panel note" role="status">
          {t(failing ? 'syn.strong.nothing' : 'syn.strong.loading')}
        </p>
      ) : (
        <>
          <div className="strongRoles">
            {roles.map(({ role, champions, onlyBad }) => (
              <section key={role} className="panel flush" aria-label={t('syn.strong.role', { role: t(`role.${role}`) })}>
                <header>
                  <h2>{t(`role.${role}`)}</h2>
                </header>
                {champions.length === 0 ? (
                  <p className="note">{t(onlyBad ? 'syn.strong.role.onlyBad' : strongOurs ? 'syn.strong.role.ours' : 'syn.strong.role.none')}</p>
                ) : (
                  <Champions champions={champions} marks={!strongOurs} label={t('syn.strong.role', { role: t(`role.${role}`) })} locale={locale} attempt={attempt} onOpen={(championId) => onCounter(role, championId)} />
                )}
              </section>
            ))}
          </div>
          <StrongPairs page={page} view={view} onView={onView} locale={locale} attempt={attempt} />
        </>
      )}
    </>
  )
}

/** What is shown without a choice. While a new patch has too few games, that is the one before. */
const newestOf = ({ patches }: StrongPage) => patches[0]

/** The champions of a role under what they are rated, the best first. spec: SYN-012.S1 */
function Champions({ champions, marks, label, locale, attempt, onOpen }: { champions: StrongChampion[]; /** Ours stand out among the others. */ marks: boolean; label: string; locale: string; attempt: string; onOpen(championId: number): void }) {
  const { t } = useTranslation()
  // Without the sign, which the line above the lists has for all of them: five lists have to fit side by side.
  const rate = (value: number) => (value === 0 ? t('syn.strong.under') : decimal(locale, value, 0))
  return (
    <Scroll rows={champions.length} label={label}>
      <table className="synTable strongTable">
        <thead>
          <tr>
            <th>{t('syn.strong.champion')}</th>
            <th className="number">{t('syn.strong.winRate')}</th>
            <th className="number">{t('syn.strong.pick')}</th>
            <th className="number">{t('syn.strong.ban')}</th>
          </tr>
        </thead>
        {RATINGS.map((rating) => {
          const rated = champions.filter((each) => each.rating === rating)
          return (
            rated.length > 0 && (
              <tbody key={rating}>
                <tr className={`grade ${rating}`}>
                  <th scope="rowgroup" colSpan={4}>
                    {t(`syn.strong.rating.${rating}`)}
                  </th>
                </tr>
                {rated.map(({ champion, moved, winRate, games, pickRate, banRate, players }) => (
                  <tr key={champion.id} className={marks && players.length > 0 ? 'played' : undefined}>
                    <th scope="row">
                      <button type="button" className="quiet pick" title={t('syn.strong.open', { name: champion.name })} onClick={() => onOpen(champion.id)}>
                        <Portrait champion={champion} attempt={attempt} lazy />
                        <span className="named">
                          <span>{champion.name}</span>
                          {players.length > 0 && <PlayedBy names={players.join(', ')} />}
                          {moved !== null && moved !== 0 && <Moved places={moved} />}
                        </span>
                      </button>
                    </th>
                    <td className="number" title={t('syn.games', { count: games, n: wholeNumber(locale, games) })}>
                      {decimal(locale, winRate, 1)}
                    </td>
                    <td className="number">{rate(pickRate)}</td>
                    <td className="number">{rate(banRate)}</td>
                  </tr>
                ))}
              </tbody>
            )
          )
        })}
      </table>
    </Scroll>
  )
}

/** spec: SYN-012.S2 — places won or lost in the role since the patch before. */
function Moved({ places }: { places: number }) {
  const { t } = useTranslation()
  const better = places > 0
  const count = Math.abs(places)
  return (
    <span className={`moved ${better ? 'better' : 'worse'}`}>
      <span aria-hidden="true">
        {better ? '▲' : '▼'}
        {count}
      </span>
      <span className="said">{t(better ? 'syn.strong.better' : 'syn.strong.worse', { count })}</span>
    </span>
  )
}

/** spec: SYN-012.S4 */
function PlayedBy({ names }: { names: string }) {
  const { t } = useTranslation()
  return (
    <small className="ours">
      <span className="said">{t('syn.strong.playedBy')} </span>
      {names}
    </small>
  )
}

/** spec: SYN-012.S3 */
function StrongPairs({ page, view, onView, locale, attempt }: Pick<Props, 'view' | 'onView' | 'locale' | 'attempt'> & { page: StrongPage }) {
  const { t } = useTranslation()
  const { pairs, onlyBadPairs, pairPatches, progress } = page
  const [first, second] = view.lane.split('+').map((role) => t(`role.${role}`))
  const title = t('syn.strong.pairs', { lane: `${first} + ${second}` })
  const toCome = progress !== null && progress.loaded < progress.wanted
  const empty = onlyBadPairs ? 'syn.empty.onlyBad' : view.strongOurs ? 'syn.strong.pairs.ours' : toCome ? 'syn.strong.pairs.toCome' : progress === null ? 'syn.strong.pairs.notKept' : 'syn.empty.none'
  return (
    <section className="panel flush strongPairs" aria-label={title}>
      <header>
        <h2>{title}</h2>
      </header>
      <div className="body">
        <div className="synFilters">
          <LaneChoice view={view} onView={onView} />
        </div>
        <div className="numbers">
          {toCome && <p role="status">{t(progress.loading ? 'syn.strong.progress' : 'syn.strong.progress.later', { n: progress.loaded, all: progress.wanted, role: first })}</p>}
          {pairPatches && <p className="hint">{pairPatches[0] === pairPatches[1] ? t('syn.patch', { patch: pairPatches[0] }) : t('syn.patches', { from: pairPatches[0], to: pairPatches[1] })}</p>}
        </div>
      </div>
      {pairs.length === 0 ? (
        <p className="note">{t(empty)}</p>
      ) : (
        <table className="synTable">
          <thead>
            <tr>
              <th>{t('syn.column.pair')}</th>
              <th>{t('syn.who')}</th>
              <th className="number">{t('syn.strong.winRate')}</th>
              <th className="number">
                <TogetherHead />
              </th>
              <th className="number">{t('syn.column.games')}</th>
              <th>{t('syn.column.sure')}</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(({ a, b, winRate, games, together, sure, players }) => (
              <tr key={`${a.id} ${b.id}`} className={players && !view.strongOurs ? 'played' : undefined}>
                <th scope="row">
                  <Two a={a} b={b} attempt={attempt} />
                </th>
                <td>{players && <span className="ours">{players.map((names) => names.join(', ')).join(' + ')}</span>}</td>
                <td className="number">
                  <WinRate value={winRate} games={games} digits={1} locale={locale} />
                </td>
                <td className="number">
                  <Signed value={together} locale={locale} />
                </td>
                <td className="number">{wholeNumber(locale, games)}</td>
                <td className={`sure ${sure}`}>{t(`syn.sure.${sure}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
