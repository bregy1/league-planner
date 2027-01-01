import { useLayoutEffect, useRef } from 'react'
import { isFocusLost } from './comparison/focus'

/** A page opens in the place of another one, which is later shown again as it was left. spec: STAT-015.S3 */
export function useWayBack(isOpen: boolean) {
  /** The part that scrolls. */
  const main = useRef<HTMLElement>(null)
  /** How far the page behind was scrolled, and what was clicked there. */
  const left = useRef<{ top: number; clicked: Element | null } | null>(null)
  useLayoutEffect(() => {
    if (!main.current) return
    if (isOpen) {
      main.current.scrollTop = 0
      return
    }
    if (!left.current) return
    const { top, clicked } = left.current
    left.current = null
    main.current.scrollTop = top
    // Whoever chose something in the sidebar stays there.
    if (!isFocusLost()) return
    // New numbers can have taken the row away.
    const next = clicked?.isConnected ? clicked : main.current.querySelector('h1')
    if (next instanceof HTMLElement) next.focus({ preventScroll: true })
  }, [isOpen])
  return {
    main,
    leave: () => (left.current = { top: main.current!.scrollTop, clicked: document.activeElement }),
    /** Another page comes instead. */
    forget: () => (left.current = null),
  }
}
