# Synergies: what the boss wants, 2026-12-31

Notes, no spec yet. A clickable preview comes first.

## The request

- A tab "Synergies" in the team comparison. A table of who played together in solo and flex: the win rate of each player in general, and of each duo, such as "player 1 and player 2, 50 games, 75%".
- "How could we actually measure team synergies?" The team plays far too few games together, and five of about 170 champions have endless combinations.
- Ideas of the boss: labels for champions ("hard CC", "mid CC", without CC no label at all), then labels for groups, and rules for what belongs together. Every team should have CC; when the laners have none, the jungler should bring it.
- About four kinds of teams that counter each other: hard engage beats enchanters, enchanters beat poke, poke beats hard engage.
- "Goal to find team synergies, but also maybe to get some sort of formula. What needs to be paired with other things."
- It goes into the draft as well: with almost no CC in four picks, the fifth advice is for example Leona, because she brings what is missing. Against enchanters or poke, hard engage.

## What is known already

- Pairs that won together before won 4.5 ± 8.1 points more afterwards (stored matches, ADR-0010): not proven, so they stay a remark.
- The app has a list of what each champion can do (`src/data/`, from Riot's own data), used by the plans of SCR-facts and the draft.

## To check before anything gives points

- Whether the triangle of engage, enchanters and poke shows in stored matches.
- Whether a team without CC, without a front line or with one kind of damage wins less, and by how much.

## The champion labels get their own page

The boss, 2026-12-31: "I will edit it on app release. Ideally in its proper page, for labelling it in the app! Everyone can edit the list and it is just stored in the central db later."

- A page where the labels of every champion can be seen and changed. What the app worked out from Riot's data is the start, and a change by hand wins and stays, also after a new patch.
- Stored on this PC at first. With the shared database (ADR-0008) the changes are the same for all five.
- It replaces checking the seven lists of `2026-12-29-champion-lists.md` by hand.

## Synergies as a section of their own (the boss, 2026-12-31, later)

- A whole section "Synergies", beside Teams and Matches, as a general feature. SCR-facts (Face-off) needs no tab for it.
- The matches then use it: for our own recommendations, and for what the enemies might pick because it goes well with what they have.
- The hard part is a good overview. Pairs of champions flood the list: "using high treshold means list gets super small, and vice versa it shows too much". So a minimum number of pairs is always shown.
- Pairs can counter pairs. Labels can counter labels, or "one label needs 2 labels to be countered". The labels the app has already may be the start, with new ones built on them.
- It depends on the actual spells, which makes it hard. "So maybe we could calculate something on winrate?"
- To look up: whether an established method exists that can be used here.
