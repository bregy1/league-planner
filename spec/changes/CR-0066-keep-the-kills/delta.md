# Delta of CR-0066

## ADDED

### ACC-018 Kills are kept
- **Status:** approved · **Priority:** MVP · **Since:** CR-0066
- **Requirement:** WHEN the course of a match is loaded, THE SYSTEM SHALL keep each kill with its time, its place, who killed, who helped and who died.
- **Rationale:** Basis for "gets ganked" and "gets solo killed", and for the details of a match.
- **Scenarios:**
  - **S1** Given a match with 32 kills, when its course is loaded, then all 32 are stored with it, in the order they happened.
  - **S2** Given a kill by a tower or by minions, then it is stored without a killer.
  - **S3** Given a course stored before, then everything that uses it works as before, and it says that its kills are not known.
- **Depends on:** ACC-014

## MODIFIED

None.

## REMOVED

None.
