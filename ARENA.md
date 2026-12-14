# Capitol Pulse arena

Serve this directory over HTTPS or localhost. Sign in at index.html or open arena.html?preview=1 to watch without an account. The original city is still accessible from the masthead.

## Operation

Apply the Supabase migrations in order and deploy username-auth as described in SETUP.md. The shared_arena migration needs pg_cron. A minute job checks a single locked game clock. Reads also catch up overdue rounds. Five ten-minute rounds and a ten-minute ceremony repeat. The browser polls every 15 seconds and when the countdown ends. Reminders use this browser's storage and require an open tab. Interview lines are scripted, and speech synthesis depends on browser support.

Everyone shares the roster, gear and alliances. Back one tribute during round one. Bets are independent of backing. Each active round allows one 10-credit prediction per category on any remaining tribute. Ceremony picks reserve slots in the next game's first round. Returns include the stake. Settlement happens once at the end of round five. A player's rank is one plus their championship count. All stakes and prizes are simulation credits with no cash value.

## Capitol Sprint

Open arena.html#play or use the Mini game tab. Stay on the causeway, change lanes around X barriers, jump red hurdles and slide below blue gates. Swipe the canvas, tap the four controls or use arrows and WASD. Press P to pause. Best distance is local to this browser.

The runner accelerates from 7 to 10 metres per second. Each sun is credited automatically to the signed-in player. Suns pay 1 credit at first, 2 from 110 metres and 3 from 230 metres. The distance multiplier resets on each run. The round limit starts at 75 credits and drops by 6 per champion win to a minimum of 15. Server checkpoints only pay for newly confirmed suns, so retries cannot pay twice. The run continues. The server assigns a course and checks the submitted lane and action at each gate, the elapsed time and the reward limit. This is a casual simulation. It does not authenticate physical input. Guests and players who have collected their reward can keep playing for distance. Run node ui-test.cjs to exercise the game model and betting UI.

The public feed shows the newest 60 dispatches. Old posts expire after 20 subsequent games. Posts display account handles. There is a 30-second per-account posting cooldown, but no moderation queue. Review signup restrictions and moderation before opening this classroom project to a wider audience.

## Local simulation test

From the repository root, install @electric-sql/pglite as a development dependency and run node simulation.cjs. This uses an in-memory database with a stub Auth user, calls the real game SQL and manually advances the clock. It does not connect to Supabase.
