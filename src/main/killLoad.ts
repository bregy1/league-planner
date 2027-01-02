import { COURSES_KEPT, createCourseLoad, type CourseParts } from './courseLoad'

/** spec: STAT-044.S6 — the kills of older matches, only those the player asked for, after everything else that Riot is asked for. */
export function createKillLoad(parts: CourseParts) {
  const { store, clock, changed } = parts
  const { strengths } = store
  const { lookAgain, ...courses } = createCourseLoad(parts, {
    name: 'kills',
    before: () => strengths.dropKills(clock.now(), { before: clock.now() - COURSES_KEPT }),
    wanted: () => strengths.wantedKills(),
    save: (riotId, { kills }) => strengths.saveKills(riotId, kills ?? null, clock.now()),
    // spec: STAT-044.S7
    gone: (riotId) => strengths.saveKills(riotId, null, clock.now()),
    strange: (riotId) => strengths.countKillsTry(riotId, clock.now()),
  })
  return {
    ...courses,

    /** Matches that are asked for already stay where they are. spec: STAT-044.S6 */
    async load(matchIds: string[]): Promise<void> {
      await strengths.wantKills(matchIds, clock.now())
      courses.start()
      changed()
    },

    /** What is loaded stays, and the rest of these can be asked for again. spec: STAT-044.S6 */
    async cancel(matchIds: string[]): Promise<void> {
      await strengths.dropKills(clock.now(), { matchIds })
      lookAgain()
    },
  }
}

export type KillLoad = ReturnType<typeof createKillLoad>
