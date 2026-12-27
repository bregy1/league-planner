export interface Axis {
  low: number
  high: number
  ticks: number[]
  /** Decimal places the labels need. */
  digits: number
}

/** An axis with round numbers around these values. It does not go beyond `bounds`, such as 0 to 100%. */
export function axisFor(values: number[], [least, most]: [number, number]): Axis {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const rough = (high - low) / 4 || Math.abs(high) / 10 || 1
  const size = 10 ** Math.floor(Math.log10(rough))
  // The small tolerance keeps 0.3 / 0.1 = 2.9999999999999996 from needing a larger step.
  const step = [1, 2, 5, 10].find((factor) => factor * size >= rough * 0.999_999)! * size
  let [first, last] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)]
  if (first === last) [first, last] = [first - 1, last + 1]
  first = Math.max(first, Math.ceil(least / step))
  last = Math.min(last, Math.floor(most / step))
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9))
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toFixed(digits)))
  return { low: ticks[0]!, high: ticks.at(-1)!, ticks, digits }
}
