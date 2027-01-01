# CR-0069 Everything in one file

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The player saves all data of the app as one file, and brings such a file back.

## Why

Planned from the start: "export and import of all own data as one file", MVP in the feature map. The boss, 2026-12-31: "for the user it has to be clear that his profile is NOT online stored … which folder they need to backup". The folder can be copied by hand only while the app is closed; a file made by the app is always complete.

## Regression guards

- SET-008: damaged data SHALL CONTINUE TO be never overwritten.
- SET-009 to SET-011: choosing, moving and missing folders SHALL CONTINUE TO work as before.
- SET-022: where the data is SHALL CONTINUE TO be told on SCR-setup, on the empty profile and in the settings.
- ACC-013: no stored match SHALL be lost, also when a file is brought back.
- NFR-SEC-001: the Riot key and the key of the own AI SHALL CONTINUE TO be in no file but their own.

## Impact

`src/main/storage.ts` or a new file beside it, `src/main/main.ts`, `preload.ts`, `src/data/store.ts` (the check of a file and the copy are there already), `src/ui/StorageFolder.tsx`, `src/ui/pages/Settings.tsx`, both languages. No migration.

## Risks

- Bringing a file back takes the place of everything that is there. So the data of before stays beside it, and the dialog shows both before anything happens.
- The file holds other people's Riot IDs and the match plans of the team. The app says so once, where the file is made.

## Other spec updates

- `product/setup-and-settings.md`: "export and import" leaves "Out of scope".
- `design/screens.md`: SCR-settings, and the dialog SCR-restore.
- `product/assumptions.md`: A-326, A-327.

## History

- 2027-01-01 opened and approved: part of the plan the boss accepted on 2026-12-27, and "just keep going and do all planned things you can do without questions" (boss, 2027-01-01)
- 2027-01-01 SET-027.S6 says what happens when the data of before cannot be put back (found in the review)
- 2027-01-01 SET-027.S3 and S6 say more: the name when the usual one cannot be taken, and that older data is only used after a click (found in the second review)
- 2027-01-01 verified
