# Design direction — League Team Planner

**Decided by:** the boss, on 2026-12-27, together with the mockup `mockups/concept.html`.

## The visual concept in seven rules

It looks and works like an engineering tool (a log viewer, a monitoring console), not like a game site.

1. **Tables first.** Data is shown in compact tables with fixed columns, right-aligned numbers and a unit or meaning in the header. A click on a header sorts. Rows are about 29 px high.
2. **Solo and Team are two separate areas.** A switch at the top of the sidebar changes between them; each has its own pages and accent colour. Going back opens the page last used there.
3. **All navigation is in the left sidebar.** No tabs above the content, except in the area Team, where players open in tabs, at most five with the page itself (SCOUT-023). The queues of a profile are tabs too, because they filter this one page and lead nowhere (STAT-036; boss, 2026-12-31). What opens, opens in a tab or in the same place with "Back", never both: a person in a tab, a detail with "Back" (SET-034; boss, 2027-01-01).

   | Area | Group | Pages |
   |---|---|---|
   | Solo | Analyse | Profile, Strengths |
   | Solo | Champions | Champion pool (with learning plan), Counter pick, Blind pick |
   | Solo | In game | Live game (the group comes with it, A-103) |
   | Solo | Me | Reality check |
   | Team | Live | Live match, only while one is set live (MATCH-013) |
   | Team | Prepare | Teams, Face-off, Synergies, Matches |
   | Team | Library | Champion labels, Docs, About |
   | Solo | Library | Docs, About |

   Every page has a symbol and a colour (`tokens.md`). Symbol, name and colour are the same in the sidebar and at the top of the page, so one look says where I am (SET-012). What opens inside a page, such as a champion, gets no entry of its own: the top says "Champion pool › Ahri", with a way back (STAT-015).

4. **Every page has the same skeleton and one eye-catcher.** Title, scope and filters in one bar at the top; below it one large number on the picture of the champion it is about, which leads the eye into the page; then the main table; details of the selected row on the right or below. A page only applies filters it shows. What steers the page stays at the top while the rest scrolls: its tabs or else this bar, and the filters (SET-033; boss, 2027-01-01).
5. **Every result shows its parts.** Sources, number of games and the formula stand next to a total. Uncertainty is drawn as a range; few games are named as such.
6. **Three colours carry meaning.** Blue is good for me, red is bad for me, yellow is what I entered myself. A plus or minus sign always repeats blue and red. Results of matches are green and red, always with the word (MATCH-006), and so are win rates in tables, always with the number (STAT-026). The accent of an area and the colour of a page only mark navigation and system state. Each kind of box has its own ground and header colour (`tokens.md`), so boxes are told apart at a glance; these colours carry no meaning beyond that.
7. **The left bottom answers "whose data?", the status bar answers "how fresh?".** Accounts are boxes with a checkbox; clicking a name shows only that account. The status bar shows patch, stored matches and the last answer of every source.

## Personality

- **Technical:** exact numbers, abbreviations players know (WR, GD@15, CS/min), a tooltip that explains each one.
- **Ordered:** everything sits on one grid, equal things look equal, thin lines instead of large boxes.
- **Dense, not crowded:** much data per screen, but only data that helps the question of the page.
- **Honest:** says "too few games" in plain words.

Never: big rounded cards, more than one large number or picture per page, tabs as main navigation, a copy of the game client.

## Tone of voice

Short, factual, on the player's side, without praise or blame. "You rate yourself above your results" is fine; "You are overconfident" is not. Errors say what happened and what to do next. League terms stay as players use them (gank, wave, jungle).

**Written for diamond and above.** _(Boss, 2026-12-31: "Use proper jargon, the proper words. Describe in clear and short terms, people using the tool understand the game to a good degree.")_

- Use the word the players use: prio, countergank, stomp, volatile, snowball, wincon, outscale, 2v2, all-in, plates, crab, tempo, 1v9, WR, GD@15, CC, comp. Never describe a term they know ("can hold somebody" is CC, "stands far from their tower" is a long lane).
- Say the call first, then the reason in a few words: "Countergank. They win the 2v2 and Draven snowballs." Reasons are a list with dots between them, not sentences.
- No basics and no advice every player gives themselves. A hint explains how the app gets a number, never what a League term means.
- One line where one line is enough. What is unsure stays marked as unsure: short is no reason to sound certain.
- German uses the same English terms, as German players do: "Bot hat Prio", "Countergank", "outscaled".
- German percent signs have a space that never breaks before them, so the sign stays with its number.
- Setup, settings, errors and everything about data and accounts stay in plain words.

## Look and feel

- **Ground:** near-black with thin lines between panels. Only a dark theme in v1; colours are defined as tokens so a light theme can follow.
- **Type:** a neutral sans for text and a monospaced font for all numbers, so digits line up. Both are bundled with the app, so nothing is loaded from the internet.
- **Images:** small champion portraits (22 px) in tables, and one large picture at the top of a page. They identify a champion faster than its name; the name stands beside them.
- **Charts:** thin marks, one axis per chart, a tooltip on every mark, a dashed line for the average.
- **Motion:** none except direct feedback on a click.

## What we take from others

| Reference | What we take | What we avoid |
|---|---|---|
| op.gg | Recent games as compact rows, blue and red for win and loss, quick live game view | Ads, many small panels, only one account at a time |
| League of Graphs | Graphs by role, time and champion; a trend over time | Long pages of charts without a conclusion |
| DraftGap | Draft suggestions as a sum of visible parts | Showing a win chance as if it were certain |

## Accessibility

Level: see `../constitution.md`. Musts: colour never alone (signs, numbers and positions repeat it), keyboard reach for every control, visible focus, text contrast of at least 4.5 : 1. The blue and red pair was checked for the common forms of colour blindness on 2026-12-27, and again after the colours were changed the same day.

## Do and don't

- **Do** show the parts next to a total. **Don't** show a score nobody can explain.
- **Do** put the player's note where the decision is made (champion select, live game). **Don't** hide it in a notes page.
- **Do** ask first and answer then, where a page is about one champion (counter pick). **Don't** fill it with a guess.
- **Do** keep filters when switching pages. **Don't** reset the selected accounts.
