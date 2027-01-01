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
