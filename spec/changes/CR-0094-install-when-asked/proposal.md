# CR-0094 Installed only when asked, with a bar for the download

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The player sees the download and decides when the app closes for it.

## Why

The boss, 2027-01-01, after the first real update: "add a progress bar for downloading it. Once downloaded, do nothing and show "downloaded can install". User can press then and only after that the app closes and reopens."

The log of that update shows the harm of installing at the closing: the app was closed at 22:59:17 and opened again at 22:59:20. The setup file, which ran without a window, ended the new run about 15 seconds later to replace its files, and nothing opened the app again.

## Scope

SET-024: S1, S2, S3 and S6 changed, S9 and S10 new. This starts from the text in CR-0093.

## Regression guards

- SET-024.S7: a release that was taken back SHALL CONTINUE TO be neither offered nor installed.
- SET-024.S4: a look by itself without a connection SHALL CONTINUE TO say nothing.
- ASK-008.S7: while the own AI writes, the app SHALL CONTINUE TO ask before it closes.

## Impact

`src/main/update.ts`, `main.ts`, `src/ui/Updates.tsx`, `RestartWhileWriting.tsx`, `Settings.tsx`, texts in both languages; `update.test.ts`, `update.spec.ts`, `ownAi.spec.ts`; `screens.md`, `README.md`. Who has 0.2.1 or older keeps the old way until the next version is installed.

## History

- 2027-01-01 opened and approved: asked for by the boss, without a release of its own
- 2027-01-01 verified
