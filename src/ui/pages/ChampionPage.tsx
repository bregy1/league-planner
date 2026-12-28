import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EVEN } from '../../core/stats'
import type { Champion, OpponentKind } from '../../core/types'
import { GameList, PAGE } from '../GameList'
import { Lead } from '../Lead'
import { Matchups } from '../Matchups'
import { NoNumbers } from '../NoNumbers'
import { ALL_FILTERS, PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { Situations } from '../Situations'
import { count, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

interface Props extends PageProps {
  champion: Champion
  opponents: OpponentKind
  onOpponents(kind: OpponentKind): void
}

/** SCR-champion. spec: STAT-007, STAT-015 to STAT-019, STAT-021, STAT-022 */
export function ChampionPage({ champion, opponents, onOpponents, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const [recent, setRecent] = useState(PAGE)
  const data = useAnswer(async () => {
    // What a row says depends on the kind of opponent, so both change together.
    return { ...(await window.api.getChampion(filters, champion.id, opponents, recent)), opponents }
  }, [filters, opponents, recent, accounts, sync])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  return (
    <>
      <PageBar {...page} title={champion.name} scope={data} picture={champion} filterBy={ALL_FILTERS} takesFocus>
        {data.kind === 'numbers' && <Lead {...data} locale={locale} />}
      </PageBar>
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} champion={champion} />
      ) : (
        <>
          <Matchups matchups={data.matchups} shown={data.opponents} chosen={opponents} onChoose={onOpponents} {...{ attempt, locale }} />
          <div className="pair">
            <Situations
              title={t('lane')}
              hint={
                data.lane.games > 0 && data.lane.games < data.games
                  ? t('stat.part', { n: wholeNumber(locale, data.lane.games), ...count(locale, data.games, 'all') })
                  : t('lane.hint')
              }
              heading={t('lane.heading')}
              rows={data.lane.rows.map((situation) => ({
                name: t(`lane.${situation.key}`),
                note: t(`lane.${situation.key}.note`, { n: wholeNumber(locale, EVEN) }),
                situation,
              }))}
              none={data.lane.games === 0 ? t('lane.unknown') : undefined}
              locale={locale}
            />
            <Situations
              title={t('length')}
              heading={t('length.heading')}
              rows={data.length.map((situation) => ({ name: t(`length.${situation.key}`), situation }))}
              locale={locale}
            />
          </div>
          <GameList
            title={t('champion.games', { name: champion.name })}
            games={data.recent}
            all={data.games}
            onMore={() => setRecent(recent + PAGE)}
            {...{ accounts, attempt, locale }}
          />
        </>
      )}
    </>
  )
}
