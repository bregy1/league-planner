import { useId, useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion as ChampionData } from '../../core/types'
import { BringBack, Restored } from '../Backup'
import { AskAiButton } from '../chat/AskAiButton'
import { DataPlace } from '../DataPlace'
import { GameList, PAGE } from '../GameList'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type OfProfile, type OpensChampions, type PageProps } from '../PageBar'
import { AllAccounts, useAllAccounts } from '../profile/AllAccounts'
import { Champions } from '../profile/Champions'
import { CombinedMark } from '../profile/Combined'
import { Normals, NormalsSwitch, showNormals } from '../profile/Normals'
import { PastSeasons } from '../profile/PastSeasons'
import { ProfileName, toTitle } from '../profile/ProfileName'
import { panelOf, QueueTabs } from '../profile/QueueTabs'
import { RanksOfOne, RanksOfSeveral } from '../profile/Ranks'
import { Record } from '../profile/Record'
import { Roles } from '../profile/Roles'
import { SharedPool } from '../shared/SharedPool'
import { useAnswer } from '../useAnswer'

interface Props extends PageProps, OpensChampions {
  /** Where the own data is. spec: SET-022 */
  folder?: string
  /** A saved file was brought back from the empty profile just now: the name of the file with the data of before. spec: SET-027.S3 */
  restored?: string
  /** The profile of a player, with the head of the page that goes with it. Without it, the own accounts. */
  profile?: OfProfile
}

/**
 * SCR-overview, and SCR-profile: one account, several of them together, or all of them side by side.
 * spec: STAT-001 to STAT-008, STAT-011, STAT-021, STAT-024, STAT-030, STAT-034 to STAT-038, ACC-009.S1, ACC-017, SCOUT-037
 */
export function Overview({ folder, restored, profile, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onFilters, onChampion } = page
  const tabs = useId()
  const [recent, setRecent] = useState(PAGE)
  const [wantsAll, showAll] = useAllAccounts(profile?.of.player)
  // spec: STAT-038.S1
  const all = wantsAll && accounts.length > 1
  /** This page counts all roles, so a role chosen elsewhere must not empty the page that opens (A-42). */
  const openChampion = (champion: ChampionData) => onChampion(champion, { ...filters, role: null })
  const { queue } = filters
  // spec: STAT-034.S4
  const canShowNormals = queue === null
  const withNormals = showNormals.use() && canShowNormals
  const data = useAnswer(() => window.api.getOverview(filters, recent, profile?.of, withNormals), [filters, recent, accounts, sync, withNormals])
  const shown = data !== undefined
  useLayoutEffect(() => {
    if (shown) profile?.onShown?.()
  }, [shown])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  const ticked = accounts.filter((account) => account.selected)
  const together = ticked.length > 1
  /** spec: STAT-037.S5, STAT-038.S7 */
  function showOnly(id: string) {
    page.onSelectOnly(id)
    showAll(false)
    toTitle()
  }
  const record = data.kind === 'numbers' && <Record wins={data.wins} losses={data.losses} locale={locale} />
  const mark = <CombinedMark {...{ ticked, locale }} />
  const pool = profile?.other && <SharedPool player={profile.of.player} changes={[sync, status]} {...{ attempt, locale }} />
  const noNumbers = data.kind === 'empty' && (
    <>
      <NoNumbers {...page} reason={data.reason} ofProfile={profile !== undefined} />
      {/* spec: SET-022.S1, SET-022.S4 */}
      {data.reason === 'noAccount' && folder !== undefined && (
        <section className="panel">
          <h2>{t('place.title')}</h2>
          <DataPlace folder={folder} />
          {/* spec: SET-027.S9 — a new PC. */}
          <div className="row">
            <BringBack locale={locale} aiWriting={false} from="overview" />
          </div>
        </section>
      )}
    </>
  )
  return (
    <>
      <PageBar
        {...page}
        page="overview"
        {...profile?.bar}
        scope={data}
        picture={data.kind === 'numbers' ? data.mostPlayed[0]?.champion : null}
        filterBy={['period']}
        ownFilter={data.kind === 'numbers' && <AskAiButton about={{ kind: 'profile', filters, of: profile?.of ?? null }} subject={{ kind: 'profile', name: profile?.other ? (profile.bar.name ?? null) : null }} />}
        tabs={ticked.length > 0 && <QueueTabs id={tabs} games={data.byQueue} {...{ queue, locale }} onQueue={(next) => onFilters({ ...filters, queue: next })} />}
      >
        {(ticked.length > 0 || profile) && (
          <ProfileName {...{ accounts, attempt, locale }} name={profile?.bar.name} onOnly={showOnly} all={all} player={profile?.of.player} strengths={profile?.strengths} />
        )}
      </PageBar>
      {restored !== undefined && <Restored kept={restored} focus alone />}
      {ticked.length === 0 ? (
        <>
          {noNumbers}
          {pool}
        </>
      ) : all ? (
        <div className="allAccounts" {...panelOf(tabs, queue)}>
          <AllAccounts {...{ accounts, sync, filters, attempt, locale }} of={profile?.of} onOnly={showOnly} onChampion={openChampion} />
          {noNumbers}
          <PastSeasons {...{ ticked, locale }} past={data.past} onOnly={showOnly} />
        </div>
      ) : (
        <div className="profile" {...panelOf(tabs, queue)}>
          <div className="left">
            {together ? (
              <>
                <RanksOfSeveral {...{ accounts, locale }} chosen={queue} onOnly={showOnly} />
                {record && (
                  <section className="panel flush" aria-label={t('stat.record')}>
                    <header>
                      <h2>{t('stat.record')}</h2>
                      {mark}
                    </header>
                    {record}
                  </section>
                )}
              </>
            ) : (
              <>
                <RanksOfOne {...{ accounts, locale }} chosen={queue} history={data.history}>
                  {record}
                </RanksOfOne>
              </>
            )}
            <PastSeasons {...{ ticked, locale }} past={data.past} onOnly={showOnly} />
            {data.kind === 'numbers' && <Roles roles={data.roles} {...{ ticked, locale }} />}
            {pool}
          </div>
          <div className="right">
            {data.kind === 'empty' ? noNumbers : <Champions {...data} {...{ ticked, attempt, locale }} onOpen={openChampion} />}
            {/* spec: STAT-034.S6 */}
            {(data.kind === 'numbers' || canShowNormals) && (
              <GameList
                title={t('stat.recent')}
                mark={mark}
                tools={
                  <>
                    {profile?.gameTools}
                    {canShowNormals && <NormalsSwitch />}
                  </>
                }
                note={
                  withNormals &&
                  data.normals && (
                    <Normals
                      normals={data.normals}
                      onLoad={() => void window.api.loadNormals(profile?.of)}
                      onStop={() => void window.api.stopNormals(profile?.of)}
                      locale={locale}
                    />
                  )
                }
                games={data.recent}
                all={data.listed}
                onMore={() => setRecent(recent + PAGE)}
                onChampion={openChampion}
                profile={profile}
                // spec: STAT-037.S4, STAT-037.S7
                account={together ? showOnly : false}
                {...{ accounts, attempt, locale }}
              />
            )}
          </div>
        </div>
      )}
    </>
  )
}
