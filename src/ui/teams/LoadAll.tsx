import { useTranslation } from 'react-i18next'
import type { Team } from '../../core/team'
import { Tip } from '../Tip'

interface Props {
  team: Team
  /** For a screen reader, with the name of the team. */
  label: string
  onAll(): void
}

/** The newest games come by themselves, the rest of the season with this. spec: SCOUT-022 */
export function LoadAll({ team: { wholeSeason }, label, onAll }: Props) {
  const { t } = useTranslation()
  // Not disabled after the click: a disabled button would lose the focus.
  return (
    <Tip
      text={t(wholeSeason ? 'teams.season.meaning' : 'teams.all.meaning')}
      label={wholeSeason ? undefined : label}
      aria-disabled={wholeSeason || undefined}
      onClick={() => !wholeSeason && onAll()}
    >
      {t(wholeSeason ? 'teams.season' : 'teams.all')}
    </Tip>
  )
}
