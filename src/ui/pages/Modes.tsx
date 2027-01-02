import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { arenaOf, arenaSizes, evenPlace, percent, SHOWN_MODES, type ModeRow, type Modes as ModesData, type ShownMode } from '../../core/modes'
import { createKept } from '../kept'
import { AramLabels, NormalRoles, Places } from '../modes/Boxes'
import { ChampionBox } from '../modes/ChampionBox'
import { aramColumns, arenaColumns, normalColumns, placeColour, rateOf, type Words } from '../modes/columns'
import { All } from '../modes/All'
import { Numbers, type BigNumber } from '../modes/Numbers'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { CombinedMark } from '../profile/Combined'
import { Normals } from '../profile/Normals'
import { panelOf, TabRow } from '../profile/QueueTabs'
import { hours } from '../reality/Chapter'
import { stays } from '../stays'
import { count, decimal, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { show } from '../values'

/** Null: all of them side by side. */
const shownMode = createKept<ShownMode | null>(null)

/** SCR-modes: normals, ARAM and Arena, which count nowhere else. spec: MODE-001 to MODE-006 */
export function Modes(page: PageProps) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onFilters } = page
  const now = useNow()
  const id = useId()
  const mode = shownMode.use()
  /** How many play together in Arena. Null: as in the last game. */
  const [size, setSize] = useState<number | null>(null)
  const [chosenChampion, setChampion] = useState<number | null>(null)
  const data = useAnswer(() => window.api.getModes(filters.period), [filters.period, accounts, sync])
  if (!data) return null
  const { modes, reason, normals, names } = data
  const words: Words = { t, locale, now }
  const attempt = pictureAttempt(status, sync)
  const mark = <CombinedMark ticked={accounts.filter(({ selected }) => selected)} locale={locale} />
  const loading = normals && <Normals normals={normals} locale={locale} onLoad={() => void window.api.loadNormals()} onStop={() => void window.api.stopNormals()} onAll={() => void window.api.loadNormals(undefined, true)} />

  const sizes = modes ? arenaSizes(modes.arena) : []
  const shownSize = sizes.find((each) => each.size === size) ?? sizes[0]
  /** In another period it may not be there. */
  const champion = modes?.arena.some((game) => game.size === shownSize?.size && game.champion.id === chosenChampion) ? chosenChampion : null
  const arena = mode === 'arena' && modes && shownSize ? { ...arenaOf(modes.arena, shownSize, champion), teams: shownSize.teams } : null
  const row = modes && mode && modes.rows[mode]
  const picture = !modes ? null : arena ? arena.champions[0]!.champion : row ? (row.champions[0]?.champion ?? null) : modes.mostPlayed
  const head = modes && (arena ? arenaHead(words, arena) : row ? (row.games > 0 ? modeHead(words, row) : null) : allHead(words, modes))
  return (
    <>
      <PageBar
        {...page}
        page="modes"
        filterBy={['period']}
        scope={modes ? { kind: 'numbers', accounts: data.accounts, games: modes.games, since: modes.since } : undefined}
        picture={picture}
        tabs={
          modes && (
            <div ref={stays} className="strengthsBar">
              <TabRow
                {...{ id, locale }}
                label={t('modes.tabs')}
                tabs={[null, ...SHOWN_MODES].map((key) => ({ key, text: t(key ? `modes.${key}` : 'modes.all'), games: key ? modes.rows[key].games : modes.games }))}
                chosen={mode}
                onChoose={shownMode.choose}
              />
              {arena && sizes.length > 1 && (
                // spec: MODE-005.S1
                <div className="toggle roles" role="group" aria-label={t('modes.size')}>
                  {sizes.map((each) => (
                    <button
                      key={each.size}
                      type="button"
                      aria-pressed={each === shownSize}
                      onClick={() => {
                        setSize(each.size)
                        setChampion(null)
                      }}
                    >
                      {t('modes.teamsOf', { n: wholeNumber(locale, each.size) })} <span className="mono">{wholeNumber(locale, each.games)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        }
      >
        {head && <Numbers {...head} />}
      </PageBar>
      {modes ? (
        <div className="mo" {...panelOf(id, mode)}>
          {loading}
          {content()}
        </div>
      ) : reason === 'nothing' ? (
        // spec: MODE-006.S1
        <section className="panel flush mo-before" aria-label={t('modes.empty.title')}>
          <h2>{t('modes.empty.title')}</h2>
          <p>{t('modes.empty')}</p>
          {loading}
        </section>
      ) : (
        <NoNumbers {...page} reason={reason!} onFilters={(next) => onFilters({ ...filters, period: next.period })} />
      )}
    </>
  )

  function content(): ReactNode {
    if (!modes) return null
    if (mode === null) return <All {...{ modes, words, mark, attempt }} onMode={shownMode.choose} />
    if (!row || row.games === 0) return <p className="panel">{t('modes.none.of', { mode: t(`modes.${mode}`) })}</p>
    if (mode === 'normal') {
      return (
        <div key={mode} className="mo-two">
          <ChampionBox title={t('modes.champions')} className="champs" rows={modes.normals.champions} columns={normalColumns(words)} {...{ mark, attempt, locale }} />
          <NormalRoles roles={modes.normals.roles} {...{ words, mark }} />
        </div>
      )
    }
    if (mode === 'aram') {
      return (
        <div key={mode} className="mo-two">
          <ChampionBox title={t('modes.champions')} className="champs" rows={row.champions} columns={aramColumns(words)} {...{ mark, attempt, locale }} />
          <AramLabels labels={modes.labels} {...{ names, words, mark }} />
        </div>
      )
    }
    if (!arena) return null
    const chosen = arena.champions.find((each) => each.champion.id === champion)?.champion
    const note = chosen && (
      <p className="mo-note">
        {t('modes.with', { name: chosen.name, ...count(locale, arena.games) })}{' '}
        <button type="button" onClick={() => setChampion(null)}>
          {t('modes.with.all')}
        </button>
      </p>
    )
    return (
      // The other size has other champions.
      <div key={shownSize!.size} className="mo-two">
        <ChampionBox
          title={t('modes.champions')}
          className="champs"
          rows={arena.champions}
          columns={arenaColumns(words, arena.teams)}
          chosen={{ id: champion, hint: (name) => t('modes.choose', { name }), onChoose: setChampion }}
          {...{ mark, attempt, locale }}
        />
        <div>
          <Places places={arena.places} games={arena.games} {...{ note, words, mark }} />
          <ChampionBox title={t('modes.partners')} className="splits" rows={arena.partners} columns={arenaColumns(words, arena.teams, true)} {...{ note, mark, attempt, locale }} />
        </div>
      </div>
    )
  }
}

interface Head {
  big: BigNumber
  others: BigNumber[]
}

/** spec: MODE-001.S1, MODE-001.S2 */
function allHead(words: Words, { seconds, ranked }: ModesData): Head {
  const { t, locale } = words
  return {
    big: {
      text: t('modes.time'),
      value: hours(words, seconds),
      long: true,
      below: ranked && t('modes.share', { share: show(t, locale, 'winRate', percent(seconds, seconds + ranked.seconds), 0), ranked: hours(words, ranked.seconds) }),
    },
    others: [],
  }
}

function modeHead(words: Words, row: ModeRow): Head {
  const { t, locale } = words
  const n = (value: number) => wholeNumber(locale, value)
  return {
    big: {
      text: t('stat.winRate'),
      value: show(t, locale, 'winRate', rateOf(row)),
      below: (
        <>
          {t('stat.record')} <span className="mono">{`${n(row.wins)}–${n(row.games - row.wins)}`}</span>
        </>
      ),
    },
    others: [
      { text: t('stat.kda'), value: show(t, locale, 'kda', row.kda) },
      { text: t('modes.time.column'), value: hours(words, row.seconds) },
      { text: t('modes.champions'), value: n(row.champions.length) },
    ],
  }
}

/** spec: MODE-005.S2 */
function arenaHead(words: Words, { all, champions, teams }: Pick<ReturnType<typeof arenaOf>, 'all' | 'champions'> & { teams: number }): Head {
  const { t, locale } = words
  const n = (value: number) => wholeNumber(locale, value)
  const share = (part: number) => show(t, locale, 'winRate', percent(part, all.games), 0)
  return {
    big: { text: t('modes.place'), value: decimal(locale, all.place, 1), colour: placeColour(all.place, teams), below: t('modes.even', { n: decimal(locale, evenPlace(teams), 1) }) },
    others: [
      { text: t('modes.upper'), value: share(all.upper), below: t('modes.ofGames', { n: n(all.upper), all: n(all.games) }) },
      { text: t('modes.firsts'), value: n(all.firsts), below: share(all.firsts) },
      { text: t('stat.kda'), value: show(t, locale, 'kda', all.kda) },
      { text: t('modes.champions'), value: n(champions.length) },
    ],
  }
}
