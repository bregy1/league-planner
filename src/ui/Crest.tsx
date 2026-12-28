/** By tier: its colour, and how many feathers each wing has. A crown stands for the three without divisions. */
const TIERS: Record<string, { colour: string; feathers: number; crown?: boolean }> = {
  IRON: { colour: '#8d827a', feathers: 0 },
  BRONZE: { colour: '#c0794a', feathers: 0 },
  SILVER: { colour: '#a9b8c6', feathers: 1 },
  GOLD: { colour: '#e6b13d', feathers: 1 },
  PLATINUM: { colour: '#45bdb0', feathers: 2 },
  EMERALD: { colour: '#22c07a', feathers: 2 },
  DIAMOND: { colour: '#7f9dff', feathers: 3 },
  MASTER: { colour: '#b96ee6', feathers: 3, crown: true },
  GRANDMASTER: { colour: '#ea5257', feathers: 3, crown: true },
  CHALLENGER: { colour: '#f4d77c', feathers: 3, crown: true },
}
/** Of the left wing, from the longest at the top to the shortest. */
const FEATHERS = ['M27 27L3 12l5 15 16 9z', 'M25 38L7 29l6 13 13 6z', 'M27 50l-14-7 7 11 10 4z']

/** An own drawing, not the one of the game. The name of the tier stands next to it. spec: STAT-024.S1 */
export function Crest({ tier }: { tier: string }) {
  const { colour, feathers, crown } = TIERS[tier] ?? TIERS.IRON!
  const wing = FEATHERS.slice(0, feathers).map((feather, i) => <path key={feather} d={feather} opacity={0.85 - 0.18 * i} />)
  return (
    <svg className="crest" viewBox="0 0 96 80" style={{ color: colour }} fill="currentColor" aria-hidden="true">
      {wing}
      <g transform="matrix(-1 0 0 1 96 0)">{wing}</g>
      {crown && <path d="M34 12l3-10 6 6 5-8 5 8 6-6 3 10z" />}
      <path d="M48 13l21 8v24L48 77 27 45V21z" />
      {/* The light falls from the left. */}
      <path d="M48 13l21 8v24L48 77z" fill="#000" opacity="0.32" />
      <path d="M48 19l16 6v18L48 68 32 43V25z" fill="#0b0d18" />
      <path d="M48 26l10 9-10 24-10-24z" />
      <path d="M48 26l-10 9 10 4z" fill="#fff" opacity="0.55" />
      <path d="M48 26l10 9-10 4z" fill="#fff" opacity="0.25" />
      <path d="M58 35L48 59V39z" fill="#000" opacity="0.35" />
    </svg>
  )
}
