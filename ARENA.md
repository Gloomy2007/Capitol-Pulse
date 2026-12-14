# Capitol Pulse arena

Serve this directory over HTTPS or localhost. Sign in at index.html or open arena.html?preview=1 to watch without an account. The original city is still accessible from the masthead.

## Operation

Apply the Supabase migrations in order and deploy username-auth as described in SETUP.md. The shared_arena migration needs pg_cron. A minute job checks a single locked game clock. Reads also catch up overdue rounds. Five ten-minute rounds and a ten-minute ceremony repeat. The browser polls every 15 seconds and when the countdown ends. Reminders use this browser's storage and require an open tab. Interview lines are scripted, and speech synthesis depends on browser support.

Everyone shares the roster, gear and alliances. Backing a tribute and wagering are limited to round one. A player's rank is one plus their championship count. All stakes and prizes are simulation credits with no cash value. Recall is a casual memory challenge with a server-side attempt limit, not a cheat-proof competition. The browser receives the sequence to display.

The public feed shows the newest 60 dispatches. Old posts expire after 20 subsequent games. Posts display account handles. There is a 30-second per-account posting cooldown, but no moderation queue. Review signup restrictions and moderation before opening this classroom project to a wider audience.

## Local simulation test

From the repository root, install @electric-sql/pglite as a development dependency and run node simulation.cjs. This uses an in-memory database with a stub Auth user, calls the real game SQL and manually advances the clock. It does not connect to Supabase.
