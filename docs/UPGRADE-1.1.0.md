# Gambit Bot 1.1.0 — Welcome & Presentation Update

**Author:** 5stars4suko  
**Compatibility:** Existing Gambit Bot 1.0.0 PostgreSQL data and Paper bridge.

## Upgrade your existing Railway deployment

1. Back up the PostgreSQL database and keep your existing Railway environment variables.
2. Extract the new Gambit Bot ZIP. Replace the old repository contents with the new contents at the same root (package.json, Dockerfile, src/, web/, test/, docs/). Do not upload a real .env, reset your database, remove your production database service, or make a second bot deployment.
3. Commit/push to the same GitHub branch that Railway deploys. Wait for the service to redeploy. Check the logs for the Gambit bot ready line and successful command registration for both servers.
4. Run /setup in the Public and Private servers. If desired, click Auto Setup to create only missing resources (including the new private welcome channel). Existing channel, role and panel IDs are preserved. The new /setup panel gives access to all options.
5. Click Theme Preview, review the proposed renames, then Apply Theme. It renames recognized legacy Gambit categories and matching mapped channels in place; it does not move or delete channels, change role assignments or alter existing permissions. Custom-named mapped channels are skipped.
6. Click Refresh Panels or run /refresh-panels to edit stored persistent panels in place. Newly posted applications, reviews, support tickets, whitelist links, server status, leaderboards and the interactive control center all use the new theme. Old individual review messages update when staff act on them.
7. Open /setup → Welcome Settings on each server, choose your desired welcome destination, edit/preview the message, and enable/disable welcome or ping independently. You can select any allowed text/announcement channel. Private welcome channels must deny @everyone View Channel, and private welcome messages are sent only for approved members. New bots are ignored. Ensure the bot has View Channel, Send Messages and Embed Links in the selected channel.

No new environment variables, database table, or Minecraft bridge jar is necessary for this upgrade. The existing bridge version is unchanged.

## Welcome configuration

- /config welcome-channel channel:<choose channel>
- /config welcome message:<your message> channel:<optional channel>
- /config welcome-enabled enabled:true/false
- /config welcome-ping enabled:true/false
- /config welcome-preview

Placeholders:
- {user}: member mention inside the welcome embed
- {username}: Discord username
- {server}: Gambit SMP or Gambit SMP Private
- {memberCount}: Discord member count
- {rules}, {requirements}, {applications}, {whitelist}: mapped channel mentions, or a readable channel name if not mapped.

An actual ping is optional and defaults off. If enabled and the message uses {user}, only the newcomer can be pinged. The preview never pings. Custom legacy public templates are preserved; only the original stock template is upgraded. The dashboard's public welcome field is the global fallback; per-server overrides set from Discord take priority.

## Themed channel examples

Public:
- ♠ ┃ INFORMATION: 👋・welcome, 📢・announcements, 📖・information, 📜・rules
- ♦ ┃ RECRUITMENT: 📋・requirements, 🃏・applications, ✅・accepted-applicants
- ♣ ┃ COMMUNITY: 💬・general, 🎬・media, 🤝・partnerships, 🎫・support, 🔊・Public VC
- ♥ ┃ STAFF: 🗂️・application-review, 💬・staff-chat, 📑・logs, 🎙️・Interview VC

Private:
- ♠ ┃ INFORMATION: 👋・welcome, 📢・announcements, 📖・information, 🎒・kit, 🛠️・recipes
- ♦ ┃ MINECRAFT: 🔗・whitelist, 🟢・server-status, 🏆・leaderboards, 👤・player-profiles
- ♣ ┃ COMMUNITY: 💬・general, 📅・events, 📊・polls, 🕒・inactivity-excuses, 🔊・General VC
- ♥ ┃ STAFF: 🛡️・staff-management, 🚩・player-reports, 📑・logs, 🔊・Staff VC

## Test and verify

- All sixteen local automated tests passed; Node syntax checks passed for bot, presentation module and dashboard.
- Covered welcome template selection and placeholders, legacy configuration preservation, mention safety, themed channel matching, panel button IDs and embed limits, plus all ten previous core and bridge tests.
- Verify live on a staging Discord server: run /setup, preview rename, apply rename, verify channel IDs and permissions remain unchanged, refresh an existing panel, use each application button, select distinct welcome destinations, test preview and actual non-bot member join, test disabled welcomes and ping toggle. Test an approved vs unapproved private join.
- Live Gateway, Railway PostgreSQL, native Discord channel selector/modal behavior and live rendering are not verified in this environment. Existing Fortune progression integration remains pending. If a live error occurs, share the Railway log (do not share secrets).
