import { useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { highestRank } from '../../core/rank'
import type { Champion as ChampionData } from '../../core/types'
import { Champion } from '../Champion'
import { DataPlace } from '../DataPlace'
import { GameList, PAGE } from '../GameList'
import { HighestRank } from '../HighestRank'
import { SeenRanks } from '../SeenRanks'
import { Lead } from '../Lead'
import { NoNumbers } from '../NoNumbers'
import { PlayedBox } from '../PlayedBox'
import { ProfileName } from '../ProfileName'
import { PageBar, pictureAttempt, type OfProfile, type OpensChampions, type PageProps } from '../PageBar'
import { BestChampions } from '../BestChampions'
import { ShortTable } from '../ShortTable'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

/** Champions listed before all are asked for. */
const FIRST = 7

interface Props extends PageProps, OpensChampions {
  /** Opens the statistics by champion (STAT-011.S2). Only the own ones have them, while the page is shown (SET-021). */
  onAllChampions?(): void
  /** Where the own data is. spec: SET-022 */
  folder?: string
  /** The profile of a player, with the head of the page that goes with it. Without it, the own accounts. */
  profile?: OfProfile
}

/** SCR-overview, and SCR-profile. spec: STAT-001 to STAT-009, STAT-011, STAT-020, STAT-021, STAT-024, ACC-009.S1, SCOUT-037 */
export function Overview({ onAllChampions, folder, profile, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onChampion } = page
  const [recent, setRecent] = useState(PAGE)
  const [all, setAll] = useState(false)
  /** This page counts all roles, so a role chosen elsewhere must not empty the page that opens (A-42). */
  const openChampion = (champion: ChampionData) => onChampion(champion, { ...filters, role: null })
  const data = useAnswer(() => window.api.getOverview(filters, recent, profile?.of), [filters, recent, accounts, sync])
  const shown = data !== undefined
  useLayoutEffect(() => {
    if (shown) profile?.onShown?.()
  }, [shown])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  const played = data.kind === 'numbers' ? data.mostPlayed : []
  const best = highestRank(accounts, filters.queue)
  const canExpand = played.length > FIRST
  const ticked = accounts.filter((account) => account.selected)
  const box = data.played && (
    <PlayedBox played={data.played} queue={filters.queue} stored={new Set(accounts.flatMap((account) => account.queues))} locale={locale} />
  )
  return (
    <>
      <PageBar {...page} page="overview" {...profile?.bar} scope={data} picture={played[0]?.champion}>
        {(data.kind === 'numbers' || best || data.history || ticked.length > 0) && (
          <div className="leads">
            {ticked.length > 0 && <ProfileName accounts={ticked} name={profile?.other ? profile.bar.inside : undefined} attempt={attempt} />}
            {data.kind === 'numbers' && <Lead {...data} locale={locale} ofOther={profile?.other} />}
            {best && <HighestRank {...{ best, accounts, locale }} chosen={filters.queue} ofOther={profile?.other} />}
            {data.history && <SeenRanks {...{ accounts, locale }} history={data.history} />}
          </div>
        )}
      </PageBar>
      {data.kind === 'empty' ? (
        <>
          {box}
          <NoNumbers {...page} reason={data.reason} ofProfile={profile !== undefined} />
          {/* spec: SET-022.S1, SET-022.S4 */}
          {data.reason === 'noAccount' && folder !== undefined && (
            <section className="panel">
              <h2>{t('place.title')}</h2>
              <DataPlace folder={folder} />
            </section>
          )}
        </>
      ) : (
        <>
          {box}
          <div className={all && canExpand ? 'pair champions long' : 'pair champions'}>
            <section className="panel flush champs most" aria-label={t('stat.mostPlayed')}>
              <header>
                <h2>{t('stat.mostPlayed')}</h2>
                {canExpand && (
                  <button className="quiet" type="button" onClick={() => setAll(!all)}>
                    {all ? t('stat.mostPlayed.fewer') : t('stat.mostPlayed.all', { n: wholeNumber(locale, played.length) })}
                  </button>
                )}
                {onAllChampions && (
                  <button className="quiet" type="button" onClick={onAllChampions}>
                    {t('stat.mostPlayed.open')}
                  </button>
                )}
              </header>
              <ShortTable
                title={t('stat.mostPlayed')}
                heading={t('stat.by.champion')}
                blocks={[all ? played : played.slice(0, FIRST)]}
                start={{ column: 'games', descending: true }}
                name={({ champion }) => <Champion champion={champion!} attempt={attempt} onOpen={openChampion} />}
                mastery={data.mastery}
                locale={locale}
              />
            </section>
            <section className="panel flush splits queues" aria-label={t('stat.splits')}>
              <header>
                <h2>{t('stat.splits')}</h2>
              </header>
              <ShortTable
                title={t('stat.splits')}
                heading={t('stat.splits.name')}
                blocks={[data.queues, data.roles]}
                name={({ key }) => (data.queues.some((queue) => queue.key === key) ? t(`queue.${key}`) : t(`role.${key}`))}
                locale={locale}
              />
            </section>
          </div>
          <BestChampions {...{ played, attempt, locale }} onOpen={openChampion} />
          <GameList
            title={t('stat.recent')}
            games={data.recent}
            all={data.games}
            onMore={() => setRecent(recent + PAGE)}
            onChampion={openChampion}
            {...{ accounts, attempt, locale }}
          />
        </>
      )}
    </>
  )
}
