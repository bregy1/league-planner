import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage } from '../../core/analysis'
import type { Champion, Status, SyncState } from '../../core/types'
import { lookOf, useTeamWords } from '../analysis/words'
import { useAnswer } from '../useAnswer'
import { Hypercarry, Lists, Splitpush } from './Champions'
import { Games } from './Games'
import { Decides, Fights, Lanes, Objectives, Records } from './Duel'
import { InShort } from './InShort'
import { Minutes } from './Minutes'
import type { Column } from './words'

interface Props {
  page: AnalysisPage
  status: Status
  sync: SyncState
  attempt: string
  locale: string
}

/** What the chosen teams do in their tournament games. spec: SCOUT-054 */
export function Tournament({ page, status, sync, attempt, locale }: Props) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const ids = page.teams.map(({ id }) => id)
  const key = ids.join()
  const answer = useAnswer(async () => ({ key, found: await window.api.getTournamentStats(ids) }), [key, sync, status])
  const box = useRef<HTMLDivElement>(null)
  // The numbers of other teams would stand under these names.
  if (!answer || answer.key !== key) return null
  const { found } = answer
  const teams = page.teams.flatMap(({ id, own }, i): Column[] => {
    const team = found.teams.find((each) => each.id === id)
    return team ? [{ ...team, own, name: words[i]!.name, look: lookOf(page.teams, i) }] : []
  })
  const champions = new Map(found.champions.map((champion): [number, Champion] => [champion.id, champion]))
  const { advice } = found
  const numbers = { teams, locale }
  const pictures = { ...numbers, champions, attempt }
  return (
    <div ref={box} className="tn" tabIndex={-1}>
      <div className={teams.length > 1 ? 'tn-two' : undefined}>
        {teams.map((team) => (
          <InShort key={team.id} team={team} locale={locale} />
        ))}
      </div>
      {teams.some(({ stats }) => stats.games > 0) && (
        <>
          <Games {...pictures} />
          <Lanes {...numbers} advice={advice}>
            <Minutes
              {...{ ...numbers, ...found, teams }}
              onLoad={() => void window.api.loadTournamentMinutes(ids)}
              onStop={() => void window.api.stopTournamentMinutes(ids)}
              onGone={() => box.current?.focus({ preventScroll: true })}
            />
          </Lanes>
          <Objectives {...numbers} advice={advice} />
          <div className="tn-pair">
            <Records
              {...numbers}
              title={t('tn.when')}
              about={t('tn.when.about')}
              rows={(['ahead', 'even', 'behind'] as const).map((id) => ({ id, name: t(`tn.when.${id}`), of: ({ at15 }) => at15[id] }))}
            />
            <Records
              {...numbers}
              title={t('tn.length')}
              about={t('tn.length.about')}
              rows={(['short', 'middle', 'long'] as const).map((id) => ({ id, name: t(`tn.length.${id}`), of: ({ length }) => length[id] }))}
            />
          </div>
          <Decides {...numbers} advice={advice} />
          <div className="tn-pair">
            <Lists {...pictures} />
          </div>
          <div className="tn-pair">
            <Records {...numbers} title={t('tn.sides')} about={t('tn.sides.about')} rows={(['blue', 'red'] as const).map((id) => ({ id, name: t(`tn.sides.${id}`), of: ({ sides }) => sides[id] }))} />
            <Fights {...numbers} />
          </div>
          <Splitpush {...pictures} />
          <Hypercarry {...pictures} />
        </>
      )}
    </div>
  )
}
