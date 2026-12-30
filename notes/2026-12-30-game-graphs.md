# Game graphs like in the League client

The boss, 2026-12-30: "What about gold earned, can we retrieve that? Can you show me the list of information we can display? … In league client we can have game graphs, like gold earned or whatever. So can you make with additional information game infos like that, basically like in the league client, a big graph, with selectable sections. Each gets displayed in a simple bar chart and players and options like gold earned, tower damage etc. can be selected. So maybe to enhance it, only bad thing I see that it very rarely makes sense to select multiple infos, like I cannot compare gold earned and damage dealt anyways. So maybe we don't want parallel display? What other optimisations could you think of?"

## What every stored ranked match says, for all ten players

Looked up in 60 stored matches; nothing has to be asked from Riot again.

| Group | Values |
|---|---|
| Fight | kills, deaths, assists, kill participation, solo kills, double to penta kills, longest killing spree, first blood |
| Damage to champions | total, physical, magic, true, share of the team, per minute |
| Damage taken | total and by kind, share of the team, blocked by armour and shields (self mitigated) |
| Structures and monsters | damage to turrets, buildings, epic monsters and objectives together; turrets, plates, inhibitors, dragons, barons, heralds, steals |
| Money and farm | gold earned, gold spent, bounty gold, lane minions, own and enemy jungle monsters, CS in the first 10 minutes, largest CS lead over the opponent |
| Vision | vision score, wards placed, wards destroyed, control wards bought and placed |
| Help | healing and shielding of teammates, crowd control time, immobilised enemies |
| Time | time dead, longest life, length of the game |
| Skills | casts of each ability, skill shots hit and dodged, summoner spells |
| Other | items, level, experience, pings by kind, bans, first tower, objectives of each team |

**Needs one more request per match** (Riot's timeline): curves over the minutes, such as the gold lead of the teams. The app asks for it already to know the gold at 15 minutes, but keeps only that number.

## Idea

- One value at a time: ten bars, both teams. A row of values to switch between, in the groups above.
- Order: by size, or in pairs by lane opponent.
- Switch: total, per minute, share of the team.
- A mark on the own bar: my usual value on this champion in this role.
- "Damage per gold" as a value of its own: the one combination that says something.
- Players can be left out, for example to see only the two bot lanes.
- Opened by a click on a game in a list of games. Later perhaps the gold curve of both teams below it.

Mockup first, then the spec. No value of a real match in the repository.

The boss on this idea, 2026-12-30: "I like the enhancements for the stats overview."
