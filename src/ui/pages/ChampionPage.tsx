import { useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EVEN } from '../../core/stats'
import type { Champion, OpponentKind } from '../../core/types'
import { GameList, PAGE } from '../GameList'
import { Lead } from '../Lead'
import { Matchups } from '../Matchups'
import { NoNumbers } from '../NoNumbers'
import { ALL_FILTERS, PageBar, pictureAttempt, type OfProfile, type PageProps } from '../PageBar'
import type { Page } from '../Shell'
import { Situations } from '../Situations'
import { count, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import type { OpenGame } from './GamePage'

interface Props extends PageProps {
  champion: Champion
  /** The page it was opened from, and the way back there (STAT-015.S3). */
  from: Page
  onBack(): void
  opponents: OpponentKind
  onOpponents(kind: OpponentKind): void
  onGame(game: OpenGame): void
  /** As on the profile it was opened from. */
  profile?: OfProfile
}

/** SCR-champion, in the place of the page it was opened from. spec: STAT-007, STAT-015 to STAT-019, STAT-021, STAT-022 */
export function ChampionPage({ champion, from, onBack, opponents, onOpponents, onGame, profile, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const [recent, setRecent] = useState(PAGE)
  const data = useAnswer(async () => {
    // What a row says depends on the kind of opponent, so both change together.
    return { ...(await window.api.getChampion(filters, champion.id, opponents, recent, profile?.of)), opponents }
  }, [filters, opponents, recent, accounts, sync])
  const shown = data !== undefined
  useLayoutEffect(() => {
    if (shown) profile?.onShown?.()
  }, [shown])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  return (
    <>
      <PageBar {...page} page={from} {...profile?.bar} inside={champion.name} onBack={onBack} scope={data} picture={champion} filterBy={ALL_FILTERS} takesFocus>
        {data.kind === 'numbers' && <Lead {...data} locale={locale} ofOther={profile?.other} />}
      </PageBar>
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} champion={champion} ofProfile={profile !== undefined} />
      ) : (
        <>
          <Matchups matchups={data.matchups} shown={data.opponents} chosen={opponents} onChoose={onOpponents} {...{ attempt, locale }} ofOther={profile?.other} />
          <div className="pair">
            <Situations
              title={t('lane')}
              hint={
                data.lane.games > 0 && data.lane.games < data.games
                  ? t('stat.part', { n: wholeNumber(locale, data.lane.games), ...count(locale, data.games, 'all') })
                  : t('lane.hint', { context: profile?.other ? 'profile' : undefined })
              }
              heading={t('lane.heading')}
              rows={data.lane.rows.map((situation) => ({
                name: t(`lane.${situation.key}`),
                note: t(`lane.${situation.key}.note`, { n: wholeNumber(locale, EVEN) }),
                situation,
              }))}
              none={data.lane.games === 0 ? t('lane.unknown') : undefined}
              locale={locale}
              ofOther={profile?.other}
            />
            <Situations
              title={t('length')}
              heading={t('length.heading')}
              rows={data.length.map((situation) => ({ name: t(`length.${situation.key}`), situation }))}
              locale={locale}
              ofOther={profile?.other}
            />
          </div>
          <GameList
            title={t('champion.games', { name: champion.name })}
            games={data.recent}
            all={data.games}
            onMore={() => setRecent(recent + PAGE)}
            onGame={onGame}
            {...{ accounts, attempt, locale }}
          />
        </>
      )}
    </>
  )
}
