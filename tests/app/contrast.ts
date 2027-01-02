import type { Page } from '@playwright/test'

/** Every text whose contrast with its background is below 4.5 : 1. */
export function lowContrast(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const known = new Map<string, number[]>()
    /** Red, green, blue and how opaque it is, from any way to write a colour. */
    const parse = (color: string) => {
      if (!known.has(color)) {
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        known.set(color, [...canvas.getImageData(0, 0, 1, 1).data])
      }
      return known.get(color)!
    }
    const light = ([r = 0, g = 0, b = 0]: number[]) =>
      [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)
    const ground = (element: Element | null): number[] => {
      if (!element) return [255, 255, 255]
      const [r = 0, g = 0, b = 0, opaque = 0] = parse(getComputedStyle(element).backgroundColor)
      if (opaque === 255) return [r, g, b]
      const below = ground(element.parentElement)
      return [r, g, b].map((value, i) => (value * opaque + below[i]! * (255 - opaque)) / 255)
    }
    let checked = 0
    const low: string[] = []
    for (const element of document.querySelectorAll('body *')) {
      const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
      if (!element.checkVisibility() || element.closest(':disabled')) continue
      if (!own && !(element instanceof HTMLInputElement)) continue
      const [a, b] = [light(parse(getComputedStyle(element).color)), light(ground(element))]
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      checked++
      if (ratio < 4.5) low.push(`${element.textContent} ${ratio.toFixed(2)}`)
    }
    return { checked, low }
  })
}
