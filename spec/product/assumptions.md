# Assumptions — League Team Planner

Decisions Claude made so that work can go on. Any of them can be overruled; say the number. When an assumption is confirmed or changed, the affected file is updated and the line gets the date.

| # | Assumption | Why | If wrong |
|---|---|---|---|
| A-01 | All accounts are on EUW; the region can be chosen per account | Swiss player | Small |
| A-02 | Ranked solo, ranked flex, Ranked 5s and games with a tournament code count for statistics. Other modes are not even loaded (A-19) | "Ranked only", decided by the boss on 2026-12-27; Ranked 5s and tournament games added from his notes of 2026-12-29 (CR-0032) | — |
| A-03 | "Season" is the default period; matches are kept for good | Riot deletes old matches from its service | Small |
| A-04 | One player per PC in v1, without a login | Only the boss uses it | Medium |
| A-05 | The own rating never changes the estimate; both stand side by side | Otherwise you would confirm your own opinion | Small |
| A-06 | The estimate pulls results strongly towards the own average (as if 100 average games had been played) | Fits published data on how streaks continue; the number can be changed | Small |
| A-07 | Counters against a whole team come in v2 instead of v3 | Same formula, data available | Small |
| A-08 | Team size up to 10 people, one team server for all | Friends only | Small |
| A-09 | The Riot key is requested as a personal key for a private community | Matches how Riot describes that key type | Large: friends could not use it |
| A-10 | The success measures in `vision.md` | The brief names none | Small |
| A-11 | Accessibility: the musts in the design direction, not a full WCAG audit | Private tool for friends | Medium |
| A-12 | Only a dark theme in v1 | Used beside the game | Small |
| A-13 | Notes and marks stay private by default, also in a team | They can be personal | Small |
| A-14 | Working name "League Team Planner" | Folder name | Small |
| A-15 | Clash does not count either, because it is not a ranked queue | Follows from A-02; the boss was told | Small |
| A-16 | Removing an account keeps its matches on the PC; adding it again brings them back | Riot may no longer have them | Small |
| A-17 | Remakes are not part of the statistics | Confirmed by the boss on 2026-12-27 | — |
| A-18 | Settings are at the right end of the status bar. Pages appear in the menu once they are built; the Solo and Team switch comes with v2 | No dead buttons | Small |
| A-19 | A new account loads all ranked games Riot still has, and nothing else | Decided by the boss on 2026-12-27: as few requests as possible. Other modes would be missing if they should count one day, because Riot deletes old matches | Medium |
| A-20 | Replaced on 2026-12-27 by the filters of slice 2 (STAT-007): the default is the season (A-03) | — | — |
| A-21 | The language can be chosen once the German texts are complete, in slice 7 | A half translated app helps nobody | Small |
| A-22 | The app runs only once at a time | Two copies would use up the request limit | Small |
| A-23 | A rejected new key does not show Riot as failing in the status bar; the message at the field is enough | Riot did answer, and the key in use may still work | Small |
| A-24 | When Riot as a whole does not answer, this does not count as a failed try of a match (ACC-012). The app finds out by asking for a match far away. If there is none to compare with, a failed try counts at most once a day | Otherwise three updates during a fault at Riot would give up good matches for ever | Small |
| A-25 | The app keeps a tenth of Riot's limit free while matches are loading, and two tenths while the gold is loading | So that adding an account, or a look for new matches, does not wait for minutes | Small |
| A-26 | Names are checked once a day; an update with nothing new asks only for one list and the rank per account | As few requests as possible | Small |
| A-27 | When Riot allows no request for more than 5 seconds, adding an account does not wait but says when to try again (ACC-001) | A dialog that does not answer for up to two minutes looks broken | Small |
| A-28 | A season is the main number of the patch: all 16.x patches are one season, 17.1 starts the next | Riot has counted this way for years; no list of dates to maintain | Small |
| A-29 | The filters stay while the app is open and start with "Season", all queues and all roles | A forgotten filter from last week would show wrong numbers | Small |
| A-30 | Periods to choose from: 30 days, 60 days, season, all games | Mockup, plus "All games" so that older ones stay visible | Small |
| A-31 | The gold at 15 minutes is loaded only for the current season, newest first, after all matches | Costs a second request per game. The boss was told on 2026-12-27 and said to build | Small |
| A-32 | _Dropped with the trend (CR-0004)._ A trend starts with 21 games, because every point covers 20 | With less it would be a single point | Small |
| A-33 | Fewer than 10 games is "few" in the breakdown | A champion played once and won would lead every sorting | Small |
| A-34 | From the course of a game the app keeps gold, CS, experience and level of all ten players per minute, not Riot's complete answer | A few kilobytes instead of a very large answer; enough for later statistics on the lane | Small |
| A-35 | _Dropped with the trend (CR-0004)._ With more than 200 possible points, a trend shows 200 of them, evenly spread, always with the oldest and the newest | More cannot be told apart on a screen, and the page stays fast | Small |
| A-36 | "Duo" means the pair that matters for the own role: lane opponent and jungler for top and mid, jungler and mid for the jungle, both enemies of the bottom lane for bot and support. The same two champions are one duo, whichever of them had which role | The boss named mid and jungle; on the bottom lane the pair stands opposite | Small |
| A-37 | At 15 minutes, up to 300 gold in both directions is even | About one kill | Small |
| A-38 | Game length is split at 25, 30 and 35 minutes | Public statistics use the same limits, so the numbers can be compared | Small |
| A-39 | The likely range of a win rate is Wilson's interval at 80% | The usual formula for few games; never below 0 or above 100% | Small |
| A-40 | The picture on the overview is that of the most played champion of the games shown | It changes with the filters and needs no setting | Small |
| A-41 | After "Show all" the same button shows the first 7 matchups again | Otherwise a long list stays long | Small |
| A-42 | A champion opened from the overview opens with all roles, even if a role was chosen on the statistics before | The overview counts all roles; otherwise a champion with 10 games there could open an empty page | Small |
| A-43 | Matchups count in three steps: met 5 times or more, 2 to 4 times, once. An opponent with as many wins as losses stands between the hard and the good ones | The boss asked for 5 or more on top and single games further down; so one lost game never stands above a real problem | Small |
| A-44 | In a folder with other files the app makes its own folder "League Team Planner". It uses an empty folder, its own folder, or one that already holds its data, as it is | Its files never mix with others | Small |
| A-45 | The Riot key stays in the Windows profile when the data moves | Windows encrypts it for this user and this folder; elsewhere it could not be read | Small |
| A-46 | Cloud folders such as OneDrive are allowed, with a warning | They can lock or duplicate the file while the app is open, but the choice is the player's | Small |
| A-47 | Network drives are refused | The makers of the database (SQLite) say that its way of writing does not work on them; matches could be lost that Riot no longer has | Small |
| A-48 | "Show all" opens the list of the most played champions in its place, as with the matchups; the list is short again after leaving the page. The button that leads to the statistics is now called "Open statistics" | Next to "Show all 23", the old name "All champions" would have said the same | Small |
| A-49 | _Settled with CR-0009:_ the general strength is part of the estimate; until it was loaded once, it counts as 0 | These numbers come with the public sources in slice 5 | Small |
| A-50 | The app sorts champions by the games of the last 90 days: the three most played are Main, others with 5 games or more Playing, the rest Parked | A page that starts empty would mean work first | Small |
| A-51 | "Rely on" means 20 games or more and an estimate not below the own average | A few lucky games are no proof | Small |
| A-52 | Progress in the learning plan counts from the day a champion is added | The goal is about practice from now on | Small |
| A-53 | Mastery is asked for once an hour at most, one request per account | It hardly changes, and requests are scarce | Small |
| A-54 | A champion the player parked by hand is never suggested again by the app | They decided against it | Small |
| A-55 | An opened champion has its own filters: from the pool it shows all games, from the other pages what was chosen there. The page behind it stays as it was | The pool counts all games, and "Back" should change nothing | Small |
| A-56 | An opened champion has no entry in the sidebar; the page it was opened from stays marked | The boss found the extra entry confusing (2026-12-28) | Small |
| A-57 | In a window up to 1240 px wide, the champion pool leaves out "vs average" and mastery | Else the table would have to scroll sideways; the estimate and the drawing stay, and the full window shows all | Small |
| A-58 | The choice of the own champion counts for the whole statistics page and only there. The other pages do not take it over | Period, queue and role are useful everywhere; for one champion there is already its own page | Small |
| A-59 | Counters look at the lane opponent only. The other four enemies come with the draft in v2 | Lane is where a pick is countered most, and both sources have these numbers | Small |
| A-60 | The public numbers are those the sources show by themselves, over all servers: Emerald and above at Lolalytics; OP.GG does not say, but the number of games points to about the same players | A single rank would leave few games per pair; both agreed closely in the test | Small |
| A-61 | A champion counts in its main role only, also for the counters; the own games in a matchup are those in this role. | One load per champion instead of up to five | Small |
| A-62 | After a new patch the earlier numbers stay until the new patch has half as many games, at most 14 days | On the first days almost every pair would have too few games | Small |
| A-63 | Own games in a matchup are pulled with the weight of 100 games, although they already count a little in the estimate | The double count is far below one point | Small |
| A-64 | Marks and notes count for all accounts together and never change a number | You are the same player on every account | Small |
| A-65 | In the lists stand champions with 0.5% or more of the games in the role, and those met in own games | Else some 170 names, most of them never seen in this lane | Small |
| A-66 | _No longer used since CR-0010:_ for bans, a meeting counts from the last 90 days in this role | Older games say little about what is played now | Small |
| A-67 | Between two requests the app waits 1.5 seconds; a champion a source does not know is asked for again after 3 days | Polite, and a full load still takes only about a minute | Small |
| A-68 | In the list of "Counter pick" a click chooses the row instead of opening the champion's page | The parts of a row are what you need there | Small |
| A-69 | A question counts as asked when it is sent, also without an answer; only without a connection it does not. A page that is gone counts as a fault of the source if the app had numbers from it before, or if three in a row are gone. A champion missing in OP.GG's general list is judged by all its opponents there together | "Never twice within 24 hours" has to hold when the app is closed in between; and a rare pick would else look better or worse than it is | Small |
| A-70 | The choice whose results count (CNTR-013) switches all own numbers together: average, skill on the champion, and own games in the matchup. "Own results included" is chosen at the start of the app | One choice is easier to grasp than three; "All players" then means exactly what the websites show | Small |
| A-71 | The learning list is filtered by lane role only; a role holds the champions with 0.5% or more of the public games there. A name typed in full is taken in any role | The boss named roles; the list is stored already, so nothing more has to be loaded | Small |
| A-72 | The steps of the own rating mean the same as the comparison in POOL-006 | Only then "above my results" can be right or wrong | Small |
| A-73 | Replaced on 2026-12-28 by the archive (SCOUT-009, A-90) | — | — |
| A-74 | The newest 100 ranked games per player, solo and flex together, over all their accounts | Enough for a clear picture, and seven players load in about 16 minutes | Small |
| A-75 | A match is a best of 3 where a champion picked once is gone for both teams (fearless). Rules of the Alpine League; the boss was told | Marking is by hand, so other rules work too | Small |
| A-76 | "Me" in the own team stands for all own accounts, ticked or not | The team plays against the person, not against one account | Small |
| A-77 | Public counter numbers are also loaded for the champions of the own team that have 10 games or more in the role, at most six for each player | Needed for answers of team mates; keeps the number of requests low | Small |
| A-78 | For a team the newest 100 games are loaded by themselves, also those of the last season; the rest of the season after a click (SCOUT-022) | At the start of a season nobody has games. The boss, 2026-12-28: "we have starting data but can still load everything" | Small |
| A-79 | Games with a tournament code fill the matches (MATCH-009) and count in the numbers of the players, in the facts and in the advice like every other counted game | Approved by the boss with CR-0032: they are the ones that matter most for the match | Small |
| A-80 | One own team | The boss plays in one | Small |
| A-81 | A team can have up to 10 players with up to 5 accounts each | More would load for hours | Small |
| A-82 | The league is one of Alpine League, Prime League or other | The boss named the two | Small |
| A-83 | The leagues' pages are not read by the app; Riot IDs are pasted | Prime League blocks programs, and one way for both is simpler | Small |
| A-84 | What is marked as gone is forgotten when the app closes | It belongs to one evening. In a match entered on "Matches" the app works it out from the earlier games (DRAFT-011) | Small |
| A-85 | Before a new version of the app changes the data file, it keeps one copy named `planner-before-update.sqlite` beside it. It is deleted when the data moves to another folder | The file holds matches that Riot may no longer offer, and is small | Small |
| A-86 | An own account that was removed from the sidebar and is then entered in a team stays an own one: its new games raise the number of stored matches and can make a new season begin on the own pages | Two rows for one person would load the same matches twice | Small |
| A-87 | Two enemies who play the same champion are one ban, and their values are added | One ban takes it from both, and only one of them can play it in a game | Small |
| A-88 | A pasted Riot ID has a name of 3 to 16 characters and a tag of 3 to 5. What stands behind the tag after a space, such as "joined the lobby", is ignored | These are Riot's rules for names, and lines from the lobby can be pasted as they are | Small |
| A-89 | On a day without new games, only the list of matches is asked for each account of a team, not rank and mastery | One request instead of three; the rank hardly changes without a game | Small |
| A-90 | An archived team is loaded only by a click. A match can have any date, also one long ago | Old matches can be typed in afterwards, and a team in the archive comes back with its next match | Small |
| A-91 | The archive is closed when the app starts, and shows the latest match first | It is looked at rarely | Small |
| A-92 | On the team pages all loaded games of the current season count. As long as a player has fewer than 100 in it, those of the last season count too | The new season starts days before the match in January; without this everybody would have almost no games | Small |
| A-93 | A season is the year 2010 plus its number, and its matches are asked for from 1 January on | 15 was 2025 and 16 is 2026; it only decides what is loaded, the patch decides what counts (A-28) | Small |
| A-94 | "Help from the other roles" counts own games with the champion on the other side, from 5 games on | OP.GG and Lolalytics are asked for lane opponents only; more would mean many more requests | Small |
| A-95 | The limits of the facts are those in the table of DRAFT-008, and a duo counts from 10 games in 30 days | Fewer games show patterns that are only chance | Small |
| A-96 | _Replaced by A-153: the page is called "Face-off", and drafts belong to "Matches"._ | As in the mockup | Small |
| A-97 | Fearless means: what either team picked in an earlier game is gone for both; bans count for one game only | As the leagues play it; it can be switched off per match | Small |
| A-98 | The draft runs in the order of a tournament: three bans, three picks, two bans, two picks each; we always stand on the left, and the app only knows who picks first, not blue or red | The champion select shows the own team on the left too; any place can be filled out of order | Small |
| A-99 | A one-trick is somebody with half of the games in the role or more on one champion, with 20 games on it or 200,000 mastery points | A second account has few games, but the mastery gives it away | Small |
| A-100 | High mastery begins at 200,000 points, many games at 40 in the season | So that a few stand out and not half of the page | Small |
| A-101 | A team without a match is loaded and renewed every day like one with a match ahead; after its last match only on a click | Whoever enters a team wants to see it, and one look a day costs one request per account | Small |
| A-102 | "Highest rank" is the best solo queue rank the chosen accounts have now; Riot does not tell the peak of a season | The app knows only what Riot tells today | Small |
| A-103 | Marks and notes that were made for a matchup stay, and are shown in the counter pick; the group "In game" of the sidebar is empty until the live game is built, so it goes | Nothing the player typed in is lost | Small |
| A-104 | An enemy team that had a match day becomes a match with this day, when the new version starts for the first time; the league "other" becomes Alpine League | Nothing typed in is lost | Small |
| A-105 | What a ban would take is listed from 1 point on for them, and from 0.5 points on for us; it is only suggested from 2 points on (ADR-0009) | A list of all champions with hardly any effect helps nobody | Small |
| A-106 | If only the page of the other champion has the numbers of a matchup, they count with the opposite sign; as long as the games of a player are missing, the share of their mastery points is the chance | Better than nothing, and both say the same thing from the other side | Small |
| A-107 | A page of Lolalytics that was read before the other four roles were stored is asked for again after a day instead of three | Otherwise the advice knows only the lane for days | Small |
| A-108 | In the first game of a match we pick first, until it is changed on the page; the match of a deleted team can be read, drafted and deleted, but its date, its league, fearless and "with draft" cannot be changed | One default is needed; the other is hardly ever missed | Small |
| A-109 | When an enemy team is deleted and entered again, its games count twice in the kinds of damage of the champions (DRAFT-016) | It is a share over all games of a champion, so a few counted twice change it hardly | Small |
| A-110 | Players opened in tabs are gone after the app was closed | A tab is for one evening of preparation | Small |
| A-111 | The date and the league of a match can be changed in its head | Match days are postponed, and the draft must not be lost by that | Small |
| A-112 | A tournament game belongs to a match when it began between six in the morning of the match day and six the next morning, with at least three of our players on one side and two of theirs on the other; of a team with fewer players entered, all of them | Substitutes and unknown second accounts are normal, but a wrong result would be worse than none | Small: the result can be entered by hand |
| A-113 | A draft that was entered belongs to a game at Riot when at least half of its picks were played there; with fewer than three picks entered, the order of the games decides. When an earlier game is still empty, it takes three quarters of the picks. Riot does not tell the order of the picks, so a filled game shows the bans first and then the picks by role | The tool is also used to try things out | Small |
| A-114 | Lists are asked for of all our players but two, because every game that counts has three of them, and of the next player when one cannot be had; the games are looked for every ten minutes on the match day | A development key allows 100 requests in two minutes, and the teams need them too | Small |
| A-115 | In a draft only the first open place of a team can be clicked; a place that was cleared stays open for the next entry, and the later picks keep their number, until another place is clicked or the match is left. Then the later picks move up | A pick is taken back to correct it at once; the picks are kept one after the other, without gaps, as in a real draft | Small |
| A-116 | A game that was filled from Riot shows its picks by role and without a number | Riot does not tell the order, and an invented one would mislead (see A-113) | Small |
| A-117 | Of the matches older than the newest five, a click first unfolds one, and the next click opens it | The list stays short | Small |
| A-118 | The log file has only fixed words, codes of failures and places in the code of the app; the same failure is noted once an hour; its size is in A-164 | It can be sent to somebody without giving away a key, a name or an address | Small |
| A-119 | "Clear" of the counter pick also sets "Own results included" again, but not the role; without an enemy the page begins anew | The role is nearly always the same | Small |
| A-120 | The captain is chosen in the form of the own team and can be nobody; enemy teams have none | The word is only for finding each other, no advice depends on it | Small |
| A-121 | What a champion can do is read from Community Dragon, a public copy of the files of Riot's client, once for each patch and one champion per second. After a refusal it is left alone for a day | Riot's own list has no abilities that a program can read well. Nothing about players is sent | Small |
| A-122 | A table with more than 15 rows scrolls in a box, whose bar is seen only under the pointer or the keyboard; "W–L" sorts by wins minus losses, "K/D/A" by kills, "My games in it" by the number of games; a table that begins as a ranking has its first order again with the third click | Two bars beside each other confuse; one number is needed to sort by | Small |
| A-123 | A champion without ranked games is listed from 50,000 mastery points on, and only shown: no value, no ban, no advice comes from it | It can surprise us, but mastery says neither the role nor how well it is played today | Small |
| A-124 | The reality check counts only the loaded ranked games of all own accounts, also those that are not ticked, and estimates nothing. It stands in the area Solo as the last entry | It is about me and not about one account; the page says that the real numbers are higher | Small |
| A-125 | A plan needs three known players of a team, with 10 ranked games or more in their role. When no plan has all its signs, the one with the fewest missing signs is named as "closest", if somebody of the team can do it and at least one of its needed signs holds. What a team brings or lacks is judged from three known players on as well | A plan from fewer players would be guessed | Medium |
| A-126 | What a champion brings comes from its abilities and from seven lists that were corrected by hand for 34 champions. The boss, a player, checks the lists | The files name a stun, but not whether anybody starts a fight with it | Medium |
| A-127 | A player brings something when a quarter of the ranked games in the role are on such champions; as long as the games are missing, the mastery stands in for them | One game with a champion says nothing about the team | Small |
| A-128 | "Safe first" needs a number against every champion the opponent takes with 10% or more; without one the page says neither "safe first" nor "pick late" | No advice instead of a bad one | Small |
| A-129 | Two enemy teams beside each other get facts about each of them and the champions both play, but no answers | Answers are ours; nobody of us plays in that match | Small |
| A-130 | "What we bring" for the own team alone names what three players or more bring | With two it would be nearly everything | Small |
| A-131 | One of us who is opened on SCR-teams stands against the next enemy team; without any, the page shows only the own numbers | That is the match one prepares for | Small |
| A-132 | The year of a match day is named only when it is more than half a year away | "Tue 5 Jan" is clear at the end of December, and the head of a match stays one line | Small |
| A-133 | An own account that was removed from the sidebar does not count in the reality check; when it comes back, its games count again | It is the same rule as on every other page | Small |
| A-134 | When Riot did not send a number for every game, the page says from how many games it is | Else the sum would look too low for no reason | Small |
| A-135 | The comparisons of the reality check rest on fixed values: 300 gold for a kill, 75 for a control ward, 350 for a Long Sword, 11 turrets and 5 players of a team, 6 minions in a wave, 90 seconds for a ward, 2,000 points for a health bar, 2 hours for a film, 6 days to the moon and back, 600 hours for a language | A joke needs a simple number that is about right | Small |
| A-136 | The reality check is a list with a sentence beside each number instead of a sortable table | It is read from top to bottom, for fun | Small |
| A-137 | "Pairs that work" looks only at the five who play, not at substitutes | A pair with somebody who does not play helps nobody on that day | Small |
| A-138 | The list of what each champion can do comes with the app; the source is asked only for a patch that is newer than this list | A new installation knows the plans at once instead of after three minutes | Small |
| A-139 | The chance that a blind pick is countered: seven champions the opponent can choose from, "countered" from 2 points behind, below 35% it can be picked blind, from 65% on it should wait, and nothing is said below 10,000 public games | The method needs fixed limits; they can be moved when real drafts show something else | Medium |
| A-140 | A blind pick looks only at the opponent in the same role | The numbers against the other roles are loaded for a part of the champions only | Medium |
| A-141 | "Smurf account" below level 100 from Platinum on; "smurf account?" up to level 50 at Gold IV, 100 at Platinum IV, 150 at Emerald IV, 200 at Diamond IV and 250 from Master on, rising by 12.5 for each division; nothing below Gold | The boss named two points (100 with Platinum, 200 with Diamond), the rest is a line through them | Small |
| A-142 | The level of an account is the one in its newest stored game | Riot says it in every game, so no further request is needed | Small |
| A-143 | A champion with mastery that was never played in the stored games is not listed in "Most played" | The table is about played games; the champion pool shows the others | Small |
| A-144 | The win rates of a blind pick are worked out from the public matchups: picked blind, the opponent answers with the best of seven champions; as an answer, it is the matchup that suits it best among seven. They are not counted from real blind picks | A stored game does not say who picked first in a lane | Medium |
| A-145 | 2.5 points are needed to name a pick; a ban still stands out from 2 points on | The test was about picks. A ban is a share of the games times the gap, so its numbers are smaller by themselves | Small |
| A-146 | The range of a ban value stays at 8 points times the share, although the values are smaller now | A range that is too wide only makes the words more careful: "probably" instead of "worth a ban" | Small |
| A-147 | The win rate that marks a smurf account counts all stored solo games of the account, at least 20, and never flex | The rank it is compared with is the solo rank; in flex a strong group of five wins far more often, also on a main account | Small |
| A-148 | The colour of a win rate is at its strongest from 35% down and from 65% up, and a win rate from 10 games has half of it | Nearly all win rates lie between 40% and 60%; on a scale up to 100% they would all look the same. Few games must not shout louder than many | Small |
| A-149 | "Only my results" keeps the pulling towards the own average, instead of showing the plain record as the win rate to expect | One won game is not 100%. The plain record stands beside it | Small |
| A-150 | The number of matches of a matchup is the one of the source that has more | Both sources count mostly the same games (CNTR-003) | Small |
| A-151 | "General counters" lists the champions with at least 0.5% of the games in the role, and those the player plays there | Everything below is a rare pick with numbers that say little. It is the same limit as for lane opponents (A-65) | Small |
| A-152 | The three at the top of "General counters" need 1,000 public games against the enemy | With 1,000 games a matchup counts half (CNTR-003); with fewer, a rare champion would stand on top by luck | Small |
| A-153 | The page for comparing is called "Face-off", in German "Duell" | The name was left open; it is short, says what happens there and can be changed with one text | Small |
| A-154 | A profile begins with this season, all queues and all accounts of the player, each time it is opened | The ticks and filters of the own accounts belong to the area Solo | Small |
| A-155 | Only Overview and the champion page exist for other players | Pool, counter pick and reality check use own marks, notes and hours, which others do not have here | Small |
| A-156 | The result of the reality check that was kept before it was split by account is dropped, and the page offers the button again | It cannot be split afterwards, and working it out takes a moment | Small |
| A-157 | A fourth and a fifth champion stand on the card of a player from 30 games on each in their role | "A ton of games" has no number; below 30 a champion is hardly one of the main ones | Small |
| A-158 | "Best champions" pulls every win rate to the own average, half at 50 games, and lists champions from 10 games on that stay above it | Of the orders tried with the stored matches it found the champions that went on winning, the plain win rate did not (CR-0034) | Small |
| A-159 | Pairs are worked out with 2,000 games as half weight, and one part of the advice from them is at most 1 point | Real pairs lie about 1 point apart; both numbers are easy to change | Small |
| A-160 | Two label rules come with the app: somebody who starts fights against long range, somebody who protects against somebody who starts fights | The only two on which the guides agree; the others can be added as own rules | Small |
| A-161 | Champion labels are changed in one click each and kept at once, without a save button | It is quick, and every change can be taken back | Small |
| A-162 | Nine more labels start from the words of Riot's client. It names only two for each champion, so these labels are incomplete until somebody adds to them | More labels at once, and nothing invented | Small |
| A-163 | An own label has a name and a meaning. It works for searching at once, and in rules as soon as the synergies are built | The boss wants many labels; what one does in the maths is said by a rule | Small |
| A-164 | The log keeps two files of 2 MB, five crash files and names nobody. Copied for an AI are the last 300 lines. A fault that comes again and again gets one crash file an hour. When the app was cut off (power, Task Manager), the log only says that it did not end | Enough for several hours, small enough to paste, nothing private leaves the PC | Small |
| A-165 | A player gets a tab, a champion does not: it opens inside the tab of its player, with "Back" | Otherwise four champions would push out the players, and that is the mess the limit is for | Small |
| A-166 | A champion added by hand keeps the role chosen for it until there are 5 games with it | Two games in another role say nothing yet; from 5 games on the app sorts by results everywhere | Small |
| A-167 | The dialog offers the six champions with the most mastery that are not in the pool | Most of what somebody adds without games of this season is what they know from before | Small |
| A-168 | A tournament game is one with a tournament code. Clash never counts, also with a code | Riot has no queue of its own for them; Clash stays out as before | Small |
| A-169 | Team pages show the solo rank | They have no queue filter that could choose another | Small |
| A-170 | The list of tournament games is asked once a day per account, and by the Update button; for a player of a team also after "Renew", one page of 100. Ranked 5s are in the list of ranked games, checked on 2026-12-31 with 35 stored matches | Tournament games are rare; one more list per account and day costs little | Small |
| A-171 | On "Blind pick", "You on it" is what the champion pool says (its small deduction for a champion hardly played included), without the general strength of the champion, as in the draft. The mockup left the deduction out | CNTR-017 asks for own results as everywhere; the strength is already in "Picked blind" | Small |
| A-172 | "Blind pick" loads nothing new: the app has public numbers for the pool and the own team (ADR-0003), so in "In general" other champions say "not loaded". Only a pool champion without numbers is asked for first | Loading every champion of a lane would be many times the requests the boss approved for a scraped site | Medium |
| A-173 | "The one that loses least" is the highest total, whatever its verdict. An unknown matchup counts 0 and does not stop a recommendation. In the table a blind pick that is 2 points behind keeps its place by total, above or below the recommended one | The wording of CNTR-017.S3 to S5; the mockup sorted differently | Small |
| A-178 | The live match is an entry at the top of the sidebar and not a tab (MATCH-013). "Back to the live match" stands on Face-off only while the live match is against a team shown there | In reach from every page of the area, and takes none of the five tabs; on Face-off of other teams the entry itself is the way back | Small |
| A-179 | Which game of the live match was open last is kept while the app runs, not in the data file. After a restart, or after a game was removed in the list of matches, the entry opens the first game without a result | Only which match is live has to survive; this is where a match opens anyway | Small |
