# Gambit Bot 1.1.3 — setup and deployment

Author: 5stars4suko

A dedicated two-server Discord operations bot, PostgreSQL backend, admin dashboard and separate Paper 1.21.11 bridge. This is a staging release, not a live-tested or hosted service. Keep your existing GambitSMP.jar installed.

## 1. Create the Discord application

1. Open https://discord.com/developers/applications and create an application called Gambit Bot.
2. In its Bot section, enable the bot and generate/reset its token. Keep the token private. Enable Server Members Intent and Message Content Intent (member onboarding and ticket transcript content).
3. Copy the Application ID and create/copy the OAuth2 client secret. Never put either secret or your token in source control.
4. In the OAuth2 URL generator select bot and applications.commands. Invite the bot to **both** Gambit Public and Gambit Private. For the staging servers, Administrator is simplest, but it is a powerful permission. For production, grant only the needed permissions: View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Manage Channels, Manage Roles, Create Invite, Add Reactions, Moderate Members, Kick Members, Ban Members, Connect/voice channel management. Position the bot role above roles it must assign/manage. The bot checks the human actor's permission for actual timeout/kick/ban.
5. Enable Developer Mode in Discord. Copy each server ID using Copy Server ID.

## 2. Railway deploy

1. Extract the ZIP. Upload the folder contents (package.json, Dockerfile, src, web, railway.json, etc.) to a new **private** GitHub repository. Do not upload an actual .env file. The package does not contain node_modules and is intentionally small.
2. In Railway, create a project from that repository and add PostgreSQL. Set the bot service root directory to the directory containing package.json and Dockerfile.
3. Add variables to the bot service. Use the PostgreSQL service's DATABASE_URL reference (e.g. ${{Postgres.DATABASE_URL}} if the service is named Postgres).
4. Generate a public HTTPS domain for the bot service; copy the URL without a trailing slash to BASE_URL. Go to the Discord application OAuth2 redirect settings and add exactly BASE_URL followed by /auth/callback.
5. Deploy. Railway builds the Dockerfile with Node 22. The backend initializes the PostgreSQL table on startup and registers commands separately in the two guilds. Use one service replica to avoid competing background jobs and duplicate Discord events. Health path is /health. Observe deployment logs for ready messages.

Required variables:

| Variable | Value |
|---|---|
| DISCORD_TOKEN | Discord bot token (secret) |
| DISCORD_CLIENT_ID | Discord Application ID |
| DISCORD_CLIENT_SECRET | Discord OAuth2 client secret |
| PUBLIC_GUILD_ID | Public server ID |
| PRIVATE_GUILD_ID | Private server ID |
| DATABASE_URL | Railway PostgreSQL connection reference |
| SESSION_SECRET | Random private 32+ character value |
| BRIDGE_SECRET | A different random private 32+ character value |
| BASE_URL | Public HTTPS origin, no final slash |
| PORT | Railway generally provides it automatically; local default 3000 |

Generate a secret twice on your computer with Node: 
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

Never paste these values into Discord or GitHub. DEV_MEMORY=true is only for temporary local experiments, not Railway. DATABASE_SSL=true uses verified TLS; leave false unless your database requires TLS and has trusted certificates.

## 3. Configure public and private servers

Run /setup separately on each server as an Administrator. It reports mapped channels, missing mappings, matching existing channel/role names and bot permissions.

- If you already have staff roles, map them first with /config role (choose the correct purpose and existing Discord role). Existing protected channels can be mapped using /config channel. Only map channels that are actually private; inspect all role/member overrides, not just @everyone. Public matching channel names can be reused.
- Press Auto Setup, which creates missing roles and channels, records IDs in the shared database, and creates restrictive overwrites on newly created staff/private channels. No existing channels are deleted. It does not automatically change permission settings on existing mapped channels; **manually review these**, especially pre-existing private-server channels and any extra staff overrides.
- Newly created roles have no privileged guild-wide permissions. Assign Staff roles to trusted members manually; grant actual Discord moderation permissions separately where appropriate. The SMP Member role is assigned to accepted players where mapped.
- Do not give regular members a staff role. Do not share the private invite. Unapproved people who use a forwarded invite do not receive SMP Member role; existing channels that allow @everyone must be secured separately by the administrator.
- Repeat /setup after partial failures; successful channel/role creations are recorded progressively. Avoid simultaneous setup/config changes.
- Use /setup → Welcome Settings to choose a welcome text or announcement channel, edit the message, preview it, and toggle welcomes or newcomer pings. Public and private configurations are independent; private welcomes are sent only to approved members. Use /config welcome-channel, welcome, welcome-enabled, welcome-ping and welcome-preview as command alternatives.
- New categories and channels use the Gambit card-suit and emoji theme. Existing mapped channels remain unchanged unless you explicitly choose /setup → Theme Preview → Apply Theme. This only renames eligible legacy-named mapped channels and Gambit categories in place, without moving, deleting or changing permissions. Custom names are skipped.
- Use /config quota, cooldown, season and remove-on-leave to personalize other systems.

## 4. Publish the control panels

Run /publish panel:applications in public #applications, panel:support in public #support, panel:whitelist in private #whitelist, panel:status in private #server-status and panel:leaderboards in private #leaderboards. The status and leaderboard messages update approximately once per minute. Other users can run /panel for a personal menu. The bot does not auto-publish duplicate panels during setup. Existing recorded panels can be updated in place with /refresh-panels, or /setup → Refresh Panels. Publishing to the same channel edits an existing tracked bot message; if it was deleted, a new one is posted.

Applications: video creator (IGN, HTTPS video URL, optional notes), streamer (IGN, HTTPS channel URL, analytics/introduction), written (IGN and required written answers about motivation, contribution and availability; no external link), staff (experience). The review panel is sent to the configured public application-review channel. Senior staff can claim, request an interview by DM, resend the DM after one hour, accept, or deny with reason. Staff applications do not grant Minecraft access or staff roles automatically. Accepted SMP applicants receive a single-use 24-hour private invite by DM, and SMP Member role is assigned on private join; /application invite retries if needed. The interview DM directs the applicant to Public VC in the public server, where staff manually move them into the interview room. Use /config channel key:public-vc to map the voice channel if necessary. New interview requests do not create voice rooms or schedule reminders. Staff can use /application review ID even if panel delivery failed. Review decisions are logged in the database.

## 5. Minecraft bridge

The included precompiled GambitDiscordBridge-1.0.0.jar is a separate plugin. It has been compiled with Java 21 and the locally cached Paper 1.21.11 API. Keep your existing GambitSMP plugin; no changes to its Fortune files are made.

1. Back up the server and test with Paper 1.21.11 / Java 21. Use a server with online-mode=true (proxy/offline-mode setups are deliberately unsupported for verified linking).
2. Stop Minecraft; place the bridge JAR in plugins alongside GambitSMP.jar. Start once to generate plugins/GambitDiscordBridge/config.yml, then stop.
3. Set base-url to the bot's Railway HTTPS URL, bridge-secret to the exact BRIDGE_SECRET value, and heartbeat-seconds to 30.
4. Restart. The bridge polls the backend via outbound HTTPS; no public inbound port or RCON is necessary. It sends player counts, TPS and vanilla kills/deaths/playtime for online players (only linked statistics are retained by backend). Check /server in Discord and the dashboard.
5. An accepted player uses /link in Discord, receiving a private, account-name-bound single-use 15-minute code. If whitelist is enabled, an administrator temporarily admits that **exact approved account name** from the Minecraft console for first verification. The player joins as that authenticated account and runs /gambitlink CODE. This is an intentional manual first-entry safety step; do not temporarily disable the whitelist. Code verification binds the actual online-mode Minecraft UUID and queues permanent whitelisting. If initial verification fails, remove any temporary admission.
6. /whitelist add or remove queues UUID-based whitelist changes for linked accounts. Review status in Dashboard > Minecraft > Whitelist queue. This changes future whitelist admission, not Discord roles or current connected sessions; kick manually if needed. /whitelist unlink breaks the binding without altering the whitelist; remove first and verify the job if that is your intention. Optional remove-on-leave queues dewhitelisting when a linked member leaves private server; disabled by default.
7. Minecraft bridge proves the bot-side outbound link code; it does not read GambitSMP's internal Fortune mastery, abilities, or cooldowns. Existing source ZIP was identified but the download failed. A version-specific Fortune adapter needs the original plugin source or a documented public API. Do not parse or mutate live fortunes.yml.

## 6. Dashboard

Open BASE_URL (your generated Railway domain). Continue with Discord. The same account must have Administrator on both configured servers. Access is rechecked on each API request using the bot's guild membership. The login cookie expires after eight hours; the dashboard uses HttpOnly cookies and same-origin mutation checks.

Overview, application review, approved roster, Minecraft status/stats/whitelist jobs, tickets, staff records and tasks, events, activity, and settings. Administrators can review applications and edit global settings on the website; operational ticket, staff moderation, channel setup and event management remain in Discord. No credentials or link codes are sent to the dashboard.

## 7. Command reference

| Command | Purpose |
|---|---|
| /setup | Scan / Auto Setup |
| /panel | Personal navigation control center |
| /publish | Post a panel |
| /config channel, role, welcome, quota, cooldown, season, remove-on-leave | Configuration |
| /application apply, status, review, invite | Recruitment |
| /link | Generate one-time Minecraft verification code |
| /whitelist add, remove, unlink | Verified player admission |
| /server | Minecraft online/offline status |
| /profile | Linked player stats |
| /leaderboard | Kills / deaths / playtime |
| /ticket open, close | Private support channels, claim, close |
| /task assign, list, complete | Staff task tracking |
| /staff performance, strike, evaluate | Weekly quotas + admin-only private records |
| /moderate | Warn, timeout, kick, ban |
| /cases | Moderation case history |
| /event create, list, cancel | Scheduled event notices, RSVPs, reminders |
| /inactivity request, list | Member inactivity requests |
| /announce | Post embed announcement |
| /config sneakpeak-channel | Configure sneak peek destination |
| /sneakpeak message photo | Post a fresh message and uploaded image |
| /poll | Yes/no reaction poll |
| /audit | Administrator activity trail |

Chat transcripts contain the latest 100 messages, not deleted messages or message attachments. Closed ticket channels remain in Discord for review; administrator removes them when appropriate. Escalation, detailed multi-department routing, advanced automod, full transcript export, promotion automation, native scheduled Discord events, event rewards, season archives and Minecraft punishment sync are not complete systems in this release. Use staff discretion and configure Discord's native AutoMod. No privileged staff role synchronization is automatic.

## 8. Local dev and build

Install Node 22.12+ and PostgreSQL. Copy .env.example to .env, set values, run npm install, npm test, npm run check, npm start. No lockfile was generated because this environment blocked npm registry access; Railway's Docker build will resolve dependencies. For repeatable production deployment commit a generated package-lock.json after successful npm install and switch Dockerfile to npm ci.

Build the bridge source with Maven and JDK 21: cd bridge; mvn clean package. Runtime Gson is provided by Paper. The compiled JAR is in bridge/dist. No server API or third-party dependency is bundled into it.

## 9. Staging checklist

- Confirm commands appear in exactly the two guilds; test bot role hierarchy.
- Verify category/channel visibility with a member-only test account and an unapproved private-server test account; repair any existing channel permissions.
- Run setup twice; verify mapped resources do not duplicate.
- Submit each application type; claim, deny, reapply, send interview DM, enforce its one-hour resend cooldown, accept; test closed DMs and retry invite.
- Test linking with approved user, wrong IGN, expired/reused token, wrong UUID, whitelist add/remove, bridge restart and leased-job retry. Use a separate test server.
- Test status and leaderboards after heartbeat interruption.
- Test ticket creation/claim/close and logs, verify no private ticket content appears in a public channel.
- Test moderator vs unauthorised users, role hierarchy, administrator-only staff evaluation, quotas and tasks.
- Test event RSVPs/reminders and inactivity requests.
- Test dashboard login with administrator of both servers and non-admin; confirm denied access after role removal.
- Test PostgreSQL persistence by restarting the bot and restoring a database backup.
- Keep a Railway database backup; no migration backup automation included. Do not run more than one bot instance for this shared configuration.

## Test status

Node syntax checks passed; 26 automated tests passed (including in-memory transactional behavior and direct HTTP handler request simulation). Actual loopback HTTP fetch was blocked by environment network restrictions. Discord.js/pg installation, Discord gateway login, PostgreSQL integration, OAuth2, Paper runtime and visual dashboard browser checks were not possible in this environment. Java bridge compiled against Paper 1.21.11; jar contents checked. Treat it as a staging candidate and complete the checklist before production.




