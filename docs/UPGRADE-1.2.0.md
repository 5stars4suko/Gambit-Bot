# Upgrading Gambit Bot to 1.2.0

1. Back up your database and Minecraft whitelist. Redeploy your existing Railway bot service using the new ZIP contents. Preserve its current DATABASE_URL, guild IDs, BRIDGE_SECRET and other variables. Do not create a new database.
2. Stop Minecraft. Remove the old GambitDiscordBridge JAR from plugins (keep its config folder and GambitSMP.jar). Put GambitDiscordBridge-1.1.0.jar in plugins. Keep config.yml, base-url and bridge-secret unchanged.
3. Confirm online-mode=true and white-list=true in server.properties. Restart Paper 1.21.11 on Java 21. Make sure the bridge is enabled in console.
4. Enable Message Content Intent and Server Members Intent in Discord Developer Portal > Bot if not already on. Wait for the bot to register guild commands on Railway.
5. In the private Discord server, make the intended whitelist text channel deny @everyone View Channel. Ensure the configured SMP Member role is below the bot's role and the bot has Manage Roles, Send Messages, View Channel, Read Message History and Embed Links in that channel. Run /whitelist setup channel:#whitelist. It updates that role's channel overwrite and posts/refreshes the instructions.
6. Run /whitelist status. Wait for the bridge heartbeat; verify the channel and protocol readiness.
7. Test with an accepted applicant typing exactly their approved IGN. First response: request received. Within successive bridge polling cycles and the bot's notification cycle, the confirmed response should appear. Confirm the account can join. Try a different name and an unaccepted Discord member (even with SMP Member role); neither should be admitted.
8. Test /whitelist remove user to remove future access and block self-service. /whitelist add user restores eligibility only for an accepted application. If an account has changed username, contact staff to resolve the approved record before admission.

Existing Minecraft whitelist entries are not automatically removed. Check them manually before launch. A server administrator or console can still whitelist outside of the bot; restrict operator/console access. Username matching does not by itself prove ownership of a Minecraft account; authenticated online-mode login is still required, and optional /link verification remains available for stats. No live Discord or Minecraft server was tested during this build.
