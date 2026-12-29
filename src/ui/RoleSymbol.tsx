import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'

/** The map from corner to corner, with the lane that is meant drawn thick. */
const lane = (map: string, here: string) => (
  <>
    <path d={map} strokeOpacity="0.32" />
    <path d={here} strokeWidth="4" />
  </>
)
const filled = (shape: string) => <path d={shape} fill="currentColor" stroke="none" />

/** Own drawings on a ground of 24 × 24, not those of the game. */
const DRAWN: Record<Role, ReactNode> = {
  TOP: lane('M21 8v13H8', 'M3 20V3h17'),
  // Leaves.
  JUNGLE: filled('M12 23C9 17 6 13 2 10c4 0 6 1 8 4C9 9 7 5 4 1c5 3 7 7 8 11 1-4 3-8 8-11-3 4-5 8-6 13 2-3 4-4 8-4-4 3-7 7-10 13z'),
  MIDDLE: lane('M3 14V3h11M21 10v11H10', 'M4 20 20 4'),
  BOTTOM: lane('M3 16V3h13', 'M4 21h17V4'),
  // Wings.
  UTILITY: filled('M12 2l3 3-3 4-3-4zM1 7h7l3 4-2 3-3-1 1-2zM23 7h-7l-3 4 2 3 3-1-1-2zM12 11l3 9-3 3-3-3z'),
}
/** A question mark, as long as the role is not known. */
const UNKNOWN = (
  <>
    <path d="M7.5 8.5a4.5 4.5 0 1 1 6.4 4.1c-1.3.7-1.9 1.4-1.9 2.9" strokeWidth="2.6" />
    <circle cx="12" cy="20" r="1.7" fill="currentColor" stroke="none" />
  </>
)

/** Only the drawing, for a place that says the role in another way. */
export function RoleDrawing({ role }: { role: Role | null }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {role ? DRAWN[role] : UNKNOWN}
    </svg>
  )
}

interface Props {
  role: Role | null
  /** More than the name of the role, or what to say without one. */
  text?: string
}

/** The symbol of a role in place of its name. The pointer and screen readers get the word. spec: SCOUT-032.S1, NFR-ACC-001 */
export function RoleSymbol({ role, text }: Props) {
  const { t } = useTranslation()
  const word = text ?? (role ? t(`role.${role}`) : '')
  return (
    <span className="roleSymbol" title={word}>
      <RoleDrawing role={role} />
      <span>{word}</span>
    </span>
  )
}
