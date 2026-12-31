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

/** On a ground of 24 × 24. Own drawings, except the one of the jungle. */
const DRAWN: Record<Role, ReactNode> = {
  TOP: lane('M21 8v13H8', 'M3 20V3h17'),
  // The one of the League client, which is drawn on a ground of 34 × 34.
  JUNGLE: (
    <g transform="scale(0.706)">
      {filled(
        'M25,3c-2.128,3.3-5.147,6.851-6.966,11.469A42.373,42.373,0,0,1,20,20a27.7,27.7,0,0,1,1-3C21,12.023,22.856,8.277,25,3ZM13,20c-1.488-4.487-4.76-6.966-9-9,3.868,3.136,4.422,7.52,5,12l3.743,3.312C14.215,27.917,16.527,30.451,17,31c4.555-9.445-3.366-20.8-8-28C11.67,9.573,13.717,13.342,13,20Zm8,5a15.271,15.271,0,0,1,0,2l4-4c0.578-4.48,1.132-8.864,5-12C24.712,13.537,22.134,18.854,21,25Z',
      )}
    </g>
  ),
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
