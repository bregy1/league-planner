# The first release, step by step (for the boss)

Claude raises the version, runs all tests and builds the setup file. What only you can do is here, in this order.

## Once, before the first release

1. **GitHub:** switch on two-factor login for your account. Whoever gets into it can run programs on the PC of every friend.
2. **Try the setup file yourself:** `notes/2027-01-01-installer-trial.md`.

## The activation codes

You need about ten minutes, and the page of your Neon project open in the browser.

1. In Neon, press "Connect" and copy the whole line that begins with `postgresql://`, with the password. Send it to nobody, and do not put it in the chat.
2. In the app: Settings, box "Sharing", "I look after the database". Paste the line, press "Open".
3. Press "Set up the database". That is needed once.
4. Make a code **for yourself** and enter it in the same box. Wait for "last exchange".
5. **Look at it before friends get theirs:** are your teams still there, and does the box say how much of the storage is used? A second Windows user or a second PC with a code for "Another person" shows whether the teams arrive there.
6. Make a code for each friend. It is shown once. Send it to this person alone, by private message.
7. Press "Close". The app forgets the line from Neon.

A code got out, or somebody leaves: same place, "Block" or "New code".

## Publish

The steps are in the README, "Publish a version". Friends get the link to the setup file from you. Windows warns them, because it is not signed: "More info", then "Run anyway".

## What was never tried before this day

The exchange was tested against a copy of PostgreSQL in the tests, never against Neon itself. So step 4 is the first time for real. If something does not work, press "Copy for an AI" (Settings, "Log file") and give it to Claude; nothing on your PC gets lost by it.
