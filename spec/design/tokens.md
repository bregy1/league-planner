# Design tokens — League Team Planner

Dark theme. Source: Claude's mockup, approved by the boss on 2026-12-27; ground and box colours from `mockups/champion-page.html` and `mockups/champion-pool.html`, 2026-12-28.

| Token | Value | Use |
|---|---|---|
| `ground` / `frame` | `#08090d` / `#0f1217` | Page / sidebar and status bar |
| `panel` / `head` | `#14181f` / `#262d39` | Plain box / its header |
| … champions | `#1b1735` / `#43358c` | Tables of own champions |
| … after the lane, length | `#0c262e` / `#125a6b` | Situations |
| … opponents | `#291811` / `#8a3d1c` | Matchups, bans |
| … learning plan | `#0f241a` / `#1e6540`, line `#1c3d2b` | Learning plan |
| … worth learning | `#121d33` / `#294f96`, line `#213357` | Suggestions |
| `raise` | `#262c36` | Controls, selected row, track behind bars |
| `line` / `line-strong` | `#232a35` / `#4b5566` | Dividers / control borders, range bar |
| `ink` / `ink-dim` / `ink-mute` | `#e9ebee` / `#a9b2bf` / `#8791a0` | Text / secondary text / column headers |
| `good` | `#4ba0ff` | Win, positive difference |
| `bad` | `#fc6165` | Loss, negative difference |
| `mine` / `mine-ground` | `#eac54a` / `#1f1c10` | What the player entered / background of notes |
| `solo` / `solo-accent` | `#14514a` / `#2cc0a6` | Active navigation in Solo / focus, checkbox, state dot |
| `team` / `team-accent` | `#5a2354` / `#e07fd3` | The same in Team |

- **Type:** IBM Plex Sans (text) and IBM Plex Mono (numbers), both under the SIL Open Font License. Sizes 12, 12.5, 13, 15, 21 px, and one large number per page.
- **Spacing:** 4, 6, 8, 10, 14 px. **Radii:** 2 (marks, portraits), 3 (controls), 4 (panels) px.
- **Charts:** bars 8 to 9 px thick, lines 1.75 px, heat cells tinted at most 50%.
