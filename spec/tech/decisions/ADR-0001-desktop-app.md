# ADR-0001 Local desktop app

- **Status:** accepted · **Date:** 2026-12-27
- **Decided by:** the boss · **Prepared by:** Claude, with a research agent
- **Affected spec IDs:** SET, ACC
- **Supersedes:** — · **Superseded by:** —

## Context

The tool runs locally for one person first and for friends later. The boss does not want to host a website and liked the idea of a Discord plugin. A Discord "Activity" is itself a hosted website shown inside Discord, so it does not remove hosting.

## Decision drivers

1. No website, data stays local (boss, 2026-12-27)
2. Easy to hand to friends later (boss, 2026-12-27)
3. Low effort for one developer who has only Node installed

## Options

| Driver | A) Electron app | B) Tauri app | C) Local program with the page in the browser |
|---|---|---|---|
| Local, no website | Yes | Yes | Yes |
| For friends | Installer, updates from GitHub | Installer, updates from GitHub | Clumsy, own update needed |
| Effort | Low, Node only | Rust and C++ tools needed | Lowest at first, rebuild for v2 |
| Size | About 160 MB | A few MB | About 100 MB |

**Recommendation (Claude):** A. Reversal cost: low to medium, because screens and core do not depend on Electron except for one thin layer.
**Not verified:** automatic update of an unsigned app on Windows; tested in slice 7.

## Decision

A, decided by the boss on 2026-12-27.

## Consequences

- **Positive:** one language, one program, no server in v1; the Riot key can be stored encrypted by Windows.
- **Negative and risks:** Windows warns about an unknown publisher at the first start; every Electron update has to be followed.
- **Follow-ups:** the repository with the installers must be public for simple updates. To be decided in slice 7.
- **Sources (checked 2026-12-27):** [Electron releases](https://github.com/electron/electron/releases/latest), [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), [Discord Activities](https://docs.discord.com/developers/activities/overview), [SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
