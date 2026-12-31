# Delta of CR-0031

## ADDED

### SCOUT-038 See the champion labels
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** THE SYSTEM SHALL list on SCR-labels every champion with its labels: crowd control (strong, some, little), kind of damage (physical, magic, mixed), starts fights, front line, catches someone, long range, split push, protects a carry and strong late.
- **Rationale:** The boss, 2026-12-31: "ideally in its proper page".
- **Scenarios:**
  - **S1** Given the first start without internet, then every champion that came with the app has its labels.
  - **S2** Given a part of a name, then only the champions with it are listed.
  - **S3** Given a label is chosen as a filter, then only the champions that have it are listed, with their number.
  - **S4** Given a champion about which the source says nothing, then its labels say "not known" and can be set.
- **Depends on:** SCOUT-028

### SCOUT-039 Change a champion label
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** WHEN the player changes a label, THE SYSTEM SHALL store it and use it everywhere in place of what the source says.
- **Rationale:** The boss, 2026-12-31: "for labelling it in the app! Everyone can edit the list".
- **Scenarios:**
  - **S1** Given a changed label, then the row marks it as changed and says on hover what the source says.
  - **S2** Given a new patch with other values from the source, then the changed label stays, and all others follow the source.
  - **S3** Given a changed label, when it is taken back, for this label or for all, then the value of the source is there again. For all it asks first.
  - **S4** Given a label that changes what a team brings, when the Overview is opened, then its plan and its table follow the change.
  - **S5** Given the app is closed and opened again, then the changes are still there.
- **Depends on:** SCOUT-026, SCOUT-028

## MODIFIED

None.

## REMOVED

None.
