# League Team Planner

A personal League of Legends companion for Windows. What it does and why is written in `spec/`.

## Install

Start `League-Team-Planner-Setup-<version>.exe`. It installs for your Windows user only, without admin rights, and opens the app.

Windows says "Windows protected your PC" at the first start, because the file is not signed: choose "More info", then "Run anyway". With Smart App Control switched on (Windows Security, "App & browser control"), Windows blocks the app altogether.

Your data is in `%APPDATA%\League Team Planner`, or in the folder you chose in the settings. Updating and uninstalling leave it alone.

Later versions arrive by themselves: the status bar says "Version x is ready". Press "Restart", or just close the app.

## Publish a version

For whoever maintains the app. The commands are for PowerShell. Replace `0.2.0` with the new number; it has to be higher than the last one.

**Before the first time:** switch on two-factor login for your GitHub account. Whoever controls that account can run programs on the PC of every friend.

1. Close the app. Open PowerShell in the folder of the project and fetch what the project needs:

   ```powershell
   git switch master
   git pull
   npm install --ignore-scripts
   npx install-electron
   ```

2. Raise the version and check that everything works:

   ```powershell
   npm version 0.2.0 --no-git-tag-version
   npm run typecheck
   npm test
   npm run test:app
   ```

3. Build the installer:

   ```powershell
   npm run dist
   ```

4. Save the new version number and send it to GitHub:

   ```powershell
   git commit -am "Version 0.2.0"
   git push
   ```

5. In the browser, open the project on GitHub, then "Releases" and "Draft a new release".
   - Tag: `v0.2.0` (choose "Create new tag"), target `master`.
   - Title: `0.2.0`.
   - Drag these three files from the folder `dist` into the box for files:
     - `League-Team-Planner-Setup-0.2.0.exe`
     - `League-Team-Planner-Setup-0.2.0.exe.blockmap`
     - `latest.yml`
   - Leave "Set as a pre-release" off, keep "Set as the latest release" on, and press "Publish release".
   - Look at the published release: under "Assets" there have to be five entries, the three files and two with the source code. With only the two, no app can update. Then press the pencil, add the files, wait until all are uploaded, and press "Update release".

A published version stays as it is. Every change gets a new number and a new release.

The installed apps look 30 seconds after they start and every 6 hours.

**The first time for a friend:** send them the `.exe` on any way, or the link to the release.

**When to publish:** after every change that converts the stored data. An installed older version cannot open data that a newer version has converted.

**When a version is broken:** publish the fix with a higher number. Removing the release helps only those who have not installed it: their app forgets the loaded version at its next look (every 6 hours, and after a start). Until that look, "Install" still installs it. Closing the app never does, from the version after 0.2.1 on. Who has installed it keeps it until a higher number arrives. Never remove the only release there is: then no app is told that it was taken back.
