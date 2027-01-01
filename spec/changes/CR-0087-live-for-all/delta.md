# Delta of CR-0087

## IN SCOPE

TEAM-008.

## MODIFIED

### TEAM-011 When the apps exchange
- **Status:** approved · **Priority:** MVP · **Since:** CR-0084
- **Requirement:** WHILE the app is in front and somebody uses it, THE SYSTEM SHALL look every 15 seconds for what the others entered by hand, and exchange everything else with the shared database at the start, after it has loaded something, with "Update", and ten minutes after the last time.
- **Rationale:** The boss, 2027-01-01: "in general, the app has to be reactive". The database sleeps when nobody asks, and the free plan has 400 hours a month at the smallest size.
- **Scenarios:**
  - **S1** Given the app is in the background or minimised, or mouse and keyboard were not used for 15 minutes, then it does not ask by itself, only around a load from Riot and for a live match (S3); back in front it asks at once for what was entered, and for the rest when ten minutes have passed.
  - **S2** Given an exchange of matches and ranks is running, then the quiet sign of SET-028 says so; the short look for what was entered shows no sign.
  - **S3** Given a match or a draft preparation is open in front, then the app looks every 2 seconds. For a match that is live this holds without mouse and keyboard as well, and while another program is in front and the window of the app stands beside it, not minimised, for at most 3 hours after the last use.
  - **S4** Given a fault, then the next try waits longer each time, up to ten minutes, and "Update" asks at once.
  - **S5** Given something was entered by hand, then it is sent a second after the last change while the match or the preparation is open, else 5 seconds after it, and at the latest 10 seconds after the first change.
  - **S6** Given any page is open when something of it arrives, then it shows the new state without a click, and what is being typed stays.

## ADDED

None.

## REMOVED

None.
