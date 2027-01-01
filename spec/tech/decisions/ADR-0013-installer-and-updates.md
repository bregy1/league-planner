# ADR-0013 Installer and updates

- **Status:** accepted · **Date:** 2026-12-31
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** SET-023, SET-024, NFR-PRIV-001
- **Supersedes:** — · **Superseded by:** — · **Goes with:** ADR-0002, which names electron-builder already

## Context

Four friends get the app. The boss hands out the first file on another way and asked what an update server needs.

## Options

See `notes/2026-12-31-installer.md`: electron-builder with electron-updater, Electron Forge, MSIX, a zip, the Microsoft Store.

## Decision

electron-builder and electron-updater, without a certificate. New versions are releases of the public repository on GitHub. No server is needed and nothing costs money. The boss, 2026-12-31: "Installer sure".

## Consequences

- Windows warns at the first start, and Smart App Control blocks the app; to check on the PC of each friend.
- Everybody can load the installer from GitHub, so it holds nothing that must stay secret (see ADR-0015).
- Whoever controls the GitHub account can run programs on all five PCs: two-factor login.
- A release after every conversion of the data, because an older app cannot open newer data.
