# Trying the installer once (for the boss)

Needed for SET-023.S1 and S2, which only a person can try. The installed app uses the same data as `npm start`.

Checked before without opening it (2027-01-01): the packed app has all steps for converting data, its database part and its updater load, and no name, key or address of the database is in it.

1. In the app: Settings, save everything in one file. This is the way back.
2. Close the app.
3. Start `League-Team-Planner-Setup-0.1.0.exe`. It is not signed. A friend who downloads it reads "Windows protected your PC" and goes on with "More info" and "Run anyway"; a file built on this PC may start without it.
4. Look at: does the app open by itself, is it in the start menu, are all accounts and teams there, does "Update" work (is the Riot key still known)?
5. Then an update: version 0.1.1 is published on GitHub (README, "Publish a version"). The installed app finds it 30 seconds after its start and offers "Restart".
6. Look at: does it start again by itself as 0.1.1, is everything still there?

What is not tried with this: removing the app. The data stay by setting (`deleteAppDataOnUninstall: false`).
