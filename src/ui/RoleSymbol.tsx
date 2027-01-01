import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'

/** The lane that is meant, and the rest of the map at half strength. */
const lane = (here: string, map: string) => (
  <>
    <path d={map} opacity="0.5" />
    <path d={here} />
  </>
)

/** The icons of the League client, on its ground of 34 × 34. spec: SCOUT-032.S1 */
const ICONS: Record<Role, ReactNode> = {
  TOP: lane('M4 4v24.045L9 23V9h14l5.045-4.997z', 'M21 14h-7v7h7zm5-3v15H11.014l-4 4H30V7.016z'),
  JUNGLE: (
    <path d="M25,3c-2.128,3.3-5.147,6.851-6.966,11.469A42.373,42.373,0,0,1,20,20a27.7,27.7,0,0,1,1-3C21,12.023,22.856,8.277,25,3ZM13,20c-1.488-4.487-4.76-6.966-9-9,3.868,3.136,4.422,7.52,5,12l3.743,3.312C14.215,27.917,16.527,30.451,17,31c4.555-9.445-3.366-20.8-8-28C11.67,9.573,13.717,13.342,13,20Zm8,5a15.271,15.271,0,0,1,0,2l4-4c0.578-4.48,1.132-8.864,5-12C24.712,13.537,22.134,18.854,21,25Z" />
  ),
  MIDDLE: lane('M25 4 4 25v5h5L30 9V4z', 'M30 12.968l-4 4V26h-9l-4 4h17zM16.979 8 21 4H4v16.977L8 17V8z'),
  BOTTOM: lane('M29.997 5.955 25 11v14H11l-5.045 4.997L30 30z', 'M13 20h7v-7h-7zM4 4v22.984l4-4V8h14.986l4-4z'),
  UTILITY: (
    <path d="M26 13c3.535 0 8-4 8-4H23l-3 3 2 7 5-2-3-4zM22 5l-1.173-2h-7.765L12 5l5 6zm-5 9-1-1-3 15 4 3 4-3-3-15zM11 9H0s4.465 4 8 4h2l-3 4 5 2 2-7z" />
  ),
}
/** A question mark, as long as the role is not known. */
const UNKNOWN = (
  <g transform="scale(1.417)">
    <path d="M7.5 8.5a4.5 4.5 0 1 1 6.4 4.1c-1.3.7-1.9 1.4-1.9 2.9" fill="none" stroke="currentColor" strokeWidth="2.6" />
    <circle cx="12" cy="20" r="1.7" />
  </g>
)

/** Only the drawing, for a place that says the role in another way. */
export function RoleDrawing({ role }: { role: Role | null }) {
  return (
    <svg viewBox="0 0 34 34" fill="currentColor" aria-hidden="true">
      {role ? ICONS[role] : UNKNOWN}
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
