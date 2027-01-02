# Upgrade to Gambit Bot 1.2.1 — Player Profiles

1. Redeploy the same Railway bot service using the new ZIP. Retain your database URL, guild IDs, bridge secret and every existing environment variable.
2. Stop the Paper server. Replace the old GambitDiscordBridge jar with GambitDiscordBridge-1.2.0.jar; leave its config.yml and the GambitSMP gameplay jar alone. Use Java 21 / Paper 1.21.11. The Fortune adapter is explicitly compatible with GambitSMP 1.2.1, and reports unavailable on other gameplay plugin versions. It never modifies Fortune registry data.
3. Restart the Paper server. Keep online-mode and whitelist enabled. Confirm the Discord /server status shows a fresh heartbeat.
4. In private Discord, use the existing protected player-profiles text channel. If it is not mapped, use /config channel key:player-profiles channel:#player-profiles; the channel must deny @everyone View Channel.
5. In that channel, run /publish panel:player-profiles. The bot posts the two-choice menu or refreshes the existing tracked panel.
6. Test both choices with an accepted applicant. Choose Account Linking Guide, generate a code privately, join on the approved account and run /gambitlink CODE. Choose View My Account. Change the secondary dropdown and use Refresh after a heartbeat.
7. Equip a Fortune, complete mastery progress or an advancement, and check that the updated data appears on the next heartbeat. Check offline state after leaving and stale state after stopping the server. A missing Fortune adapter is unavailable, not evidence of having no Fortune. Combat, advancement and first-join values reflect Minecraft, not invented data.

Player stats are collected from online players, so newly linked players should join and wait for the first heartbeat. For privacy, the backend retains telemetry for linked accounts only. Achievement section reports completed visible vanilla advancements and up to twelve recent advancement key labels. Leaderboard positions are among currently linked, synced players (ties share rank). The gameplay plugin is not changed. Local tests passed but live Paper/Discord integration has not been tested.
