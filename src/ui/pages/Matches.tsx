import { MatchList } from '../matches/MatchList'
import { OpenMatch } from '../matches/OpenMatch'
import type { TeamProps } from '../teams'

/** SCR-matches, and SCR-match in its place. spec: MATCH */
export function Matches(props: TeamProps) {
  const { fixture } = props.view
  return <div className="matches">{fixture ? <OpenMatch key={fixture.id} {...props} id={fixture.id} number={fixture.game} /> : <MatchList {...props} />}</div>
}
