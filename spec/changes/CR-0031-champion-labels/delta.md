# Delta of CR-0031

## ADDED

### SCOUT-038 Find a label or a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** THE SYSTEM SHALL find labels and champions on SCR-labels with one search, and show for a label its champions and for a champion its labels.
- **Rationale:** The boss, 2026-12-31: "There could be way more labels, so I don't like the table approach. Label search, then selecting, and then champions show in the label. Then the other way around, searching a champion and adding multiple labels to that."
- **Scenarios:**
  - **S1** Given the first start without internet, then every champion that came with the app has its labels from the source.
  - **S2** Given no text in the search, then all labels are listed with the number of their champions. With a text, the labels and the champions with that text in their name are listed, each kind under its own heading.
  - **S3** Given a label is opened, then its meaning, the number of its champions and the champions with their pictures are shown.
  - **S4** Given a champion is opened, then only the labels it has are shown, not all there are.
  - **S5** Given a champion about which the source says nothing, then its page says so, and labels can be added.
  - **S6** Given a text that no label is called exactly, then the page offers to create a label with this name (SCOUT-041). When no champion has it in its name either, it says that nothing was found.
  - **S7** Given a champion on the page of a label, or a label on the page of a champion, when it is clicked, then it opens in turn.
- **Depends on:** SCOUT-028

### SCOUT-039 Change the labels of a champion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** WHEN the player gives a champion a label or takes one away, THE SYSTEM SHALL store it and use it everywhere in place of what the source says.
- **Rationale:** The boss, 2026-12-31: "for labelling it in the app! Everyone can edit the list".
- **Scenarios:**
  - **S1** Given a label that was given by hand, then it is marked as changed, and one that was taken away stands apart, where it can be put back.
  - **S2** Given a new patch with other values from the source, then the changes by hand stay, and everything else follows the source.
  - **S3** Given changes by hand, when one is taken back, or all of them, then the value of the source is there again. For all it asks first.
  - **S4** Given a label that changes what a team brings, when the comparison is opened, then its plan and its table follow the change.
  - **S5** Given the app is closed and opened again, then the changes are still there.
  - **S6** Given labels of which a champion has exactly one, such as "Heavy CC", "Some CC" and "Low CC", when another one of them is given, then it takes the place of the one before. The one of the source can only be replaced, not taken away; one given by hand can, and then the one of the source is back.
- **Depends on:** SCOUT-026, SCOUT-028

### SCOUT-040 Add labels by search and suggestion
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** THE SYSTEM SHALL offer for adding a search and at most eight suggestions that take one click.
- **Rationale:** The boss, 2026-12-31: "A mix of search and already recommended, clickable ones. So not all have to be written out."
- **Scenarios:**
  - **S1** Given an open champion, then the suggestions are labels it does not have: first the two that were given last to other champions, then those that the champions most like it have most often. Most alike is who shares the most labels.
  - **S2** Given an open label, then the suggestions are champions without it that share the most labels with those that have it.
  - **S3** Given a text in the search for adding, then the labels or champions with it that can still be added are listed in place of the suggestions, and Enter adds the first one.
  - **S4** Given something was added, then the search is empty and ready for the next one, so that several can be added one after the other with the keyboard alone.
  - **S5** Given a label taken away by hand, then it is not suggested for this champion again.
- **Depends on:** SCOUT-038, SCOUT-039

### SCOUT-041 Own labels
- **Status:** approved · **Priority:** MVP · **Since:** CR-0031
- **Requirement:** THE SYSTEM SHALL let the player create, rename and delete labels of their own, with a name and a meaning.
- **Rationale:** The boss, 2026-12-31: "Maybe we can inherit some of the default labels and build new ones", and "there could be way more labels".
- **Scenarios:**
  - **S1** Given a new label "Gank setup", when it is created, then it is open, has no champion yet, and is found and given like every other.
  - **S2** Given a name that a label has already, in either language and no matter how it is capitalised, then no second one is created and the first one opens.
  - **S3** Given an own label is renamed or its meaning is changed, then its champions stay.
  - **S4** Given an own label with champions, when it is deleted, then the app asks first and says how many champions lose it.
  - **S5** Given a label that came with the app, then it can neither be renamed nor deleted.
  - **S6** Given an empty name or one with more than 30 characters, or a meaning with more than 200, then it cannot be kept, and the page says why.
- **Depends on:** SCOUT-038

## MODIFIED

None.

## REMOVED

None.
