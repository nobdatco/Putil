# Combat Arena

A first-person shooter that runs in the browser, made by Jay Bohol.

It is a plain static site (HTML, CSS and JavaScript), so it needs no build step.
Open `index.html` through any web server, or deploy the repository to Vercel as is.

## Online accounts (Supabase)

Accounts, saves, the shared leaderboard, bans and the menu announcement are stored in Supabase.
The project address and publishable key are in `js/config.js`. The publishable key is meant to be public;
the security rules in `supabase/setup.sql` decide what players can do.

Setup, once:

1. In Supabase, open **SQL Editor**, paste all of `supabase/setup.sql`, and press **Run**.
2. In **Authentication > Sign In / Providers > Email**, turn **Confirm email** off and save.
   (Usernames are turned into made-up sign-in emails, so no confirmation email could ever arrive.)
3. Run `supabase/admin_login.sql`, then in **Authentication > Users > Add user** create the Admin user once: email `admin@<your project host>` (the host in `js/config.js`, e.g. `abcd.supabase.co`), a long private password, and tick **Auto Confirm User**. The Admin password is only ever stored by Supabase, never in this code.
4. Sign in to the game as **Admin**, then run this in the SQL Editor to unlock the control panel (use another username instead of Admin to make that account an owner):
   `insert into public.admins (user_id) select id from public.profiles where lower(username) = lower('Admin') on conflict do nothing;`

1v1 Duel: run `supabase/duel.sql` in the SQL Editor once for the Duels leaderboard. Players find each other through
Supabase Realtime, then play over a direct browser-to-browser link (WebRTC), so a match uses almost no Supabase messages.
If the direct link cannot open (some phone networks), the match goes through Supabase Realtime instead. A duel counts on
the board when both players finish it, or when one quits.

How scores are protected: players cannot write the leaderboard directly. When a match starts the server notes the time,
and when it ends the result is only accepted if it fits the time the match really took. This stops obviously fake scores,
but a determined cheater can still send believable fake results, because the game itself runs in the player's browser.

If Supabase cannot be reached, the game falls back to keeping accounts and scores in the player's own browser.


## Update: Combat Arena

- **Renamed to Combat Arena.** New home screen: map carousel (the 3D map behind it follows the card you pick), rank badge, coins, online players with a duo invite button, and the Create lobby / Find match / Join room shortcuts.
- **Game modes:** Ranked 5v5, Classic, Training, Custom Match (room code).
- **Ranked:** nine tiers (Bronze 0, Silver 100, Gold 250, Platinum 450, Diamond 700, Master 1000, Grandmaster 1500, Legend 2000, Mythic 2500). Victory +15, Defeat -10, Draw 0, plus a performance adjustment (+5, +3, 0, -2). Hidden MMR (Elo, K=24) is used for matchmaking. Real players first; if nobody is found after 2 to 3 minutes the empty slots are filled with AI players. AI difficulty follows the lobby's average MMR. 5v5 only uses the big maps.
- **Team matches:** `js/teamduel.js` (match engine, AI players), `js/netmatch.js` (queue, balancing, map vote, duo, custom rooms, host handover), `js/ranks.js` (ranks, MMR, performance), `js/home.js` + `css/home.css` (screens).
- **New map LLCC Oval** (`js/llcc.js`), compact boss bar that can be moved in Settings > Controls > HUD layout.
- **Database:** run `supabase/team_duel.sql` and `supabase/ranked.sql` once in the Supabase SQL Editor.
- **Saved rank, history, Top 10, profiles:** run `supabase/history_ranks.sql` once (safe to run again). It replaces what ranked.sql did and adds the last-100-games history. Without it, rank only stays in one browser.
