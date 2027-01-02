# Screens

Navigation, screen inventory and the states of every screen. Behaviour lives in the requirements (`product/`); this file says where it appears. Look and feel come from `direction.md` and `tokens.md`; the mockup shows the target picture.

Screens are added here when their area gets requirements. This is the state for slices 0 to 5 and the enemy team.

## Navigation map

- App start
  - no key stored → SCR-setup → SCR-add-account → SCR-overview
  - key stored → SCR-overview
  - stored data not readable → message with the file location (SET-008)
- SCR-shell (around every page except SCR-setup)
  - Sidebar, each in a box: the switch between Solo and Team with the pages of the area; on pages that count them the accounts and "Add account" → SCR-add-account; the library
  - Status bar: sources, update, settings → SCR-settings

A page appears in the sidebar once it is built; there are no dead entries. Each of the two areas opens with the page shown there last (SCOUT-021).

## Inventory

| Screen | Name | Area | Reached from |
|---|---|---|---|
| SCR-setup | First start | SET | App start without a key |
| SCR-shell | Frame: sidebar and status bar | SET, ACC | Always visible |
| SCR-add-account | Add account (dialog) | ACC | Sidebar, SCR-setup, empty overview |
| SCR-overview | Profile | STAT | App start, sidebar |
| SCR-strengths | Strengths | STAT, SCOUT | Sidebar, area Solo; beside "Profile" on SCR-profile; for a whole team beside "Face-off" on SCR-teams |
| SCR-champion | Champion | STAT | An own champion on SCR-overview, SCR-strengths or SCR-pool |
| SCR-game | Game | GAME | A game in the list of the last games on SCR-overview, SCR-champion or SCR-profile; a tournament game on SCR-facts; "Details" on SCR-match |
| SCR-pool | Champion pool | POOL | Sidebar, area Solo |
| SCR-counter | Counter pick | CNTR | Sidebar, area Solo |
| SCR-blind | Blind pick | CNTR | Sidebar, area Solo, below "Counter pick" |
| SCR-guests | Guests | LOOK | Sidebar, area Solo, below "Profile" |
| SCR-live | Live game | LIVE | Sidebar, area Solo, below "Blind pick" |
| SCR-modes | Unranked: normals, ARAM and Arena | MODE | Sidebar, area Solo, between "Strengths" and "Reality check" |
| SCR-reality | Reality check | REAL | Sidebar, area Solo, below "Unranked" |
| SCR-teams | Teams | SCOUT | Sidebar, area Team |
| SCR-facts | Face-off | SCOUT, DRAFT | Sidebar, area Team |
| SCR-player | Details of a player | SCOUT | A player, a champion or a fact on SCR-facts, a name on SCR-match; a tab |
| SCR-profile | Profile of a player | SCOUT, STAT | A player on SCR-teams; a tab |
| SCR-matches | Matches | MATCH | Sidebar, area Team |
| SCR-match | One match with its drafts | MATCH, DRAFT, SCOUT | SCR-matches; "Open the match" on SCR-facts |
| SCR-synergies | Synergies | SYN | Sidebar, area Team |
| SCR-docs | Docs | SET | Sidebar, both areas, box "Library"; "Why a key?" at a field for the key |
| SCR-maths | Maths, the second section of SCR-docs | SET | SCR-docs |
| SCR-about | About | SET | Sidebar, both areas, last entry of the box "Library"; SCR-setup |
| SCR-settings | Settings | SET | Right end of the status bar |
| SCR-storage | Change storage folder (dialog) | SET | SCR-settings, message about missing data |
| SCR-restore | Bring a saved file back (dialog) | SET | SCR-settings, empty profile |

## States per screen

### SCR-setup First start
- **Purpose:** connect the app to Riot once.
- **Requirements:** SET-001, SET-002, SET-022, TEAM-001
- **States:**
  - **default:** short explanation, link to Riot's developer page, key field, button; below them where the data is: only on this PC, the folder, what a backup is for, and a button that opens the folder; beside the key a second way, "I have an activation code", with one field and the same button (TEAM-001.S7)
  - **loading:** button disabled, "Checking"
  - **error:** `setup.key.rejected` or `setup.key.notChecked` below the field; the input stays

### SCR-shell Frame
- **Purpose:** navigation, whose data, how fresh.
- **Requirements:** SET-003, SET-005, SET-012, SET-030, ACC-002 to ACC-011, ACC-014, SCOUT-021, MATCH-013, ASK-008, TEAM-005, TEAM-006
- **States:**
  - **default:** three boxes: the switch between Solo and Team with the pages of the area, the chosen side filled in its colour; on pages that count them the accounts with checkbox, name, rank; the library at the bottom; every account box has a menu "⋮" with "OP.GG", "League of Graphs", "Live game (Porofessor)" and "Copy links" (ACC-016), on own accounts also to move and remove; status bar with patch, stored matches, sources, last update
  - **a live match:** in Team, above the pages, an entry with "Live", the other team, the number of the game and how far its draft is, and an X that closes it; it opens the draft as it was left and is marked as the current page while that draft is open
  - **account not found:** field for the current Riot ID in its box (SET-004)
  - **matches missing:** the status bar says how many will be tried again and how many are not available
  - **empty:** no account: only "Add account"
  - **loading:** progress and remaining time in the status bar, first of the matches, then of the gold at 15 minutes
  - **waiting for Riot:** remaining waiting time in the status bar
  - **key expired:** one entry in the status bar, "No valid Riot key, only stored data", which opens SCR-settings at the field; with "Always ask me for the Riot key" switched on a notice with the field above every page instead (SET-003, SET-030)
  - **offline:** the status bar says so; everything else stays usable
  - **no key, and an own account is due:** the status bar says `sync.waits` "waits for somebody with a Riot key, since 14:20"; an empty page says that the games come from the shared database (TEAM-005)
  - **others wait for a big load:** a strip over the bottom of any page, which takes no focus: how many accounts, about how long, "Load", "Choose" (a list with a tick and the time of each) and "Later"; after "Later", "Stop" or a selection the status bar has "Load for the others (2)", which brings the strip back (TEAM-006)
  - **loading for the others:** the sign in the status bar says "Fetching for the others", with "Stop" beside it (TEAM-006.S4)
  - **a newer version has arrived:** the status bar shows a bar with the percents while it is downloaded, then `update.ready` "Version x is downloaded" with "Install", also in the box "Updates" of the settings; "Installing" while the match that is being loaded is stored; a version whose release was taken back is not offered any more; when the loaded file is gone, `update.gone` "The downloaded version is gone" with "Download again" stands there and the app stays open (SET-024)
  - **"Install" while the own AI writes:** a small dialog: its answer would be lost; "Wait" (first choice) or "Install anyway"; it closes by itself once the answer is there (ASK-008)
  - **many accounts:** from the point where they no longer fit, only the list of accounts scrolls
- **Notes for design:** moving and removing an account sit in a small menu on the box, so both work by keyboard. The window cannot be narrower than 960, because the table of recent games needs that.

### SCR-add-account Add account
- **Purpose:** add an own account.
- **Requirements:** ACC-001
- **States:**
  - **default:** field for the Riot ID with an example, region set to EUW
  - **loading:** button disabled, "Looking up"
  - **error:** `account.add.notFound`, `account.add.format`, `account.add.wait`, `source.offline` or `source.fault` below the field; the input stays

### SCR-overview Profile (own)
- **Purpose:** how am I doing, over all accounts?
- **Requirements:** STAT-001, STAT-002, STAT-005 to STAT-008, STAT-011, STAT-021, STAT-024, STAT-025, STAT-028, STAT-030, STAT-031, STAT-033 to STAT-038, ACC-009, ACC-015, ACC-017
- **States:**
  - **period:** on every page with numbers it is one control that opens a small panel: 30 days, 60 days, this season, all games as single choices, below them one tick per stored season with its number of games; the control says what is chosen ("Season", "2026 + 2025"). While the current season has fewer than 20 games and the one before more, one line under the bar offers to take both (STAT-032)
  - **default, one account:** the period at the top; on the picture of the most played champion the icon, the name, the level and the region; directly below, the tabs "All", "Solo", "Flex" and, where there are such games, "Ranked 5s" and "Tournament", each with its number of games, which stay at the top while the page scrolls; at the left the best rank with its crest, the other ranks in one line each, wins and losses as the largest number of the page with the win rate beside them, the peak of this season with its day, or with the day since when the app has been watching, "Past seasons" with the last rank of each year and its peak, and the roles; at the right "Champions" (by games or by mastery, eight or all) and the last games with the LP each of them gained or lost (STAT-045). An old rank that counts shows its year, dimmed, here, on the account boxes and on the cards of Teams and Face-off (STAT-033)
  - **default, several accounts:** the same page, slimmer: a symbol in place of the icon, "Combined accounts", "3 of 4 accounts" and their names; no level and no peak of this season; at the left "Ranks" with the highest of each queue and whose it is, "Record" and "Roles"; every box has the yellow mark "Combined, 3 accounts" in its head, which names them; every one of the last games names its account; a name leads to this account alone (STAT-037)
  - **past seasons (STAT-030):** of several accounts the highest of each year with the name of its account, on the combined page at the left and in "All accounts" below the tables; "Asking OP.GG …" while the page is already there; the list; "OP.GG knows no earlier season"; "No answer from OP.GG" with the day of what is there and "Try again"; "Past seasons are not available right now" after an answer the app cannot read
  - **all accounts (STAT-038):** with more than one account, "Profile | All accounts" stands at the right over the picture. The second one shows "My accounts" with "4 accounts, 3 ticked", and below the tabs a table with one row for each account, those that are not ticked dimmed and below the others, and the yellow row "Combined, 3 accounts" at the end; then "Champions by account", the yellow column "Combined" first. With one account ticked there is no combined row and column. In a queue or period without a game the ranks stay, and the sentence stands below the table. In a small window the columns go in this order: level, KDA and last game; peak in Solo; Flex and main role; most played and time. With more than four accounts ticked a cell of the second table takes two lines there
  - **normals (STAT-034, ACC-017):** the switch "Show normals" in the head of the last games, only in the tab "All"; below it one line: that they count in no statistic, and "Load normals" with the number of games, the minutes and why; "37 of 100 loaded" with a bar and "Stop"; "ranked games come first" while something that counts is loaded; "100 loaded" with "Load 100 more"; "no answer from Riot" with "Try again"; that a valid key is needed. The rows are paler, without the green or red bar, with the mode in a dashed frame; Arena shows the place, "#2"
  - **small window (960 px):** the left column stays, and a game takes two lines, so that none of its numbers is missing
  - **no game in the period:** the ranks stay at the left, the sentence stands at the right
  - **nothing matches the filters:** `stat.empty.filtered` with a button to show all games
  - **empty:** the four cases of STAT-006, and "no games loaded yet" when the last update could not load any; without an account also where the data is, as on SCR-setup (SET-022)
  - **loading:** numbers of what is already there, with "100 of 1,000 loaded"
  - **offline:** same as default

### SCR-strengths Strengths
- **Purpose:** what do I do better and worse than my lane opponents, and what do I work on first?
- **Reached from:** the sidebar, area Solo; beside "Profile" on SCR-profile; for a whole team beside "Face-off" on SCR-teams
- **Requirements:** STAT-007, STAT-039 to STAT-044, STAT-046, STAT-047, SCOUT-050
- **Mockup:** `mockups/statistics.html`, blocks A, B, C, D, F and G; block E and the line about the kind of champion were not chosen
- **States:**
  - **default:** the period at the top; on the picture of the most played champion "Work on this first", one large and up to two smaller, each of which leads to its row below; directly below, the tabs for the queues and at the right the roles with their games, both of which stay at the top while the page scrolls; "In words" with up to four weaknesses and one strength that the games clearly show, each with a tip at its right, or below it in a narrow window; one that is only probable begins with "Probably:" and has a dashed line at its left; without a weakness the lowest point comes first, in grey (STAT-046); "Strengths and weaknesses" over the whole width, one row for each measure, and below it the key and "How it is worked out"; then "What you struggle against" with the three best below, which opens SCR-counter, and "Your champions compared", which opens SCR-champion, side by side only in a wide window; "Ganked and solo killed" with the minutes, the half and a map. The measure that was pressed is marked in both tables, and a line says on which champions it holds
  - **a player of a team:** the same page in the tab of the player; the name and the switch "Profile | All accounts | Strengths" of SCR-profile stand over the picture, above the call; it says "the opponents" in place of "your opponents"
  - **small window (960 px):** the roles show only their symbol and their games, and every box takes the whole width
  - **nothing stands out:** a sentence with the lowest measure in place of the call
  - **fewer than 20 games in the role:** how many are missing, with a button for all stored games and one for another role, each only with 20 games or more there; the numbers stand in the tables, without a verdict
  - **champions compared:** at the head the choice "From 20 games" and "All"; with "All" those with fewer games stand there in grey, without a verdict (STAT-043)
  - **stored games still to go through:** "10 of 25 games as Mid" and how many are left; before the first one only that sentence; the numbers grow by themselves (STAT-040.S10)
  - **kills not loaded:** how many games have them, and a button with the number of games and the time it takes; while it runs "120 of 300", the time that is left and "Stop"; "no answer from Riot" with "Try again" only after a failure, and "other games come first" while it waits; that a valid key is needed; how many stored games are still being counted, and how many have no usable course. "Stop" ends only what this page asked for
  - **several accounts:** the mark "Combined, 3 accounts" on each box
  - **a team:** on SCR-teams, between the head of the open team and the cards: a line with what more than one player is behind in, and one table with a row for each role, a column for each measure and "Work on first" ("Weak spot" for an enemy team), which stands below the name when there is no room for it. A name opens the strengths of this player. "Strengths" opens and closes it, and it stays open for the next team
  - **nobody to compare with:** there are games with these filters, but none with a lane opponent; no button, because showing all games changes nothing
  - **empty, loading, offline:** as on SCR-overview

### SCR-champion Champion
- **Purpose:** how do I do on this champion, and against whom?
- **Reached from:** an own champion on SCR-overview, SCR-strengths or SCR-pool; "Back" leads there (STAT-015)
- **Requirements:** STAT-007, STAT-015 to STAT-019, STAT-021, STAT-022
- **States:**
  - **default:** "Back" and the way, such as "Champion pool › Ahri"; picture, win rate against the own average and key numbers at the top; hardest and best matchups with a choice of the kind of opponent; after laning; game length; games with this champion
  - **no gold difference known:** a sentence in place of the table "After laning"
  - **empty:** `champion.empty` when no game with this champion matches the filters, with a button to show all games; else as on SCR-overview
  - **loading, offline:** as on SCR-overview; without a stored picture the numbers stand on the plain ground

### SCR-game Game
- **Purpose:** what happened in this game, and was it usual for me?
- **Reached from:** a game in the list of the last games on SCR-overview, SCR-champion or SCR-profile, or a tournament game on SCR-facts, with a click anywhere on its row; "Details" on SCR-match; in a tab of its own; closing the tab leads there (GAME-001, SCOUT-063, MATCH-014)
- **Requirements:** GAME-001 to GAME-013, ASK-011, ASK-012
- **States:**
  - **default:** the head has the two champions of the lane, such as "Ahri against Zed", then won or lost, my score, queue, role, length and day. Below it the switch "Both teams", "One value" and "Over time", and at the right "Ask AI", "Older" and "Newer". At the left of every view, and it stays while the page scrolls: won or lost on green or red, and all ten champions by lane with score and gold; below 1100 px this is one row above the view (GAME-009)
  - **with chats:** below the ten a box with the dashed edge of the AI, "Chats about this game", the newest first; each opens in a tab
  - **Both teams:** above, one box with kills against kills and gold against gold as bars in the colours of the teams, the lanes at 15 minutes with the lead in gold, CS and XP, and beside them the map of the draft with each lane coloured as far as it is won; below it one table, my team first, each team with its colour, its name and "Win" or "Loss", every second row a little lighter, the gold as a bar with the number on it, my own line lighter, the highest number of each column on a grey ground
  - **One value:** at the left the values in five groups, each with my place among the ten; at the right the sums of both teams and ten lines, at first with a bar only for me and my lane opponent, a white line on mine for my usual value, and one line below that says it in words
  - **by lane:** the two opponents of a lane stand together with the difference at the right
  - **a player not shown:** paler and without a bar, in the same place; "Show all" brings everybody, "Only my lane" the two of the beginning
  - **Over time:** the lead as one line around zero in the colour of the side that leads, the highest lead of each side named at its point, above it a line that says the minute pointed at, below it the moments and then a table of every fifth minute. At the right of the head: gold, XP or CS, and both teams or my lane
  - **the moments that decided it:** numbers on the line of the graph; below it one or two sentences (since when the winner was ahead, what was thrown) and a table with a row for each moment: its number, from when to when, kills against kills with the place and the objectives taken, the gold, the lead after it, and the chance to win before and after as a small bar. A row opens the list of its kills and objectives with their times. Pointing at a row or a number marks both. One line says what the chance knows, with a link to Maths
  - **moments without kills:** a line says that Riot is asked, or why there are none, with "Try again" when that failed; gold and chance are there all the same
  - **no moment:** one sentence
  - **no minutes stored:** they are loaded by themselves once the game was open for half a second, with a line that says so; "Try again" when that failed; without a key, or when Riot has them no longer, only a sentence
  - **fewer numbers:** a copy from the shared database: a line beside the switch says so, values nobody has cannot be chosen, names are missing
  - **cannot be read:** one sentence; "Older" and "Newer" work, and the tab can be closed
  - **offline:** no difference, because Riot is asked only for the minutes of a game that has none yet; then a line says that there is no connection

### SCR-pool Champion pool
- **Purpose:** what can I really play, and what do I learn next?
- **Reached from:** the sidebar, area Solo
- **Requirements:** POOL-001 to POOL-016, STAT-021
- **States:**
  - **default:** number of champions to rely on with a box per role and a picture; my champions in groups (Main, Playing, "Bad at it", Parked), each with its status as a list to choose from, and a small field "Filter" in the head of the box (POOL-013); below it the box "Gaps in my pool"; then the learning plan and "worth learning" side by side
  - **"Gaps in my pool":** the choice of the lane in its head; one sentence with how many opponents have an answer, how many have none and in how many percent of the games these are played; the open ones as small names with picture and share, at most 12 and then "n more"; "What beats them" with up to four labels; a table of up to three champions that close the gap, with whom each answers, why, and "Learn" or how many games it has; "Show all opponents" opens a sortable table that scrolls in itself, closed at first
  - **the gaps, loading:** "2 of 5 loaded" below the sentence; the box fills in by itself
  - **the gaps, offline:** what is there, and a line that there is no connection and numbers are missing
  - **no gap, or nobody would close it:** a sentence
  - **a lane without an own champion that counts:** a sentence says so; all opponents are open, and the suggestions are there as soon as their numbers are
  - **a lane without public numbers:** a sentence in place of the numbers
  - **empty:** as on SCR-overview; the learning plan stays usable
  - **empty plan, nothing to suggest:** a sentence in the box
  - **loading, offline:** as on SCR-overview; mastery is the last stored one
- **Dialog "Add champion" of "My champions":** champion (search, with a choice of the role, and up to six with the most mastery), role, Main or Playing
- **Dialog "Add to the plan" / "Change plan":** champion (search by name), goal in games, note

### SCR-live Live game
- **Purpose:** who am I playing with and against, in the seconds before the minions spawn?
- **Reached from:** the sidebar, area Solo, below "Blind pick"
- **Requirements:** LIVE-001 to LIVE-009
- **Mockup:** `mockups/live-game.html` (the text wins: one verdict for bot and support, and the labels of the app)
- **States:**
  - **looking:** "Looking for your game", and a table of the ticked accounts with their last game, what was found, and "This game at Porofessor"
  - **nothing found yet:** how often was asked, when the next time is and until when; "Look again"; after ten minutes it stops and says so
  - **found:** in the head the queue, the account and since when, "All at OP.GG" and "This game at Porofessor"; on the picture of the lane opponent "My lane" with the call in large letters, its numbers and my note; below it both teams in five rows by lane, the lane symbols between them
  - **filling:** how many of ten are there; dots where something is still to come
  - **bot, support:** both enemies of the lane in two rows, each with my record and a note of its own
  - **a lane is not sure:** "?" on the symbol; at "My lane" the other one that it may be, one click away
  - **swapping:** a lane symbol is pressed, the foot says whom it is about; another symbol of the same team swaps, Escape leaves it
  - **hidden players:** "Hidden" with the champion and nothing else
  - **ARAM and others without lanes:** two lists beside each other
  - **Arena:** one sentence and the page at Porofessor
  - **over:** "Game over", "Update" and "Look for the next game"; the overview stays
  - **no key, key ended, no connection, no account:** which one it is, and what helps
  - **a narrow window:** short names of the ranks, the letters of the sites in place of their names

### SCR-modes Unranked
- **Purpose:** how do I do in normals, ARAM and Arena, and how much time goes there?
- **Reached from:** the sidebar, area Solo, between "Strengths" and "Reality check"
- **Requirements:** MODE-001 to MODE-006
- **Mockup:** `mockups/other-modes.html` (drawn before Arena with teams of three and before the big reality check; the text wins)
- **States:**
  - **All:** large the time in these modes on the picture of the champion played most, its share of all time, and the time in ranked; below it a table with one row for each mode and a pale one for ranked; then the five champions played most of each mode
  - **Normals:** large the win rate with the record below it; champions with role, games, win rate, KDA, CS/min, "In ranked" and last game; at the right the roles
  - **ARAM:** the same without role, CS/min and ranked; at the right by label
  - **Arena:** large the average place and what is even; with both sizes of teams a switch between them; champions with average place, upper half, first places; at the right how often each place was reached, and the partner champions
  - **Arena, a champion is chosen:** its row is marked, and the right side counts only its games and says so
  - **nothing loaded:** "Load normals" with the number of games and minutes, and why it takes that long
  - **loading:** how many are there, a bar, the time left and "Stop"; the numbers grow by themselves
  - **a mode without games:** a sentence in place of its tables
  - **a narrow window:** the last game goes first, then CS/min and the first places, because the other columns say more
  - **none in the period:** a sentence, and a button that shows all
  - **no key:** what is stored stays; the line of the loading says that a key is needed
  - **no account ticked:** as on every page of Solo

### SCR-reality Reality check
- **Purpose:** how much of my life went into this game?
- **Reached from:** the sidebar, area Solo, last entry
- **Goal:** a fun and very eye-opening experience: in every chapter one thinks "no way!" and laughs. Nothing judges, nothing is red
- **Requirements:** REAL-001 to REAL-012
- **Mockup:** `mockups/reality-check.html`
- **States:**
  - **before the first click:** what the page does, and the button "Work it out"
  - **working:** how far it is; the last result stays visible
  - **default:** in the head whose games, how many, since when, and the button to do it again. At the left the list of the chapters, with "?" for each that was not opened yet; at the right one chapter: a very large number, a sentence, a picture that fills the rest, a few numbers, the way to the next chapter. In a narrow window the list is a row of numbers above
  - **getting every game:** at the foot of the first and the last chapter: how many are there and when it is done, with "Stop"
  - **few games:** smaller units, four parts of a day, no mountain beside the tower; chapters without anything to show are left out
  - **empty:** no stored game, with the way to the accounts
  - **loading, offline:** as default, it never asks a source

### SCR-counter Counter pick
- **Purpose:** they picked this, what do I play?
- **Reached from:** the sidebar, area Solo
- **Requirements:** CNTR-005, CNTR-006, CNTR-008 to CNTR-010, CNTR-012 to CNTR-016, CNTR-019, POOL-012
- **States:**
  - **no enemy chosen:** the page opens like this the first time, and after "Clear": role, search and the nine met most as pictures, and below them my champions of the role as blind picks; without a game only the search
  - **default:** the enemy with a picture, and beside each other the role, "Choose another enemy" and "Clear"; the three best of the pool; the list; beside it the chosen row with its parts, a line to a guide, mark and note; whose results count at the top right, and below the enemy as an orange label "Official statistics", with "+ my results" in green beside it when they count
  - **official statistics:** only public numbers; the parts name the own games as not counted
  - **only my results:** no public column; champions never played into the enemy stand below the others without a win rate, and the parts name the public numbers as not counted; without any game into the enemy a sentence says so
  - **general counters:** the second tab, once an enemy is chosen: every champion of the role with everybody's numbers, my own ones marked; no choice of results and no orange label; the three best at the top
  - **general counters, loading:** a line that the numbers of this enemy are being loaded; the rows follow by themselves
  - **bad at it:** such a champion stands below all others in every order of the list, with its number and the label "Bad at it" beside the name, and is none of the three; with nothing else in the role a sentence says so in their place
  - **lane:** the third tab, once an enemy is chosen: every champion with its lead at 15 minutes (GD@15, CSD@15, XPD@15), public games and my games, every column sorts; below a lead what it is made of ("all", "me") once own games count or the games are few; "few games" stands at the end; my pool is marked, and the tick "Only my pool" right behind the title "Lane into …" shows only it, with how many that are; below the table each page used with a link, elo, patch and age. No choice of results, no orange label, no three best
  - **lane, loading:** a line says so; what is known already is shown
  - **lane, source missing:** it did not answer, has no page, or has the enemy in another lane only: a sentence says which, and own games stand alone or with what the pages of my champions say
  - **nobody in this role:** `counter.nobody` with a button to the champion pool
  - **the only champion of this role is the enemy pick:** `counter.taken`
  - **loading:** the values so far, and how many champions are loaded
  - **error, offline:** stored values with their age, and which source is missing

### SCR-blind Blind pick
- **Purpose:** I pick before my lane opponent, what do I take?
- **Reached from:** the sidebar, area Solo, below "Counter pick"
- **Requirements:** CNTR-017, CNTR-018, POOL-012
- **States:**
  - **default:** at the top my lane, "Enemy picks" (up to four, none for my lane, the jungler offered first) and a line that leads to the counter pick; the recommendation large, with every part of its number and up to two more good ones, never one I am bad at (those stand at the end of the tables with the label, and with nothing else a sentence says so); below it the tabs "From my pool" and "In general" with a table: verdict (blind, ok, wait), chance to be countered, picked blind, one column per enemy pick, my results, total
  - **no good blind pick:** "No good blind pick", to pick late, and the one that loses least
  - **in general:** every champion of the lane without my results, those of my pool marked; a switch "All" or "In my pool"
  - **in general, still loading:** "6 of 15 loaded" above the table, for the 15 most played of the lane; each row fills in when its numbers come
  - **no champion of mine in the lane:** "In general" is shown; "From my pool" is hatched in grey with the word "empty" and says why when pointed at or reached by keyboard; above the table a line with three empty places says that these are all champions of the lane
  - **a pick entered for the lane chosen now:** it does not count and waits; the line under the picks names it
  - **too few public games:** "too few games", at the end, without a total
  - **numbers not loaded:** "not loaded", at the end; below the table how many there are; in general a click on it loads this champion, and it says "loading" meanwhile
  - **empty:** without a stored game as on SCR-counter
  - **loading, offline:** as on SCR-counter; in general the line above the table says that there is no connection, and how many are loaded


### SCR-live Live game
- **Purpose:** who am I playing with and against, in the seconds before the minions spawn? Draft, not built yet
- **Reached from:** the sidebar, area Solo
- **Requirements:** LIVE-001 to LIVE-009
- **Mockup:** `mockups/live-game.html`
- **States:**
  - **searching:** which accounts are asked, and when the next look is
  - **default:** my lane on top; below it ten players in five rows by lane, my team left, the enemy right
  - **filling in:** the champions at once, rank and mastery one player after the other, my lane opponent first
  - **lanes not clear:** "?" at the two lanes, which can be swapped
  - **hidden player:** "Hidden" with the champion, nothing else
  - **other mode:** two lists without lanes
  - **nothing found:** the reason, "Look again" and the page of Porofessor
  - **over:** the overview stays, with "Update"
  - **offline, no key:** as everywhere

### SCR-guests Guests
- **Purpose:** what does a friend play, and how is it going?
- **Reached from:** the sidebar, area Solo, below "Profile"
- **Requirements:** LOOK-001 to LOOK-006
- **Mockup:** `mockups/guest-accounts.html`
- **States:**
  - **default:** on top the field for a Riot ID with its region, "Delete by itself" or "Keep", and how long the loading takes; below it one row for each guest: name, rank in Solo and Flex, main role, the three champions played most, games, win rate, last game, the tick "Keep" with the day until which it stays, and the menu with the links, "Add account" and "Delete now"; "Update guests" looks at all of them; in the sidebar no accounts, because mine filter nothing here
  - **a guest is open:** SCR-profile in a tab beside "Guests", without "Back" (SET-034); below the picture a line in the colour of the page with "Guest", "Not in your numbers", the day it goes or that it stays, the tick "Keep" and "Delete now"; the accounts of the guest at the left bottom
  - **games are loading:** "66 of 100 games loaded" with a bar and the time left; rank, past seasons and mastery are there already
  - **GD@15 not loaded:** "–" in its column, and "Load GD@15" with the time at the last games
  - **looking up, not found, offline, no key:** as on SCR-add-account
  - **own account:** a sentence, and the way to my own profile
  - **one was deleted by itself:** a line with its name and "Look up again", until it is closed
  - **deleting:** asks once what will be gone
  - **nobody yet:** a sentence below the field
  - **small window:** the columns go in this order: opened; Flex; main role; last game and the third champion

### SCR-teams Teams
- **Purpose:** who is our team, who is the next opponent, and is their data there?
- **Reached from:** the sidebar, area Team
- **Requirements:** SCOUT-001 to SCOUT-009, SCOUT-011, SCOUT-022, SCOUT-024, SCOUT-031, SCOUT-032, SCOUT-036, SCOUT-050, TEAM-007, STAT-031 (icon beside the name on each card), IMP-001, IMP-006 to IMP-008
- **Mockup:** `mockups/teams.html`
- **States:**
  - **default:** the list of teams, ours first, then the enemy teams with league and day of the next match, below them the closed archive with its number; beside it the open team with its name, "Face-off", "Strengths" (the table of SCR-strengths for the whole team), "Change players", "All at OP.GG (n)" (ACC-016) and a menu, a card for each of the five roles, the substitutes in one row, and the next match
  - **card of a player:** picture of the champion they play most, symbol of the role, name, best rank, games in the role, three champions, Riot IDs small and in italics; "smurf account" at the name, or at the account when another one looks like the main account (on SCR-facts the name then says "+ smurf account"). In the top corner a menu "⋮" with the links of the account with the most games. A click opens SCR-profile; a click on the symbol chooses another role
  - **narrow window (under 1240 px):** the list stands above the open team, so that the five cards stay in one row
  - **no own team:** the list says what it is for, with a button to enter it; the enemy team with the next match is open
  - **no enemy team:** a sentence with the button "New enemy team"; the cards of our team open with the own numbers only (A-131)
  - **entering or changing a team:** in the place of the open team: name (for our own team as wanted, "Our team" without one), field for a copied page of the Prime League, pasted Riot IDs or an OP.GG link, table of players; problems stand at their field; for our own team also the field "Our page at the Alpine League"
  - **a page was pasted:** the field is empty again; below it how many players are new and how many were in the team, who was left out and why, and who is not on the page any more with "Remove them"; in the table "new" and "not on the page any more" under the name. The page of another team that is in the app opens the form of that one. Any other text: how to copy the page, in two steps
  - **a role without a player:** its card says so and leads to "Change players"
  - **role not known yet:** a question mark in a place that is free
  - **loading:** share and remaining time at the head, a thin bar and "40 of 100 games" on each card; the champions stand by mastery until there are enough games
  - **waiting:** own update, no connection or expired key (SCOUT-007.S2), in the list and at the head
  - **shared with others:** below the open team a quiet line with who changed it last and when; below its head once, for whoever was overtaken, by whom, with "OK"; below the enemy teams "Show deleted (n)" when there are any, with who deleted each of the last 30 days and "Bring back"
  - **player not found:** the list and the card say so, with a field for the correct Riot ID on the card
  - **offline, no picture:** a calm ground in the colour of the side, initials in place of the small pictures

### SCR-facts Face-off
- **Purpose:** before the draft: how do we win, with which champions, and against what?
- **Reached from:** the sidebar, area Team; "Face-off" at a team on SCR-teams and at a match on SCR-match; "Draft preparation" on SCR-match
- **Requirements:** SCOUT-012, SCOUT-013, SCOUT-020, SCOUT-023, SCOUT-025, SCOUT-029, SCOUT-030, SCOUT-033 to SCOUT-036, SCOUT-054 to SCOUT-061, SCOUT-063, DRAFT-001 to DRAFT-008, DRAFT-017, DRAFT-022 to DRAFT-024, MATCH-013, SCOUT-048, STAT-031 (icon beside each name in the part "Players", both teams), ASK-001 to ASK-008, POOL-012, IMP-004, IMP-005
- **Mockup:** `mockups/tournament-stats.html`, for the part "Tournament stats"
- **States:**
  - **the second team has a match to come:** "Set live" in the head
  - **the live match is against a team shown:** "Back to the live match" in the head
  - **default, one team:** on top the own team and a field for a second one, with the team of the next match as a button; below six parts, one at a time: "Players", "Tournament stats", "Champions", "Facts", "Draft preparation", "AI analysis"
  - **two teams:** both on top in their colours, the second one with the next match and an X, always in the same size; "Champions" has the win rates of blind picks; "Include our results" at the top
  - **a filter on "Players":** only the champions that match are there, with those of another role or played long ago where the filter asks for them; "Both teams" counts more than 10 games or 30,000 points, orders by that, and has the others paler below
  - **bad at it:** a champion the player of the app has set to "Bad at it" is named nowhere as theirs to pick, to blind pick, to answer with or to bring in a pair. "Players" keeps it at its place with that word as a label, "Champions" has it at the end of their list with the same numbers, the label in place of "blind pick" or "don't blind", and of the reasons only those that ask for care; the prompt for the AI lists it as not wanted. Where only such a champion would fit ("Pairs that work", a filter of "Champions"), the sentence there says so
  - **part "Tournament stats":** for each team a box in its colour that says in five words how it plays, with the numbers small below; then for each team the list of its games, the newest five first, on green or red, with both sides as five pictures, beside each other from 1500 px of window width on; then a table for lanes, objectives and what decides their games, with both teams beside each other and "So for you" at the end when the own team and one enemy have enough games (below the numbers up to 1100 px of window width); the records by gold, length and side; picks and bans; fights, splitpush and hypercarry. One team alone has the whole width
  - **"Tournament stats", few or no games:** under 5 games a note in yellow in place of the five words; without a game a sentence with what to do, and "no game" in the tables
  - **"Tournament stats", minutes missing:** a line at the head of the lanes says for how many games the gold at 15 minutes is known, with "Load the minutes of n games", then the games to go with "Stop"; without a key the line says what is missing
  - **one team hidden:** the other one alone over the whole width, with a button that brings the hidden one back
  - **two enemy teams:** as above, with the names of both in place of "we"
  - **more than five in a team:** below the parts a closed line "Who plays for …" with the names of the five; open, everybody with tick, symbol of the role and rank, the sixth tick only after one was taken away. A role nobody plays is named, with a field for who takes it. A choice made here counts on this page, until "Keep for the match" keeps it for all of us

  - **loading:** a moving sign with the share and a sentence that it takes some minutes and why; below it what is known so far, champions by mastery
  - **nothing stands out, too few games, no own team, no team at all:** a sentence that says which of these it is, with a button to SCR-teams where something is missing
  - **offline:** same as default, with the age of the data
  - **part "Draft preparation":** for the own team and one enemy: on the left the questions as a numbered list, each with a short answer, the chosen one with its full answer and the field "What we decided"; on the right the notes about this enemy, which stay in sight while the answers scroll, with "Saved" beside their heading; where the part is narrower than 1100 px the notes stand below the questions. With a fearless match that has played games, one line names what is gone for both. Without both teams, or with one hidden, a sentence says what is missing, with a button to SCR-teams where something has to be entered; the notes about an enemy are there all the same, and with two enemies each has its own. What could not be stored stays, with "Try again" (DRAFT-001 to DRAFT-007, DRAFT-017, DRAFT-023, DRAFT-024)
  - **part "AI analysis":** for the own team and one enemy, both shown, else a sentence that says so; nothing stored yet: the questions, the prompt as a document (symbol, length, games behind it, first lines, "Show all", "new" for a moment after a change), "Copy prompt", what is in it and what never is, and the field for the answer; an answer that cannot be read: what is missing, the text stays; an analysis: the symbol "written by an AI" at its head, at every list and at its entry below, its players as links, the stored games beside each champion, how many games came since; below it up to five analyses of the two teams, deleted with "Undo" (ASK-001 to ASK-006)
  - **an own AI is connected:** the questions and one button "Analyse" with the name of the model; copying the prompt and pasting an answer are folded below it, and unfold by themselves after a failure. Without one they are there as before, with a quiet hint that leads to SCR-settings; while it writes: the sign of the AI, the model, the time that has passed and "Cancel"; a failure: which one in plain words, and that copy and paste works all the same; an answer in another form stands in the field for the answer with what is missing; the analysis has the name of the model at its head (ASK-008)

### SCR-player Details of a player
- **Purpose:** what does this player play, and how well?
- **Reached from:** a name on SCR-facts and SCR-match, a champion or a fact on SCR-facts; a tab
- **Requirements:** SCOUT-012.S12, SCOUT-013 to SCOUT-017, SCOUT-023, POOL-012
- **States:**
  - **default:** in a tab; a head in the colour of the team with the symbol of the role, the name in large letters, the team in a word; accounts; the chosen champion with its picture; the table of all champions, at its end those with much mastery and no ranked games; beside it the answers
  - **bad at it:** among our answers such a champion of the player of the app stands last with that word as a label, and "best" is the first one without it; in the table of all champions it has the label at its place, also without a ranked game
  - **no games yet:** champions by mastery, and a sentence that games follow

### SCR-profile Profile of a player
- **Purpose:** who is this player, and what do they play?
- **Reached from:** a card or a substitute on SCR-teams; a tab
- **Requirements:** SCOUT-037, STAT-001, STAT-002, STAT-005 to STAT-008, STAT-011, STAT-021, STAT-024, STAT-028, STAT-030, STAT-034 to STAT-038, ACC-017, TEAM-007
- **States:**
  - **default:** in a tab; "Strengths" is the last entry of the switch over the picture and leads to SCR-strengths; as SCR-overview, with the name of the player as the title, also with several accounts, which are then called "Combined accounts" below it, and their accounts in the sidebar below the pages of the area Team, each with rank and tick
  - **a champion:** SCR-champion with the numbers of this player, "Back" leads to the profile
  - **a player of our team who shares their pool:** at the end of the left column "Champion pool" with status, goal and the own rating of this player, only to read
  - **no games yet, all accounts unticked, nothing in these filters:** a sentence that says which of these it is, and what to do
  - **player or team deleted:** a sentence and the way back

### SCR-matches Matches
- **Purpose:** which matches do we have, how did they go, and how do I start a new one?
- **Reached from:** the sidebar, area Team
- **Requirements:** MATCH-001, MATCH-005 to MATCH-007, MATCH-013, TEAM-007, TEAM-008, IMP-002, IMP-003, IMP-006 to IMP-009
- **States:**
  - **set live:** "Set live" at every match that is shown with its games; the live one says "Live" in its place
  - **default:** the form for a new match, our games together, all matches with the picks of every game; a click anywhere opens the match, or the game that was clicked; every game can be removed
  - **no match yet:** a sentence and the form
  - **a page was pasted:** the last row of the form is the field for the page of a match at the Prime League. Then the form shows the enemy ("new" when the app does not know them), date and time to change, the league, and a line with "Best of 3", which line-ups are in and how many players come with the enemy; "Discard the page" empties it. Nothing says which team is ours: both names as buttons. The enemy is unknown and nobody of them on the page: the same field asks for the page of that team. Somebody was left out: their names, with "Open the match"
  - **Alpine League:** one line below the form: when one of us looked last, with "Update" (at most every ten minutes), what is wrong since then, or without a link what it would bring with a button to SCR-teams. A match it found has the label "New · Alpine League" until it was opened on this PC
  - **shared with others:** below the matches "Show deleted (n)" when there are any, as on SCR-teams
  - **somebody else writes a match:** a label with their name at that match ("Ada writes"); it can be opened and set live, but neither be deleted nor lose a game
  - **no enemy team or no own team:** what is missing, with a button to SCR-teams

### SCR-match Match with its draft
- **Purpose:** what do we ban and pick now, against exactly this team?
- **Reached from:** a match on SCR-matches; "Open the match" on SCR-facts (without a match it is "New match" and leads to SCR-matches)
- **Requirements:** MATCH-002 to MATCH-004, MATCH-008 to MATCH-014, DRAFT-009 to DRAFT-016, DRAFT-018 to DRAFT-023, DRAFT-025, SCOUT-018, SCOUT-020, SYN-010, SYN-011, TEAM-007, TEAM-008, IMP-003 to IMP-006, IMP-010
- **States:**
  - **live or not:** "Set live" in the head, in a window narrower than 1600 only as a ring with a dot (named on hover and for screen readers), so that the head stays one line high; in the live match "Live", "Close live match" and "Face-off" with its word. When another match was live until now, one line says which one is no longer live
  - **default:** as in the champion select: our team on the left, theirs on the right, bans above, the picks in the order in which they were made; in the middle whose turn it is in the colour of that team with "Undo", the field for the next champion, and the advice, whose rows say which role can pick early and which should wait; below it the button "Draft preparation", which leads to that part of SCR-facts with both teams
  - **from a league:** below the head one line with the league, "Best of 3", "Moved from … to …" and whose line-up is not handed in yet; where the league says something else than what was entered, both with "Take over" and "Keep"; for a coming match of the Prime League the field for its page
  - **more than five in a team:** below the picks of that team "Who plays for …" as on SCR-facts, kept with the match at once
  - **experimental:** a match with a draft says "Experimental" beside its name, in a window narrower than 1600 under it; with pointer or keyboard it says that the page works and will be extended
  - **what I do not want:** a champion the player of the app has set to "Parked" or "Bad at it" is named nowhere for them; in the lists of the questions (SCR-facts) it stands at the end with that word as a label, and when nothing else is left the row says so
  - **blind lane:** while two or more of our roles are open and at least one of them has no opponent yet, one row with a button for each such role (symbol and name), the proposed one pressed, and in a few words why; with only one such role, the role without a button. At our bans it stands above the advice, at picks below it
  - **our bans 1 to 3:** the rows of the bans say their kind in short words ("target ban", "OP pick", "guards first pick"); below the large one a list "OP picks this patch" with role, games, who knows the champion, and the win rate of everybody; with older numbers it names their patch; without public numbers it is not there
  - **our bans 4 and 5:** above the advice a list "Protect blind <lane>", which names our champion it protects ("answers to <champion>"), with what their player knows that is ahead of it, or a line that no ban stands out; below it, if anything, a list "Into our comp" with the picks each champion is good against, marked with their lane symbol
  - **synergies:** under a row of our picks the points with each of our picks ("by labels" without numbers of the pair), why a champion stands first ("no strong crowd control yet", or a rule with "your rule" or "guides agree"), and a remark for one further behind that would fill a gap; at their likely picks "with theirs", "into ours" and "best for them"
  - **nothing stands out:** a sentence in place of the advice
  - **draft complete:** both teams, the kind of damage, and the buttons for the result
  - **without a draft:** only the results, with a button to add the draft
  - **from the match day on:** one line below the head says how many games came from Riot, when it looked, and what holds it up, with "Look now"; a game that came from Riot has "Details" beside its result, which opens it in a tab
  - **shared with others:** at the end of the page who changed the match last and when; below the head once, for whoever was overtaken, by whom, with "OK"
  - **somebody else writes:** one line above the draft, "Ada writes. You see it live.", with the button "Write myself". The draft, the results, the line-up, the games, the day and "Delete" are locked and stay readable, and the field for the next champion is gone; the advice, its reasons and the ways to other pages work as before
  - **I write:** "You write." in small letters beside the buttons for the result. Nothing when nobody writes, and nothing of all this without a code
  - **no connection to the others:** the line says since when, and for those who watch that this is what the writer had entered by then
  - **I was too late:** once, below the head, whose version counts, with "OK"
  - **games or public numbers still loading:** the draft can be entered; the advice says what is missing
  - **offline:** same as default, with the age of the data

### SCR-synergies Synergies
- **Purpose:** what goes together, and what answers it?
- **Reached from:** the sidebar, area Team
- **Requirements:** SYN-001 to SYN-009, SYN-012, SYN-013, POOL-012, TEAM-007
- **Mockup:** `mockups/synergies.html`, page "Synergies"
- **States:**
  - **default:** five parts: strong this patch, champion pairs with the steps of the chosen one beside them, answers to a pair, label rules with what a team should have, our players. The page opens with champion pairs, and above them stands the switch "What we can play" or "All champions", larger and filled in the colour of the page, so that it looks like none of the filters
  - **strong this patch:** five narrow lists side by side, one for each role (three beside each other at 960 px), under "OP" and "Strong", each row with WR, pick and ban, the places won or lost since the patch before, and the name of who of us plays it; a list with more than 15 rows scrolls inside. Below them the ten strongest pairs of two roles. Each champion has its rating as a letter, S+ to D. At the top the tick "Only what we play", and the choice of the patch once two are stored; an earlier patch has a label beside the choice
  - **bad at it:** a champion the player of the app has set to "Bad at it" makes no pair and no answer under "What we can play", and their name does not stand beside it in "Strong this patch"; among all pairs it stays, and "Who of us plays it" has their games with the label. When that leaves a list of ours empty, its sentence says that all of ours have such a champion
  - **strong this patch, new patch with too few games:** a sentence at the top, and the last patch until then
  - **loading:** what is there already, with the number of champions still to come; on "Strong this patch" "6 of 15 loaded" above the pairs
  - **nothing stands out:** a sentence above the list; the ten pairs are there all the same
  - **no own team:** "Our players" says what is missing, with a button to SCR-teams
  - **offline:** same as default, with the patch of the numbers

### SCR-ai Ask AI
- **Purpose:** ask the own AI anything, with the numbers of the app already in the question.
- **Reached from:** the sidebar of both areas, without leaving the area; "Ask AI" on SCR-game, SCR-overview, SCR-profile, SCR-teams, SCR-match and SCR-facts, each in a tab
- **Requirements:** ASK-009 to ASK-017
- **States:**
  - **default:** on the left "New chat" and all chats by day, each with its first question, what it is about and the time; the chats about one game in a box under its head, with both champions, the score, won or lost and the day of the game; on the right the open chat: questions on a lighter ground, answers with a dashed edge in the colour of the AI, its sign, the model and the time; the field at the bottom stays, with the tokens of the chat and "Send"; the model in the head, and "Delete chat"
  - **new chat:** in "Solo" the sidebar shows the accounts, because "My profile" counts the ticked ones (SCOUT-021.S4); "What is it about?" with five buttons and a choice of the game or the team, the text that goes along as a document that unfolds, with its length, and three questions; "Copy text" beside "Send"
  - **in a tab:** one chat over the whole width without the list, the text unfolded and the first question written; "New chat" in the head once it was sent
  - **the AI looked something up:** one dashed line "Looked up" with what it was, which unfolds to exactly what was sent (ASK-014)
  - **answered:** below the last answer up to three dashed buttons with questions to go on with; a click sends one (ASK-009.S8)
  - **rated:** below each answer two small buttons with a thumb, "Good" and "Not good"; the chosen one is green or red. "Not good" unfolds two fields and a line that says who reads them; once saved, both texts stand there with "Change". The same below an analysis on SCR-facts (ASK-016)
  - **writing:** the sign of the AI, the model, the time that has passed and "Cancel"; a small sign at its row in the list
  - **no answer:** which reason in plain words, "Try again" and "Change the question"
  - **deleted:** "Deleted: …" with "Undo" above the list until the page is left
  - **nothing known about it:** a sentence that says so, with "Ask without numbers"
  - **no own AI:** what one is good for and what it costs, "Connect in the settings"; "Copy text" works, "Send" does not
  - **no chats yet:** a sentence in place of the list
- **Notes for design:** only the list and the chat scroll, never the page. Mockup: `mockups/ai-section.html`

### SCR-docs Docs
- **Purpose:** where do I begin, how do I set it up, and how does it calculate?
- **Reached from:** the sidebar, both areas, heading "Library"; "Why a key?" at a field for the key
- **Requirements:** SET-018, SET-019, SET-032, SET-036
- **States:**
  - **first opened:** "I want to …", above the two headings: the wishes in three groups (first steps, Solo, Team), one line each with the symbol of the page it begins on. A click unfolds its steps with a button to that page, and one to its maths or its tutorial; one is open at a time
  - **default:** on the left the topics under two headings, "Tutorials" (Riot key, my own AI, where my data is, backup, shared team, matches from the leagues) and "Maths" (the topics of SCR-maths), one at a time; on the right the topic. A tutorial: the why as its first sentences, then at most five steps or facts, then a button to the place in the app
  - **not in the app yet:** the topic says so at its head, in words
  - **opened from a field for the key:** the tutorial "Riot key" with "Back"
  - **offline, no account, no team:** same as default

### SCR-about About
- **Purpose:** what is this app for?
- **Reached from:** the sidebar, both areas, last entry of the heading "Library"; a quiet link on SCR-setup
- **Requirements:** SET-031
- **States:**
  - **default:** two or three sentences, below them Solo and Team beside each other, each point with the symbol and the name of its page and one line; a click opens the page. The last line names the sources and the notice about Riot Games
  - **small window (960 px):** the two lists stand one below the other
  - **first start:** the same text with "Back", the points lead nowhere yet
  - **offline, no account, no team:** same as default

### SCR-maths Maths
- **Purpose:** where does this number come from, and how sure is it?
- **Reached from:** the sidebar, area Team, heading "Library"
- **Requirements:** SET-018, SET-019
- **States:**
  - **default:** on the left nine topics (champion pool, counters with the tab "Lane", blind picks, gaps in the pool, bans, pick advice, lanes, synergies, strengths), one at a time; on the right the question as heading, the formula in boxes, one worked example as a table (step, goes in, comes out) with "Does not know" beside it, and below them the fixed numbers with value, effect and how sure (measured, study, judgement, each with a mark). At 960 px "Does not know" stands below the example. The topic chosen last is kept while the app runs
  - **offline, no account, no team:** same as default

### SCR-labels Champion labels
- **Purpose:** what does the app think each champion can do, and is it right?
- **Reached from:** the sidebar, area Team, heading "Library" (German "Bibliothek"). Under it stands what sets the system up and is not used from match to match; later also the rules between labels and "Maths"
- **Requirements:** SCOUT-038 to SCOUT-041, SCOUT-049, TEAM-007
- **States:**
  - **default:** on the left the search and below it all labels with the number of their champions, in a list that scrolls by itself; on the right what was opened last, at first the label with the most champions. The head says how many changes were made by hand, with "Take back all"
  - **question mark beside the name:** pointed at, pressed or reached by keyboard, it says what the labels are, where they come from and which pages use them
  - **searching:** labels and champions under their own headings
  - **a label:** name, meaning, number, the search for adding, up to eight suggested champions, and its champions with pictures, each with a × that takes the label away, as far as it can be taken away
  - **a champion:** picture and name, its labels as chips, each with a × (not those of which there is exactly one, such as AD or AP: another one takes their place), the search for adding, up to eight suggested labels, and below what was taken away by hand
  - **nothing found:** a sentence and "Create label"
  - **overtaken by somebody else:** a line below the head says once by whom, with "OK"; the same for rules and checks on SCR-synergies
  - **nothing known about a champion:** the page says so and offers the search for adding
  - **a label without champions:** a sentence and the search for adding

### SCR-settings Settings
- **Purpose:** choose the language, change the key and the storage folder, save everything as one file and bring it back, see the sources in detail, read the Riot notice.
- **Requirements:** SET-002, SET-005, SET-006, SET-009, SET-014, SET-017, SET-022, SET-024, SET-025, SET-026, SET-027, SET-029, SET-030, ASK-007, SET-035, TEAM-001, TEAM-003, TEAM-012
- **States:**
  - **default:** "Language" as the first box, "English" and "Deutsch"; last four characters of the key with "Replace", or, when it has ended, a sentence and the field; "Always ask me for the Riot key", off at first; where the data is, with a button that opens the folder, what a saved file holds, "Save as a file" and "Bring a saved file back"; the own AI; list of sources with last success, and the last error of those that fail; the buttons to the log file and "Copy for an AI"; "Updates" with the version, the last check and "Check now" (SET-024); notice; below everything one small line that says who made the app (SET-029)
  - **sharing, no code:** the box "Sharing" below the Riot key: what it is for in one sentence, one field "Activation code", "Check and save"; what all of us would see and what never leaves this PC; at the end the quiet entry "I look after the database"
  - **sharing, the code of somebody else:** the question "Are you Pico?" in a dialog, with what happens then, "No, don't use it" first and "Yes, that's me"; the same where a code is entered at the first start (TEAM-003.S6)
  - **sharing, with a code:** "Connected as" and the name, the last four characters, since when, the last exchange, "Replace" and "Remove"
  - **sharing, something is wrong:** in plain words which of these: no code, only a part of it, refused, blocked, no connection, this app has to be updated; the code stays in the field
  - **sharing, for the owner:** opened by the quiet entry: one field for the login that Neon shows under "Connect", with the sentence that it is not kept; then "Set up the database" when it has no tables; then a table of the people with the day of the last exchange, "New code" and "Block", and above it "New code for" with the players of the own team and a free name
  - **sharing, a new code:** the code once in full with "Copy", the sentence to send it to this person only, and "Done"; before it the line "Trying the code"
  - **checking, loading a version, check failed:** a line below "Check now"; started from the source: a sentence in place of the check
  - **saving as a file:** "Saving" until it is done, then when, how large and where, or why it did not work; it stays when the page is left
  - **the language could not be kept:** a line below the choice (A-328)
  - **own AI, none connected:** who pays and that nothing is sent without a click; Claude, OpenAI, a program on this PC or "Other", which fills in the address; address, key, "Check and save"; an address without a list of models: a field for the name of the model and "Save without a check"
  - **own AI connected:** whose it is, address, last four characters of the key, "Replace", "Remove", and the choice of the model, which has no default; the form for a new key begins with the stored address
  - **own AI, other address:** a sentence that some makers show their models without a key, so that the first question tests it
  - **developer:** the last box, folded: how often each prompt and version was good or not, "Save as a file" and "Copy", the ones that were not good with both texts and whose they are, and one prompt at a time as a text field with "Use on this PC" and "Publish for all", which asks for the login of the owner in a dialog (SET-035)
  - **sharing, one step behind:** a line in the box "Sharing" and in "Developer" that says what waits and who has to do what once (TEAM-001.S8)
  - **error:** as in SCR-setup; for the own AI in plain words what was refused, and that nothing was stored; a model that was not stored and a removal that did not work are said as well

### SCR-storage Change storage folder
- **Purpose:** see the exact new folder and decide what happens to the data.
- **Requirements:** SET-009, SET-010, SET-011, ASK-008
- **Reached from:** "Choose another folder" and "Use standard folder", in SCR-settings and next to "Try again" on the message about data that cannot be opened
- **States:**
  - **free folder:** full path; "Move my data" (first choice), "Start empty there", "Cancel"; hint about cloud folders
  - **folder with data of this app:** full path and when it was last changed; "Use this data", "Cancel"
  - **no data to move** (SET-011): without "Move my data"
  - **the own AI writes:** a line above the buttons that its answer would be lost; gone once the answer is there (ASK-008)
  - **working:** buttons disabled, "Moving"
  - **done or failed:** the dialog closes, SCR-settings says what happened

### SCR-restore Bring a saved file back (CR-0069)
- **Purpose:** see what a saved file holds before it takes the place of the present data.
- **Requirements:** SET-027
- **States:**
  - **default:** the file and the present data beside each other: last change, accounts, matches, teams; what happens to the present data; "Bring back" and "Cancel" (first choice)
  - **loading:** both buttons disabled, a line that says what is being done
  - **error:** damaged, from another program, or from a newer version: only "Close"; failed on the way: that the previous data is still in use, and why
  - **empty:** no present data: the right half says so

## Screens that are gone

| Screen | Was | Gone with |
|---|---|---|
| SCR-matchups | Matchups of one own champion | CR-0016 |
| SCR-comparison | Draft with questions, both teams side by side | CR-0015, now SCR-facts, SCR-player and SCR-match |
| SCR-statistics | Statistics: every number by champion and lane opponent, hidden until switched on | CR-0067, now SCR-strengths |
