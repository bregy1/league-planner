/** Nothing that can be seen has the keyboard: what had it is gone, or hidden below a tab. */
export const isFocusLost = () => document.activeElement === document.body || document.activeElement?.checkVisibility() !== true

/** The keyboard goes on from the title of the page, which stays where it is. */
export const focusTitle = () => [...document.querySelectorAll<HTMLElement>('.page h1')].find((title) => title.checkVisibility())?.focus({ preventScroll: true })

/** A button led to another page and is gone with its own. The title takes the keyboard when it is drawn, which some pages do only with their numbers. spec: SET-036.S7 */
let isTitleNext = false
export const titleIsNext = () => void (isTitleNext = true)
export function takeTitle() {
  if (isTitleNext && isFocusLost()) focusTitle()
  isTitleNext = false
}
