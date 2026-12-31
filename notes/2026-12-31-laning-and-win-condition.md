# Tabs, laning, win condition, kept results: what the boss wants, 2026-12-31

Notes, no spec yet. The words of the boss are shortened, the meaning is kept.

## Tabs

- The tabs are nice, but have to feel more natural. Sub pages always open in a new tab, and there are at most five, "so we don't want this browser mess".
- When a sixth one opens, the last opened, most detailed tab closes. Example: Face-off is open, and a click on each of the ten players would make ten tabs. Face-off itself stays open, because the more detailed ones close along the way.

## Laning (in place of "Lanes and strengths")

It compares matchups and win rates and gives as much as possible, above all for jungle and mid, so that they know where to go. Answers may be detailed, such as "gank after scuttle", which also means "counter gank or lose" for a volatile lane.

- Who wins the lane, and can it be stomped? Hard winning, hard losing or even?
- Who has priority early, mid and late? "A hard one, hopefully we can extract it smartly from data": push power, melee against ranged.
- Is it volatile? Whoever gets ahead snowballs, such as two heavy engage champions against each other. Such lanes should be ganked.
- Which gank is the safest? A mid Lissandra sets it up so well that a kill is almost certain. A bot lane with Nautilus or Pyke needs to be ahead.
- "Has to be 2k ahead at 15". The numbers of the video (blind picks, volatile lanes) are liked as an overview, "so we know which lanes have to get ahead".
- Is the laner a possible win condition? The more detailed the better: wins often on the champion, has the better matchup, outscales → "easy to win lane"; if also the win condition → "ahead = win".

## Win condition (a new tab)

What wins the match, or what we must not let happen.

- Do they have somebody who can carry alone against our champions, by the win rates against all of them together?
- If ours scales and theirs does not, does getting ahead once solve the lane for good?
- Do we win through the dragon soul?
- Do we have to win fast, before 25 minutes?
- Do we have to be far ahead, or do we outscale?
- How likely are the first two drakes? If mid and bot lose early and jungle with mid as well, drakes are hard. At which stage do we probably get them?
- Do we have the damage for Baron?

## Data

- When the comparison takes effort, keep its result on this PC, with a button to refresh it.
- It must be clear whether the other team is still being loaded.
- Work out heavy things beforehand, always locally, and only as often as needed.
- Store what makes sense to share and what cannot be worked out again from the data.

## Limits to keep in mind

- No data, scores or weights of the site behind the video (their terms). The app works out its own numbers.
- ADR-0009 and ADR-0010: no recommendation instead of a bad one; every number is checked against stored matches before it decides something.
- Lane numbers for each pairing (gold, CS and XP at 15 minutes) would come from metabot.gg, which needs the yes of the boss (ADR-0011).

## The log (same day, "late, or earlier when that is more efficient")

- Proper logging, in a way that the log can be copied and given to an AI, which can find and fix the fault right away. Point 8, but log lines may be written along with each new part when that is less work.
- Only a few MB are kept and rotated. The disk never fills up, but the last hours can still be seen after a crash.
- After a crash a separate crash log is saved as well.

What is there (SET-014): a file of at most 1 MB that loses its older half, with failures only, in fixed words, without key, names or addresses.

## The label page (same day)

- There will be many more labels, so no table. Search a label, then see its champions; or search a champion and give it several labels. Adding is a mix of search and a few suggestions that can be clicked, never the whole list.
- The heading in the sidebar is "Library", for what sets up the system and is not used actively.

## The language of the app (same day, on the preview)

- The boxes of Laning look good. The texts, here and in general, are for players of diamond and above, the top 1 to 2 %: proper jargon, short and clear terms. They understand the game.
- The rule stands in `spec/design/direction.md`. The texts that are in the app already follow in a change of their own.
