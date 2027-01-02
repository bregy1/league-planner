import { createCourseLoad, type CourseParts, type Work } from './courseLoad'

type Wanted = Awaited<ReturnType<Work['wanted']>>[number]

/**
 * The minutes of tournament games, only those the player asked for, after everything else that Riot is asked for. What is left
 * when the app closes is not remembered: the button stands there again. spec: SCOUT-056.S6
 */
export function createMinuteLoad(parts: CourseParts) {
  const { store, clock, changed } = parts
  const open = new Map<string, Wanted>()
  const { lookAgain, ...courses } = createCourseLoad(parts, {
    name: 'minutes',
    wanted: async () => [...open.values()],
    async save(riotId, course) {
      await store.saveCourse(riotId, course, clock.now())
      open.delete(riotId)
    },
    async gone(riotId) {
      await store.giveUpCourse(riotId, clock.now())
      open.delete(riotId)
    },
    async strange(riotId) {
      await store.countCourseTry(riotId, clock.now())
      open.delete(riotId)
    },
  })
  return {
    ...courses,
    /** How many of these are still to come. */
    left: (riotIds: string[]) => riotIds.filter((riotId) => open.has(riotId)).length,
    load(games: Wanted[]): void {
      for (const game of games) open.set(game.riotId, game)
      courses.start()
      changed()
    },
    /** What is loaded stays. */
    cancel(riotIds: string[]): void {
      for (const riotId of riotIds) open.delete(riotId)
      lookAgain()
    },
  }
}

export type MinuteLoad = ReturnType<typeof createMinuteLoad>
