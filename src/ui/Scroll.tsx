import type { ReactNode } from 'react'

/** With more rows a table scrolls inside. */
const MOST = 15

interface Props {
  /** How many the table has at the moment. */
  rows: number
  /** What a screen reader calls the box. */
  label: string
  className?: string
  /** The table. */
  children: ReactNode
}

/** Keeps a long table at a fixed height, in which it scrolls under its headings. spec: SET-013.S3 to SET-013.S5 */
export function Scroll({ rows, label, className = '', children }: Props) {
  if (rows <= MOST) return <div className={className}>{children}</div>
  return (
    <div className={`scroll ${className}`} role="group" aria-label={label} tabIndex={0}>
      {children}
    </div>
  )
}
