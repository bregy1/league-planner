# Screens

Navigation, screen inventory and the states of every screen. Behaviour lives in the requirements (`product/`); this file says where it appears. Look and feel come from `direction.md` and `tokens.md`; the mockup shows the target picture.

Screens are added here when their area gets requirements. This is the state for slices 0 to 5 and the enemy team.

## Navigation map

- App start
  - no key stored → SCR-setup → SCR-add-account → SCR-overview
  - key stored → SCR-overview
  - stored data not readable → message with the file location (SET-008)
- SCR-shell (around every page except SCR-setup)
  - Sidebar: switch between Solo and Team, pages; in Solo the account boxes and "Add account" → SCR-add-account
  - Status bar: sources, update, settings → SCR-settings

A page appears in the sidebar once it is built; there are no dead entries. Each of the two areas opens with the page shown there last (SCOUT-021).

## Inventory

| Screen | Name | Area | Reached from |
|---|---|---|---|
| SCR-setup | First start | SET | App start without a key |
| SCR-shell | Frame: sidebar and status bar | SET, ACC | Always visible |
| SCR-add-account | Add account (dialog) | ACC | Sidebar, SCR-setup, empty overview |
| SCR-overview | Overview | STAT | App start, sidebar |
| SCR-statistics | Statistics | STAT | Sidebar, "Open statistics" on SCR-overview |
| SCR-champion | Champion | STAT | An own champion in any table; the sidebar under "Champion pool", once opened |
| SCR-pool | Champion pool | POOL | Sidebar, group "Champions" |
| SCR-matchups | Matchups | CNTR | Sidebar, group "Champions" |
| SCR-counter | Counter pick | CNTR | Sidebar, group "In game" |
| SCR-teams | Teams | SCOUT | Sidebar, area Team, group "Prepare" |
| SCR-facts | Overview (team) | DRAFT | Sidebar, area Team, group "Prepare" |
| SCR-comparison | Draft | SCOUT, DRAFT | Sidebar, area Team, group "Prepare"; "Draft" on SCR-teams; a fact on SCR-facts |
| SCR-settings | Settings | SET | Right end of the status bar |
| SCR-storage | Change storage folder (dialog) | SET | SCR-settings, message about missing data |

## States per screen

### SCR-setup First start
- **Purpose:** connect the app to Riot once.
- **Requirements:** SET-001, SET-002
- **States:**
  - **default:** short explanation, link to Riot's developer page, key field, button
  - **loading:** button disabled, "Checking"
  - **error:** `setup.key.rejected` or `setup.key.notChecked` below the field; the input stays

### SCR-shell Frame
- **Purpose:** navigation, whose data, how fresh.
- **Requirements:** SET-003, SET-005, ACC-002 to ACC-011, ACC-014, SCOUT-021
- **States:**
  - **default:** switch between Solo and Team; in Solo account boxes with checkbox, name, rank; status bar with patch, stored matches, sources, last update
  - **account not found:** field for the current Riot ID in its box (SET-004)
  - **matches missing:** the status bar says how many will be tried again and how many are not available
  - **empty:** no account: only "Add account"
  - **loading:** progress and remaining time in the status bar, first of the matches, then of the gold at 15 minutes
  - **waiting for Riot:** remaining waiting time in the status bar
  - **key expired:** notice with key field above every page
  - **offline:** the status bar says so; everything else stays usable
  - **many accounts:** from the point where they no longer fit, only the list of accounts scrolls
- **Notes for design:** moving and removing an account sit in a small menu on the box, so both work by keyboard. The window cannot be narrower than 960, because the table of recent games needs that.

### SCR-add-account Add account
- **Purpose:** add an own account.
- **Requirements:** ACC-001
- **States:**
  - **default:** field for the Riot ID with an example, region set to EUW
  - **loading:** button disabled, "Looking up"
  - **error:** `account.add.notFound`, `account.add.format`, `account.add.wait`, `source.offline` or `source.fault` below the field; the input stays

### SCR-overview Overview
- **Purpose:** how am I doing, over all accounts?
- **Requirements:** STAT-001 to STAT-009, STAT-011, STAT-020, STAT-021, ACC-009
- **States:**
  - **default:** filters for period and queue at the top; win rate and key numbers on the picture of the most played champion; solo, flex and roles; seven of the most played champions, or all; table of recent games
  - **nothing matches the filters:** `stat.empty.filtered` with a button to show all games
  - **empty:** the four cases of STAT-006, and "no games loaded yet" when the last update could not load any
  - **loading:** numbers of what is already there, with "100 of 1,000 loaded"
  - **offline:** same as default

### SCR-statistics Statistics
- **Purpose:** where do my numbers come from, and against whom?
- **Requirements:** STAT-001, STAT-007 to STAT-009, STAT-012 to STAT-014, STAT-017, STAT-023
- **States:**
  - **default:** filters for period, queue, role and own champion at the top; hardest and best matchups with a choice of the kind of opponent; breakdown with a choice of the grouping
  - **empty:** as on SCR-overview; when nothing matches the filters, a button to show all games
  - **loading, offline:** as on SCR-overview

### SCR-champion Champion
- **Purpose:** how do I do on this champion, and against whom?
- **Reached from:** an own champion in any table; the sidebar under "Champion pool", once a champion was opened (A-56)
- **Requirements:** STAT-007, STAT-015 to STAT-019, STAT-021, STAT-022
- **States:**
  - **default:** picture, win rate against the own average and key numbers at the top; hardest and best matchups with a choice of the kind of opponent; after the lane; game length; games with this champion
  - **no gold difference known:** a sentence in place of the table "After the lane"
  - **empty:** `champion.empty` when no game with this champion matches the filters, with a button to show all games; else as on SCR-overview
  - **loading, offline:** as on SCR-overview; without a stored picture the numbers stand on the plain ground

### SCR-pool Champion pool
- **Purpose:** what can I really play, and what do I learn next?
- **Reached from:** the sidebar, group "Champions"
- **Requirements:** POOL-001 to POOL-010, STAT-021
- **States:**
  - **default:** number of champions to rely on with a box per role and a picture; my champions in groups; below it the learning plan and "worth learning" side by side
  - **empty:** as on SCR-overview; the learning plan stays usable
  - **empty plan, nothing to suggest:** a sentence in the box
  - **loading, offline:** as on SCR-overview; mastery is the last stored one
- **Dialog "Add champion" / "Change plan":** champion (search, with a choice of the role once the general list is loaded), goal in games, note

### SCR-counter Counter pick
- **Purpose:** they picked this, what do I play?
- **Reached from:** the sidebar, group "In game"
- **Requirements:** CNTR-005, CNTR-006, CNTR-008 to CNTR-010, CNTR-012, CNTR-013
- **States:**
  - **default:** the enemy with a picture, search and the nine met most; the three best of the pool; the list; beside it the chosen row with its parts, mark and note; "Include my results" at the top
  - **only public numbers:** the top says that own results do not count; the parts name the own games as not counted
  - **no enemy chosen:** the most met opponent of the role is chosen; without a game only search and a sentence
  - **nobody in this role:** `counter.nobody` with a button to the champion pool
  - **the only champion of this role is the enemy pick:** `counter.taken`
  - **loading:** the values so far, and how many champions are loaded
  - **error, offline:** stored values with their age, and which source is missing

### SCR-matchups Matchups
- **Purpose:** which opponents are hard for this champion of mine?
- **Reached from:** the sidebar, group "Champions"
- **Requirements:** CNTR-007 to CNTR-010, CNTR-012, CNTR-013
- **States:**
  - **default:** the champion with a picture and a search for another one, hardest, easiest and most met; the list in three groups; beside it the chosen row; "Include my results" at the top
  - **empty pool:** `counter.nobody` with a button to the champion pool
  - **only public numbers, loading, error, offline:** as on SCR-counter

### SCR-teams Teams
- **Purpose:** who is our team, who is the next opponent, and is their data there?
- **Reached from:** the sidebar, area Team
- **Requirements:** SCOUT-001 to SCOUT-009, SCOUT-011
- **States:**
  - **default:** our team; table of enemy teams with league, match day, players and data, below it the closed archive with its number; the players of the chosen team with role, games and result
  - **no own team:** the box says what it is for, with a button to enter it
  - **no enemy team:** a sentence with the button "New enemy team"
  - **entering or changing a team:** name, league, match day, field for pasted Riot IDs or an OP.GG link, table of players; problems stand at their field
  - **loading:** games per player, progress and remaining time of the team
  - **waiting:** own update, no connection or expired key (SCOUT-007.S2)
  - **player not found:** field for the correct Riot ID in the row
  - **deleting:** asks once and says what will be gone

### SCR-facts Overview (team)
- **Purpose:** what is worth knowing about the next match?
- **Reached from:** the sidebar, area Team
- **Requirements:** DRAFT-008
- **States:**
  - **default:** the first fact large on the picture of its champion, the others as rows with picture, sentence, meaning and a button to the question; choice about whom
  - **loading:** what is known so far, and a sentence that more follows
  - **nothing stands out, no games of theirs, no enemy team, no own team:** a sentence that says which of these it is, with a button to SCR-teams where something is missing
  - **offline:** same as default, with the age of the data

### SCR-comparison Draft
- **Purpose:** what do they play, what do we ban, pick and answer?
- **Reached from:** the sidebar, area Team; "Draft" on SCR-teams; a fact on SCR-facts
- **Requirements:** SCOUT-012 to SCOUT-020, DRAFT-001 to DRAFT-007
- **States:**
  - **default:** the enemy team, match day and age of the data; the questions with their short answers and "They picked"; five roles with both players and their champions; the answer to the chosen question
  - **first minutes:** champions by mastery, no ban values, and a sentence that games follow
  - **few games:** marked at the player and at the value
  - **later game of the series:** champions that are gone are crossed out, with "Reset"
  - **own champion chosen:** how it stands against the champions of the opponent
  - **no enemy team or no own team:** what is missing, with a button to SCR-teams
  - **no ban stands out:** a sentence in place of the list
  - **offline:** same as default, with the age of the data

### SCR-player Details of a player
- **Status:** in CR-0015, mockup `mockups/matches.html`
- **Purpose:** what does this player play, and how well?
- **Reached from:** a player, a champion or a fact on SCR-facts; a tab
- **Requirements:** SCOUT-013 to SCOUT-017, SCOUT-023
- **States:**
  - **default:** "Back", name with role, team and accounts; the chosen champion with its picture; the table of all champions; beside it the answers
  - **in a tab:** as default, with "Close" in place of "Back"
  - **no games yet:** champions by mastery, and a sentence that games follow

### SCR-matches Matches
- **Status:** in CR-0015, mockup `mockups/matches.html`; takes the place of SCR-comparison in the sidebar
- **Purpose:** which matches do we have, how did they go, and how do I start a new one?
- **Reached from:** the sidebar, area Team
- **Requirements:** MATCH-001, MATCH-005 to MATCH-007
- **States:**
  - **default:** the form for a new match, our games together, all matches with the picks of every game
  - **no match yet:** a sentence and the form
  - **no enemy team or no own team:** what is missing, with a button to SCR-teams

### SCR-match Match with its draft
- **Status:** in CR-0015, mockup `mockups/matches.html`
- **Purpose:** what do we ban and pick now, against exactly this team?
- **Reached from:** a match on SCR-matches; a fact on SCR-facts
- **Requirements:** MATCH-002 to MATCH-004, DRAFT-009 to DRAFT-017
- **States:**
  - **default:** as in the champion select: our team on the left, theirs on the right, bans above; in the middle whose turn it is, the field for the next champion, and the advice; the questions below
  - **nothing stands out:** a sentence in place of the advice
  - **draft complete:** both teams, the kind of damage, and the buttons for the result
  - **without a draft:** only the results, with a button to add the draft
  - **games or public numbers still loading:** the draft can be entered; the advice says what is missing
  - **offline:** same as default, with the age of the data

### SCR-settings Settings
- **Purpose:** change the key and the storage folder, see the sources in detail, read the Riot notice.
- **Requirements:** SET-002, SET-005, SET-006, SET-009
- **States:**
  - **default:** last four characters of the key with "Replace"; list of sources with last success and last error; notice
  - **error:** as in SCR-setup

### SCR-storage Change storage folder
- **Purpose:** see the exact new folder and decide what happens to the data.
- **Requirements:** SET-009, SET-010, SET-011
- **Reached from:** "Choose another folder" and "Use standard folder", in SCR-settings and next to "Try again" on the message about data that cannot be opened
- **States:**
  - **free folder:** full path; "Move my data" (first choice), "Start empty there", "Cancel"; hint about cloud folders
  - **folder with data of this app:** full path and when it was last changed; "Use this data", "Cancel"
  - **no data to move** (SET-011): without "Move my data"
  - **working:** buttons disabled, "Moving"
  - **done or failed:** the dialog closes, SCR-settings says what happened
