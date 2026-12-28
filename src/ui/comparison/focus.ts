/** Nothing that can be seen has the keyboard: what had it is gone, or hidden below a tab. */
export const isFocusLost = () => document.activeElement === document.body || document.activeElement?.checkVisibility() !== true
