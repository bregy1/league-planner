import { createHash } from 'node:crypto'

/**
 * The friends of the maker, as fingerprints of their Riot IDs, because this code is public. Made with `fingerprint`.
 * spec: SET-029.S4
 */
const FRIENDS = [
  '06cd2e1a214d6854', '134397c5c7cba666', '139edd4902b65342', '13fe77d3fedafb54', '1df84f74fbb8fa4d',
  '24ed5261547bd082', '25dd2415473127b0', '5445fb7c14732cbb', 'c8fe99eb8dd85a51', 'd05376accf67d55c',
  'da88be099608052c', 'ef4349958a5b6ada', 'f671f68ed6189f29',
]

/** Upper and lower case do not matter to Riot either. */
export const fingerprint = ({ name, tag }: { name: string; tag: string }) =>
  createHash('sha256').update(`league-team-planner:${name}#${tag}`.normalize('NFKC').toLowerCase()).digest('hex').slice(0, 16)

/** spec: SET-029.S2, SET-029.S3 */
export const isFriend = (accounts: { name: string; tag: string }[], friends: readonly string[] = FRIENDS) =>
  accounts.some((account) => friends.includes(fingerprint(account)))
