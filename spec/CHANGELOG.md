# Spec changelog

Newest entry first. One entry per closed change request, plus spec format upgrades.

## 2026-12-29 — v10.1 — CR-0017 Results of league games from Riot

- **Intent:** The games of a match in the league fill in their results and picks by themselves.
- **Type:** baseline
- **Now implemented:** MATCH-009 to MATCH-012
- **Assumptions:** A-112 to A-114 new, A-79 changed
- **Archive:** `changes/archive/2026-12-29-CR-0017-results-from-riot/`

## 2026-12-29 — v10.0 — CR-0016 Choose a champion first, no page "Matchups"

- **Intent:** The player always knows which page and which champion they are looking at, and chooses before numbers appear.
- **Type:** change
- **Added:** STAT-024, SET-012 · **Modified:** STAT-015, CNTR-005, CNTR-006, CNTR-008, CNTR-009, CNTR-013 · **Deprecated:** CNTR-007
- **Now implemented:** STAT-015, STAT-024, SET-012, CNTR-005, CNTR-006, CNTR-008, CNTR-009, CNTR-013
- **Assumptions:** A-102 and A-103 new, A-55 and A-56 changed, A-61 shortened
- **Archive:** `changes/archive/2026-12-29-CR-0016-choose-champion-first/`
- The boss tried it; the notes go into later change requests.

## 2026-12-29 — v9.0 — CR-0015 Matches with a draft tool, Overview with ten players

- **Intent:** The player keeps the matches of the team, drafts along with live advice, and sees all ten players at a glance before.
- **Type:** baseline, with changes
- **Added:** SCOUT-023 · **Modified:** SCOUT-001, SCOUT-004, SCOUT-006, SCOUT-008, SCOUT-009, SCOUT-012, SCOUT-018, SCOUT-020, DRAFT-001, DRAFT-004, DRAFT-006, DRAFT-008 · **Deprecated:** SCOUT-019
- **Now implemented:** MATCH-001 to MATCH-008, DRAFT-009 to DRAFT-017, SCOUT-023, and all modified ones
- **Decisions:** ADR-0009
- **Assumptions:** A-97 to A-101 and A-104 to A-111 new, A-90 changed
- **Archive:** `changes/archive/2026-12-29-CR-0015-matches-and-draft/`
- The boss tried it; the notes go into later change requests.

## 2026-12-28 — v8.0 — CR-0014 Overview with facts, Draft with questions

- **Intent:** The player reads what stands out about the next match and gets answers to the questions of a draft.
- **Type:** baseline, with changes
- **Modified:** SCOUT-012, SCOUT-016, SCOUT-019
- **Now implemented:** DRAFT-001 to DRAFT-008, SCOUT-012, SCOUT-016, SCOUT-019
- **Assumptions:** A-94 to A-96 new
- **Archive:** `changes/archive/2026-12-28-CR-0014-draft-questions/`

## 2026-12-28 — v7.1 — CR-0013 The whole season of a team on request

- **Intent:** One click loads every ranked game of the season for a team, after its newest 100 games have come by themselves.
- **Type:** change
- **Added:** SCOUT-022
- **Now implemented:** SCOUT-022
- **Assumptions:** A-78 changed, A-92 and A-93 new
- **Archive:** `changes/archive/2026-12-28-CR-0013-team-season/`

## 2026-12-28 — v7.0 — CR-0012 Archive of past enemy teams

- **Intent:** An enemy team stays with everything loaded for it, and moves to an archive two weeks after its match, so that the list stays short.
- **Type:** change
- **Modified:** SCOUT-004, SCOUT-009, SCOUT-012, ACC-013
- **Now implemented:** SCOUT-004, SCOUT-009, SCOUT-012, ACC-013
- **Assumptions:** A-73 replaced, A-90 and A-91 new
- **Archive:** `changes/archive/2026-12-28-CR-0012-team-archive/`

## 2026-12-28 — v6.0 — CR-0011 Enemy team and comparison

- **Intent:** The player enters the next opponent and sees both teams side by side: what they play, what is worth a ban, and what we answer.
- **Type:** baseline, with two changes
- **Modified:** ACC-013, CNTR-001
- **Now implemented:** SCOUT-001 to SCOUT-021, ACC-013, CNTR-001
- **Assumptions:** A-73 to A-89 new
- **Archive:** `changes/archive/2026-12-28-CR-0011-enemy-team/`

## 2026-12-28 — v5.0 — CR-0010 Clearer counters and learning list

- **Intent:** The player sees at once what stands behind a number, and finds a champion without scrolling through a list.
- **Type:** change
- **Added:** CNTR-013 · **Modified:** CNTR-007, CNTR-008, POOL-005, POOL-007 · **Deprecated:** CNTR-011
- **Now implemented:** CNTR-007, CNTR-008, CNTR-013, POOL-005, POOL-007
- **Assumptions:** A-70 to A-72 new, A-68 shortened, A-66 no longer used
- **Archive:** `changes/archive/2026-12-28-CR-0010-notes-on-counters/`

## 2026-12-28 — v4.0 — CR-0009 Counters

- **Intent:** The player sees what to play into a pick, which opponents are hard, and what to ban.
- **Type:** baseline, with one change
- **Modified:** POOL-002
- **Now implemented:** CNTR-001 to CNTR-012, POOL-002
- **Assumptions:** A-59 to A-69 new
- **Archive:** `changes/archive/2026-12-28-CR-0009-counters/`
- The boss tried it; the notes went into CR-0010.

## 2026-12-28 — v3.2 — CR-0008 Statistics for one own champion

- **Intent:** The player sees all statistics, above all those per opponent, for one of their champions.
- **Type:** change
- **Added:** STAT-023
- **Assumptions:** A-58 new
- **Archive:** `changes/archive/2026-12-28-CR-0008-statistics-by-champion/`

## 2026-12-28 — v3.1 — CR-0007 Champion pool

- **Intent:** The player sees which champions they can really play and plans what to learn.
- **Type:** baseline
- **Now implemented:** POOL-001 to POOL-010
- **Assumptions:** A-49 to A-57 new
- **Archive:** `changes/archive/2026-12-28-CR-0007-champion-pool/`
- Not tried yet: mastery with real data, because the Riot key had expired.

## 2026-12-28 — v3.0 — CR-0006 See all champions under "Most played"

- **Intent:** The player opens the list "Most played" on the overview up to all their champions.
- **Type:** change
- **Modified:** STAT-011
- **Assumptions:** A-48 new
- **Archive:** `changes/archive/2026-12-28-CR-0006-all-most-played/`

## 2026-12-28 — v2.1 — CR-0005 Choose where the data is stored

- **Intent:** The player decides in which folder the app keeps its data, and takes the data along.
- **Type:** baseline
- **Now implemented:** SET-009 to SET-011
- **Assumptions:** A-44 to A-47 new
- **Archive:** `changes/archive/2026-12-28-CR-0005-storage-folder/`
- The boss moved the real data with it. Not tried: a network or USB drive.

## 2026-12-28 — v2.0 — CR-0004 Champion pages and a look that leads the eye

- **Intent:** The player opens a champion and sees at a glance how they do on it and against whom.
- **Type:** change
- **Added:** STAT-015 to STAT-022
- **Modified:** STAT-007, NFR-PERF-001
- **Deprecated:** STAT-010
- **Assumptions:** A-36 to A-43 new, A-32 and A-35 dropped
- **Archive:** `changes/archive/2026-12-28-CR-0004-champion-pages/`

## 2026-12-27 — v1.0 — CR-0003 Trends, breakdown and filters

- **Intent:** The player sees how their numbers develop and where they come from, for the period, queue and role they choose.
- **Type:** change
- **Added:** ACC-014, STAT-007 to STAT-014
- **Modified:** STAT-001, STAT-003, STAT-005, NFR-PERF-001
- **Assumptions:** A-28 to A-35 new, A-25 extended, A-20 replaced
- **Archive:** `changes/archive/2026-12-27-CR-0003-trends-and-filters/`
- The boss confirmed it with real games.

## 2026-12-27 — v0.2 — CR-0002 My accounts, one picture

- **Intent:** The player adds their accounts and sees one set of numbers from the ranked games of all of them.
- **Type:** baseline
- **Now implemented:** SET-003, SET-004, ACC-001 to ACC-013, STAT-001 to STAT-006, NFR-PERF-001, NFR-OFFL-001
- **Assumptions:** A-24 made precise, A-27 new
- **Archive:** `changes/archive/2026-12-27-CR-0002-my-accounts/`
- The boss confirmed that the accounts load correctly with a real Riot key.

## 2026-12-27 — Requirements refined before step 1

- Boss: "as few requests as possible". Only ranked games are loaded (ACC-009.S4, A-19), names are checked once a day (ACC-007.S3, A-26), new scenarios ACC-011.S3 and S4.

## 2026-12-27 — v0.1 — CR-0001 First start

- **Intent:** The app starts, takes a working Riot key and shows the state of its sources.
- **Type:** baseline
- **Now implemented:** SET-001, SET-002, SET-005 to SET-008, NFR-PRIV-001, NFR-SEC-001, NFR-ACC-001, NFR-INTL-001
- **Decisions:** ADR-0001 to ADR-0003
- **Archive:** `changes/archive/2026-12-27-CR-0001-first-start/`
- The boss confirmed that a real Riot key is accepted. That also confirms the status service as the request for testing a key.

## 2026-12-27 — Plan accepted, first requirements drafted

- Boss accepted the plan: ADR-0002, ADR-0004, ADR-0005 and the design direction.
- Drafted and approved SET-001 to SET-008, ACC-001 to ACC-013, STAT-001 to STAT-006 and six non-functional requirements for slices 0 and 1, plus `design/screens.md` and assumptions A-15 to A-22.
- Boss: only ranked games count, remakes never do (STAT-002, A-02, A-15, A-17).

## 2026-12-27 — Compact, technical design after the second review

- Boss: smaller, more technical, less playful, more data, well organised, "for engineers".
- Tables with sortable columns, monospaced numbers, a status bar for the sources. Learning plan is now part of Champion pool. Mockup, `design/direction.md`, `design/tokens.md` and two lines of STAT in `product/features.md` changed.
- `tech/architecture.md` describes how data is shared in v2, after a question from the boss.

## 2026-12-27 — Design reworked after the first review

- Boss: too many tabs, colours too close to each other, no clear organisation, solo and team should be separate.
- Navigation moved into a left sidebar; Solo and Team are separate areas; one question per page; new colours. Mockup, `design/direction.md`, `design/tokens.md`, `product/vision.md` and the filter rule in `product/features.md` changed.

## 2026-12-27 — Spec created

- Initialised with the claude-skills kit, spec format 1.0.
- Product foundation, design direction with a clickable mockup, architecture and ADR-0001 to ADR-0005 written from the boss's first brief.
