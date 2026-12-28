# Research: win conditions from a draft (2026-12-29, patch 16.24 / 26.24)

Input for the team analysis. The signs are proposals built on the theory below; no threshold is tested.

## What can be recognised
| Win condition | Signs on our side | What speaks against it |
|---|---|---|
| Protect the carry, front to back | Hypercarry or Auto-attack carry, durability 3, Ally Protection | Dive, burst, stealth |
| Engage, dive | Two of Initiator, Dive, crowd control 3; area damage | Ally Protection, mobile carries |
| Pick | Single-target control and burst | Grouped team, shields |
| Poke, siege | Two or more Long Range | Several Initiator or Dive |
| Split push | Duelist with a good lane, the others can stall | Waveclear, forced fights |
| Early lead | Lanes ahead, scaling below theirs | They stall |
| Scaling | Scaling above theirs | Early junglers, losing lanes |
| Drakes | Winning bot or mid, early jungler | The same on their side |
| Play to top or bot | One lane clearly best | Their jungler wins there |

## Data
- Community Dragon, `plugins/rcp-be-lol-game-data/global/default/v1/champions/{id}.json`: `playstyleInfo` (damage, durability, crowdControl, mobility, utility: 0 to 3), `championTagInfo` (Primary, Secondary), `tacticalInfo.damageType`. All 173 champions; Xin Zhao, Shyvana and Zaahen have no tags. No key; wants Riot's legal line, `latest` only, one request per second. No licence for the data found.
- Lanes: the matchup numbers of the app. Damage: `damage_stat` of the app.
- **Scaling: no source that may be used.** About 1,000 games for each champion would be needed; the app has about 106. Until then a small list kept by hand, or nothing.
- Meraki is out of date since August 2025. OP.GG and Lolalytics give no win rate by game length to the app.

## Game facts, all to be kept in one dated place, because 27.1 comes on 6 January 2027
Drakes from 5:00, soul at four, tougher the more a team has (26.1). Voidgrubs 8:00, Herald 15:00, Baron 20:00. Atakhan is gone (26.1). Split pushing is harder for one player since 26.3.

## Warnings
- "Stronger early, so first two drakes" is not proven: early drakes went together with more wins for late teams as well. Say "take or deny the early drakes".
- Say nothing with fewer than three of our picks or two of theirs, with uncertain roles, with two plans that are close, or when scaling is the only argument.
- Safer than a verdict: "nobody can start a fight", "no front line", "all physical damage".

Sources: https://dignitas.gg/articles/the-five-team-compositions-of-league-of-legends · https://buildzcrank.com/en/blog/lol-team-composition-guide-2026/ · https://www.mobatrainer.com/lol/how-to-draft · https://www.esportsheaven.com/features/the-art-of-the-draft-an-in-depth-look-into-drafting-from-a-coachs-perspective/ · https://www.leagueoflegends.com/en-us/news/game-updates/patch-26-1-notes/ · https://github.com/CommunityDragon/Docs
