# Design tokens — League Team Planner

Dark theme. Source: Claude's mockup, approved by the boss on 2026-12-27; ground and box colours from `mockups/champion-page.html` and `mockups/champion-pool.html`, 2026-12-28.

| Token | Value | Use |
|---|---|---|
| `ground` / `frame` | `#08090d` / `#0f1217` | Page / sidebar and status bar |
| `panel` / `head` | `#14181f` / `#262d39` | Plain box / its header |
| … champions | `#1b1735` / `#43358c` | Tables of own champions |
| … after the lane, length | `#0c262e` / `#125a6b` | Situations |
| … opponents | `#291811` / `#8a3d1c` | Matchups |
| … learning plan | `#0f241a` / `#1e6540`, line `#1c3d2b` | Learning plan |
| … worth learning | `#121d33` / `#294f96`, line `#213357` | Suggestions |
| `raise` | `#262c36` | Controls, selected row, track behind bars |
| `line` / `line-strong` | `#232a35` / `#4b5566` | Dividers / control borders, range bar |
| `ink` / `ink-dim` / `ink-mute` | `#e9ebee` / `#a9b2bf` / `#8791a0` | Text / secondary text / column headers |
| `good` | `#4ba0ff` | Win, positive difference |
| `bad` | `#fc6165` | Loss, negative difference |
| `won` | `#12331f`, head `#1d5a35`, line `#3ecf74`, word `#6fe39a` | Row, head and word of a match or game that was won (MATCH-006) |
| `lost` | `#3a1519`, head `#6b2329`, line `#ff5a5f`, word `#ff9497` | The same for a lost one |
| `rate-high` | ground `#1b7a3d`, text `#dcffe5` | Strong end of the colour of a win rate from 65% on; between it and 50% both fade into the ground and the normal text (STAT-026) |
| `rate-low` | ground `#a8262c`, text `#ffe4e3` | The same from 35% down |
| `results` | ground `rgb(120 58 8 / 0.62)`, text `#ffd9a8`, line `#e08a35`, glow `rgb(255 146 46 / 0.45)` | Label of whose results count, below the enemy champion (CNTR-013) |
| `mine` / `mine-ground` | `#eac54a` / `#1f1c10` | What the player entered / background of notes |
| `solo` / `solo-accent` | `#14514a` / `#2cc0a6` | Active navigation in Solo / focus, checkbox, state dot |
| `team` / `team-accent` | `#5a2354` / `#e07fd3` | The same in Team |

**Pages** (SET-012, CR-0016). `page` colours the symbol and the name of a page, in the sidebar and at its top; `page-ground` lies behind the marked entry and fades out behind the name. Each pair has a contrast of at least 4.5 : 1. None of them is blue, red or yellow, because these carry meaning.

| Pages | `page` / `page-ground` | |
|---|---|---|
| Profile, Strengths | `#2cc0a6` / `#0f3b36` | Teal, as the accent of Solo |
| Champion pool | `#a78bfa` / `#2f2558` | Violet, close to the tables of own champions |
| Counter pick | `#f0914d` / `#472a12` | Orange, close to the matchups |
| Reality check | `#a9d15e` / `#2d3b13` | Lime, because it is not about champions |
| Docs | `#d9c58f` / `#423719` | Sand, the colour the maths had; symbol: an open book |
| About | `#9fd0b5` / `#1d3a2d` | Sage; symbol: an "i" in a circle |
| All pages of Team | `#e07fd3` / `#4a2045` | Pink, as the accent of Team |
| Settings | `#a9b2bf` / `#2b323d` | Grey |

**Tiers** (STAT-024): the crest is an own drawing, not the one of the game. Iron `#8d827a`, Bronze `#c0794a`, Silver `#a9b8c6`, Gold `#e6b13d`, Platinum `#45bdb0`, Emerald `#22c07a`, Diamond `#7f9dff`, Master `#b96ee6`, Grandmaster `#ea5257`, Challenger `#f4d77c`. The wings grow with the tier, and from Master on it has a crown, so it can be told without the colour; the name stands beside it.

- **Type:** IBM Plex Sans (text) and IBM Plex Mono (numbers), both under the SIL Open Font License. Sizes 12, 12.5, 13, 15, 21 px, and one large number per page.
- **Symbols:** one per page, own line drawings on a ground of 20 × 20, lines 1.6; 16 to 20 px in the sidebar and at the top of the page. Screen readers skip them, because the name stands beside.
- **Roles:** five drawings on a ground of 24 × 24 (`src/ui/RoleSymbol.tsx`): Top, Mid and Bot show the map as a thin square with their lane drawn thick, Support two wings, all four drawn for the app. Jungle is the symbol of the League client (the boss, 2026-12-31); a question mark while the role is not known. They take the colour of the side. A broken frame around the symbol means that the role is only suggested. Pointer and screen readers get the word (SCOUT-032).
- **Spacing:** 4, 6, 8, 10, 14 px. **Radii:** 2 (marks, portraits), 3 (controls), 4 (panels) px.
- **Charts:** bars 8 to 9 px thick, lines 1.75 px, heat cells tinted at most 50%.
