# Release notes — 1.0.0
- Two explicitly configured Discord servers and shared PostgreSQL state.
- Interactive setup and persistent panels, application/interview workflow, role/invite onboarding, Minecraft identity verification and whitelist jobs.
- Tickets, moderation records, staff tasks/quotas/evaluations, events, inactivity, custom announcements, polls.
- OAuth2 dashboard with application decisions and editable global settings.
- Separate outbound HTTPS Paper bridge compiled with Java 21.
- 10 passing local tests and syntax checks. Not deployed, not live-tested.
- Fortune-specific progression, full staff synchronization, advanced automod, native scheduled Discord events, advanced ticket routing, promotion automations, punishment sync and season archive remain follow-up items.

## 1.1.0 — Welcome & Presentation
- Independent public/private welcome destination, template, enable switch and optional newcomer-only ping.
- Interactive channel selector, prefilled edit modal and preview, with slash command alternatives.
- Gambit card-suit categories and themed channel names on new setup.
- Opt-in theme preview / rename of existing recognized mapped resources without moving/deleting channels or changing permissions.
- Redesigned red, gold and silver-toned rich embeds; persistent panel refresh in place.
- Existing database, config and Minecraft bridge remain compatible. 16 local tests passed; live Discord/Railway verification pending.

## 1.1.1 — Written Applications
- Added Written Application alongside Video Creator, Streamer and Staff.
- Requires a Java Minecraft username and three short written answers: motivation, planned contribution/content, and availability.
- No video or streaming URL required; written answers are included in the staff review embed and existing dashboard details.
- Uses the same review, interview, acceptance, denial/reapply and private invite workflow as the other membership application types.
- Upgrade the same deployment and run /refresh-panels in the public server; if needed, run /publish panel:applications in the existing application channel.
- Nineteen local tests passed. Live Discord interaction and modal rendering still require staging verification. No new environment variables or database migrations.

## 1.1.2 — Sneak Peeks
- /config sneakpeak-channel channel:<choose a text or announcement channel> saves only the destination for that Discord server.
- /sneakpeak requires a fresh message and a directly uploaded PNG, JPG, WebP or GIF photo (up to 8 MB) on every use. Message maximum 2,000 characters.
- The bot sends only the supplied message and image, with no template, title, or extra public content. It does not persist the message, image, or attachment URL in the Gambit database. Discord retains the actual posted message as normal.
- Administrators configure the destination; administrators and mapped senior staff may post. Mentions do not ping. The bot needs View Channel, Send Messages and Attach Files.
- Optional /setup Auto Setup creates a new themed public sneak-peaks channel if missing; a manually configured destination takes precedence. Private server destination can be set independently.
- No additional environment variables or schema migration. 22 local tests pass, including fresh input and attachment validation. Live Discord upload and permission tests still required.

## 1.1.3 — Instant Interview Requests
- Interview sends a DM immediately asking the applicant to join Public VC in the public Discord server and wait to be moved into the staff interview room.
- No ISO/date form, new voice channel creation or automatic interview reminders. Previously scheduled interview reminders are no longer sent; legacy rooms are still cleaned up on final application decisions as before.
- The same button becomes Resend Interview. A durable per-application one-hour cooldown starts on the attempt, even if a DM is blocked, and applies to Discord and the dashboard across reviewers and restarts. The review embed displays the delivery outcome and next eligible resend time.
- The message includes a direct Public VC link when the channel is mapped. Use /config channel key:public-vc in the public server if required.
- Existing application records and panel button IDs remain compatible; no migration or environment changes.
- 26 local tests passed, including simultaneous reviewer requests and resend eligibility. Actual bot-to-applicant DM delivery must be verified in Discord.

## 1.2.0 - Application-gated Whitelisting
- /whitelist setup channel configures the private server input, enables the SMP Member role to type, and posts or refreshes an instruction panel. Private text channel must already deny @everyone view. /whitelist status shows channel and bridge protocol.
- Each username message is matched against an accepted membership application owned by the sending Discord ID. Roles, staff-only apps, forwarded invites, pending/denied apps and names approved for other accounts are not enough.
- New bridge 1.1.0 resolves the Minecraft profile without changing the whitelist; the backend checks the resulting UUID and issues a separate UUID whitelist action. Acknowledgement is required for success. Existing verified links remain supported; optional linking is not necessary for admission.
- Senior staff add only accepted applicants; removal blocks automatic re-entry until staff restore access. Optional remove-on-leave covers both recorded admissions and links.
- New state is added lazily to the current database; reuse the same DATABASE_URL and secrets. Old bridge can still process legacy UUID jobs but cannot process new username-resolution jobs.
- 36 passing local tests; Java 21 bridge compiled against Paper 1.21.11. Live Discord/Paper/remote database tests remain required.

## 1.2.1 - Interactive Player Profiles
- New private player-profiles panel: /publish panel:player-profiles. Two dropdown options (Account Linking Guide and View My Account); private replies and a private 15-minute link code.
- View My Account opens a nested profile dashboard with Overview, Assigned Fortune, Fortune Mastery, Combat Statistics, Achievements, SMP Join Date, Leaderboard Position, Online Status and Total Playtime. Sections update the user's ephemeral dashboard. Refresh displays the latest synced data.
- Bridge 1.2.0 reads the verified GambitSMP 1.2.1 Fortune registry in read-only mode, exporting currently equipped title/form, stage and challenge progress. It collects real first join dates, completed visible Minecraft advancements, and online-player stats. No gameplay plugin replacement required.
- Online status uses a complete fresh presence snapshot, rankings include only linked accounts with synced statistics; ties share rank. Missing or stale data is explicitly labeled.
- Existing Bridge 1.1.0 still handles application-gated whitelisting but install Bridge 1.2.0 for Fortune, advancement, and first-join data. No new environment variables or database migration.
- 46 local automated tests pass, Java bridge compiled for Java 21 / Paper 1.21.11; live Discord and Paper verification pending.
