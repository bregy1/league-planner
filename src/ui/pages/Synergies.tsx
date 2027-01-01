import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { LabelsPage } from '../../core/types'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { Parts } from '../Parts'
import { OvertakenOn } from '../shared/News'
import { stays } from '../stays'
import { Answers } from '../synergies/Answers'
import { Pairs } from '../synergies/Pairs'
import { Players } from '../synergies/Players'
import { Rules } from '../synergies/Rules'
import { Strong } from '../synergies/Strong'
import { PARTS, useView } from '../synergies/view'
import type { TeamProps } from '../teams'

/** SCR-synergies. It works without an account and without a team. spec: SYN-001 */
export function Synergies({ status, sync, locale, onPage, onCounter }: TeamProps & { onCounter(role: Role, championId: number): void }) {
  const { t } = useTranslation()
  const [view, onView] = useView()
  const [labels, setLabels] = useState<LabelsPage>()
  useEffect(() => void window.api.getLabels().then(setLabels), [status])
  const shared = labels && { view, onView, locale, labels, attempt: pictureAttempt(status, sync), changes: status }
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="synergies" />
          <p className="hint">{t('syn.about')}</p>
        </div>
      </header>
      <Parts label={t('syn.parts')} parts={PARTS} part={view.part} nameOf={(part) => t(`syn.part.${part}`)} onPart={(part) => onView({ part })} />
      {view.part === 'rules' && <OvertakenOn page="rules" changes={[status]} />}
      <div className="synergies">
        {shared && view.part === 'strong' && <Strong {...shared} onCounter={onCounter} />}
        {shared && view.part === 'pairs' && <Pairs {...shared} />}
        {shared && view.part === 'answers' && <Answers {...shared} />}
        {shared && view.part === 'rules' && <Rules {...shared} />}
        {shared && view.part === 'players' && <Players {...shared} onTeams={() => onPage('teams')} />}
      </div>
    </>
  )
}
