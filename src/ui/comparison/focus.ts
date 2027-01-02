/** Nothing that can be seen has the keyboard: what had it is gone, or hidden below a tab. */
export const isFocusLost = () => document.activeElement === document.body || document.activeElement?.checkVisibility() !== true

/** The keyboard goes on from the title of the page, which stays where it is. */
export const focusTitle = () => [...document.querySelectorAll<HTMLElement>('.page h1')].find((title) => title.checkVisibility())?.focus({ preventScroll: true })
