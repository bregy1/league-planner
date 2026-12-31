# Installer and updates for friends (looked up 2026-12-31)

Read by a helper in the official documentation; nothing was built or tried. ADR-0002 already names electron-builder, so only the part that updates the app is new.

| Way | Updates from public GitHub releases | For friends |
|---|---|---|
| **electron-builder (NSIS) with electron-updater** | built in, also unsigned, loads only what changed | one click, no admin rights, about 100 to 120 MB (estimate) |
| Electron Forge with Squirrel | yes, but its installer had no release since 2020 | similar |
| MSIX | only signed | data under AppData are deleted at uninstall |
| Zip with a hint "new version" | by hand | unpack each time |
| Microsoft Store | by the store, signed by Microsoft, account free | no warnings; needs a certification, private distribution and Riot's rules not checked |

**Proposal:** electron-builder with electron-updater, unsigned, the app asks before it updates. Built on the boss's PC first.

## Without a certificate

- Windows says "Windows protected your PC" at the first start; "Run anyway" goes on ([Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)).
- With Smart App Control switched on, Windows blocks it, and no exception for one app was found ([Microsoft](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview)). To check on every friend's PC: Windows Security, App & browser control.
- Signing: Microsoft's own service (about 10 dollars a month) takes private persons in the USA and Canada only. A normal certificate costs 150 to 300 dollars a year and still warns at first ([Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)).

## To build in slice 7

1. The name of the program stays as it is, otherwise the folder with the data changes.
2. **Gap:** the app lets the player choose a data folder inside the program folder. The uninstaller would delete it, so this has to be refused.
3. The better-sqlite3 module and the folder `drizzle/` have to be packed along.
4. An update waits until running loads are finished.
5. Try before the first friend: install, update, conversion of the data, uninstall. The data stay.
6. Whoever controls the GitHub account can run programs on all five PCs: two-factor login, and a token for this repository only.
7. The installed app and `npm start` use the same data. When a newer development version has converted them, an older installed one refuses to open them. So: a release after every conversion.

Not checked: size of the installer, whether an update starts without a warning, private distribution in the Store.
