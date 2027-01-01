# The first release, step by step (for the boss)

Version 0.2.1. Claude has raised the version, run the tests and built the setup file. What only you can do is here, in this order.

0.2.0 was never published. It had boxes in the table "Lane" of the counter pick that did not belong there.

## Done on 1 January 2027

- Two-factor login on GitHub is on.
- The database at Neon is set up, and your own code works. 4,202 games, both teams, the pool and the matches have arrived there. Normals and Arena games stay on your PC on purpose.
- The setup file 0.2.0 was installed on your PC, and the app starts from there.
- No certificate, because it costs money (your decision). So Windows warns each friend once.

## 1. Try the setup file yourself

1. In the app: Settings, save everything in one file. This is the way back.
2. Close the app.
3. Open the folder `dist` in the folder of the project (`explorer dist`; it is not on GitHub, built files never go there) and start `League-Team-Planner-Setup-0.2.1.exe`.
4. Does the app open by itself? Are your accounts and teams there? Does "Update" work? Does the box "Sharing" in the settings say when the last exchange was?

If you have 0.2.0 installed, you can leave it and publish first: it then offers 0.2.1 by itself after the next start. That is the first real trial of an update.

To build the setup file yourself: `npm run dist` in the folder of the project. It takes about half a minute. The three files for GitHub must come from the same build.

The installed app uses the same data as `npm start`. Never run both at the same time.

## 2. Publish

The code of 0.2.1 is on GitHub already. So only this is left:

1. In the browser, open the project on GitHub, then "Releases" and "Draft a new release".
2. Tag: `v0.2.1` ("Create new tag"), target `master`. Title: `0.2.1`.
3. Drag these three files from the folder `dist` into the box for files:
   - `League-Team-Planner-Setup-0.2.1.exe`
   - `League-Team-Planner-Setup-0.2.1.exe.blockmap`
   - `latest.yml`
4. Leave "Set as a pre-release" off, keep "Set as the latest release" on, and press "Publish release".
5. Look at it: under "Assets" there have to be five entries, the three files and two with the source code. With only the two, the app says "The update did not work". Then press the pencil, add the files, wait until all three are uploaded, and press "Update release".

The release 0.2.1 was published on 1 January 2027 at 22:51, at first without the files. The installed 0.2.0 then updated itself to it. Its tag is `0.2.1` without the "v", which works just as well.

## 3. Bring in the friends, one first

1. Make a code for one friend: Settings, box "Sharing", "I look after the database". It is shown once. Send it to this person alone, by private message, with the link to the release.
2. What the friend does: download the `.exe` and start it. Windows says "Windows protected your PC": "More info", then "Run anyway". Then Settings, box "Sharing", enter the code.
3. Look together: does your team show up there by itself? Open the same match on both sides, press "Write myself" on one and enter a pick. Does the other see it within a few seconds?
4. Only then make the codes for the others.

With Smart App Control switched on (Windows Security, "App & browser control"), Windows blocks the app altogether. Windows decides that, and without a certificate the app cannot change it.

A code got out, or somebody leaves: same place, "Block" or "New code".

## What was never tried before this day

Two people at the same time on the real database. In the tests this worked with a copy of PostgreSQL. If something does not work, press "Copy for an AI" (Settings, "Log file") and give it to Claude.
