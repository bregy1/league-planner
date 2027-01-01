# What is missing in the champion pool? (2027-01-01)

The boss: "is there any rules or math we can do, to decide what is missing in the champion pool … I don't have any AD mid and it technically should recommend me that. The idea is to have all archetypes of champions of a lane. Mid: poke, anti-dive or anti-melee, AD, AP, fighter. Are there any official sources?"

**State:** decided on 2027-01-01, built as CR-0088. The boss wants it by counters: test every champion of the lane against the pool, and find the types from what beats the open ones. The table of types below was not built.

## Sources

- **Official:** Riot names six classes: fighter, mage, assassin, marksman, tank, support ([Riot Support](https://support.riotgames.com/en-us/league-of-legends/gameplay/choosing-the-right-champion)). No advice from Riot on what a pool needs was found.
- **Not official:** three champions, one of them blindable; in mid, jungle and bot one AD and one AP ([Dignitas, 2020](https://dignitas.gg/articles/blogs/League-of-Legends/14231/so-you-think-you-can-counter-pick-a-guide-to-picking-in-champion-select)). Blind, counter and flex pick as slots ([Guild Order](https://guildorder.com/games/league/wiki/champion-pool-construction)). Top: bruiser, tank, duelist ([Dignitas, 2023](https://dignitas.gg/articles/a-guide-to-top-lane-playstyles-with-dig-rich)).
- **Our own trial** (`2026-12-31-synergies-tested.md`): only "four or five with the same damage" gives a hint, and it is not proven. So damage comes first, and the page must say that the types are opinion.

## Types by lane, from the labels the app has

The examples are what the rules give. Who plays which lane was typed by hand for this trial; the app takes it from its public list.

| Lane | Types (rule) |
|---|---|
| Mid | AD (physical or mixed, no tank) · AP (magic, not `front`, not `protect`) · Poke (`afar`) · Anti-dive (`control-strong` and `ranged`) · Fighter (`melee`, not `burst`, `front`, `late`) · Engage (`fight`) |
| Top | Engage tank (`front` and `fight`) · AD · AP · Splitpush (`split`) · Lane bully (`snowball`) · Ranged (`ranged`) |
| Jungle | Engage tank · AD · AP · Dive (`dive`) · Early tempo (`snowball`) · Farm carry: needs a new label |
| Bot | Hypercarry (`late`) · Lane bully (`snowball`) · Poke (`afar`) · Utility (`protect`, or `control-strong` and not `late`) · Self-peel (`mobile` and `ranged`) · Teamfight AoE (`area` and physical) |
| Support | Engage (`fight`) · Enchanter (`protect` and `ranged`, not `fight`) · Peel tank (`protect` and `front`) · Poke (`afar`, or `area`/`sustained` with magic and `ranged`) · Hook or pick (`catch`) |

## The formula

1. Lanes: the most played one of the last 90 days, and every lane with 20 or more games in that time.
2. A type is **covered** by a champion to rely on, **shaky** with only Main or Playing, **in the plan** with one being learned, else **missing**. Parked and "Bad at it" never count.
3. One gap for each lane: damage first, then "no blind pick", then the order of the table.
4. Candidates: played in this lane, has the type, 50% or more in this patch, not in the pool or plan, neither parked by hand nor "Bad at it".
5. Order: the win rate to expect (POOL-002) with games and mastery as experience. Within one point: fills more gaps, is blindable, has more labels in common with what is played.
6. Up to three, each with its reasons. If nobody passes, only the gap is named.

## Known weak points

- Vex and Galio are missing in "Anti-dive": it needs a label of its own, set by hand.
- Naafiri would count as a fighter (give `burst`), Zyra is missing in poke (give `area`).
- Two odd champions can tick every type: a lane is complete only with three champions to rely on.
- One-tricks would be nagged: a type can be hidden.

## To decide

1. Public win rates may choose the suggestion. POOL-008 only allows own games today. Recommended: yes.
2. A shaky type gets "play more of X" and no new champion. Recommended: yes.
3. New label "Anti-dive", and the two corrections. Recommended: yes, the boss looks over the list.

## Tried

With a copy of real data, mid, 2027-01-01. An answer is a matchup (public, with own games) of +1.0 or more.

- 42 opponents; 37 have an answer, 5 have none. With +2.0 there are 24 without one.
- 19 pairs of an open opponent and somebody good into it. Labels among them against the lane: melee 84%, 2.4 times as often; mobile 84%, 2.2 times; snowball 53%, 2.8 times; AD 47%, 2.5 times; ranged 0.3 times.
- One champion alone closes 8 of the 11 percent.
