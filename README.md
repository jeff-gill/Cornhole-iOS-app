# Cornhole Throwdown

*The ultimate cornhole throwdown.*

A 3D cornhole game for iPhone (and the web) with a career tour across 12 courts and live Throwdowns. It's built with three.js, hosted in a native iOS app.

The name and tagline are set in `web/src/game.env`. `web/build.sh` copies them into the splash screen, the clubhouse title, the browser page title and the iPhone app's display name.

## How it plays

- **Career:** twelve courts (courts 9–12 show "Coming soon" until released; remove `soon: true` in `web/src/g1_flow.js` to release one) (Backyard BBQ, Tailgate Lot, Beach Shack, Pizza Patio, Mountain Lodge, Golf Club, Island Hop, City Rooftop, Lakeside Dock, Block Party, County Fair, Stadium Finals). The clubhouse shows each one in a slow 360° flyaround with both boards in view. Each one is a new 3D location with a smaller sweet spot, wind that builds a little at every court after the calm Backyard (0–1 mph at the Tailgate Lot), up to 5–7 mph at the Stadium, slicker boards and better opponents. The aim arrow swings at the same speed on every court. A win earns stars and the venue prize, and a loss costs some stars. Stars unlock the next venue.
- **Your colors (Profile → Colors):** until a player picks colors they get a random pair each match (bags, tile and board), and every 5 matches a reminder offers to personalize, with a "Don't remind me again" box. Pick a primary (your bags) and a secondary (the main color of your painted boards, and the pattern and stitching on your bags) from 20 colors; colors too close to your primary are grayed out for the secondary. Painted boards use your secondary as the main color with primary accents; fixed boards (Backyard Classic, Tropical, Stars & Stripes, Gold Pro, gold with a white star to match the Gold Standard bags, and the store-only Neon Nights, Galaxy and Inferno) always look the same. The Welcome Pack has Firecracker bags plus matching Neon Nights bags and board; players who bought it before the Neon Nights bags were added get them automatically. An exclusive item's IN STORE button opens the Store at the pack that has it. In a match, each side's bags are its primary; if the primaries clash, whoever's board is in play keeps theirs and the other switches to their secondary. The shop shows painted items in random colors, with a "My colors" switch; tap a bag or board to see it large, with the same switch. Half the painted boards (Band, Polka Party, Sunburst, Diagonal Rush, Topo, Chevron Charge, Bullseye, Split Decision) show the bare wood around the paint. In Bullseye Bags, players with colors throw a bag in their primary at bags in their secondary (the star bag is purple, or pink for a purple secondary). Board line-up: Backyard Classic (free, matches the app icon), Band, Fade, Polka Party, Sunburst, Rough Checker, Diagonal Rush, Picnic Plaid, Topo, Camo, Checkered Flag, Chevron Charge, Ocean Waves, Bullseye, Split Decision, Bubbles, Splatter, Tropical, Stars & Stripes, Gold Pro (Racing Checker was retired: its owners got Stars & Stripes).
- **Pro Shop:** spend coins on bags (Accuracy, Control and Spin stats, plus a sticky, neutral or fast slide), board designs, throw effects and cornhole effects. Every coin item can also be unlocked by collecting its cards from cans.
- **Cans:** win a match to get a can (the cooler holds 4), plus one free can a day. There are eight tiers, from Backyard Black to Diamond Dazzle, plus rare Express Pop cans. Rarer cans hold more prizes (coins, item cards, now and then a life) and take longer to open: 15 minutes for Black up to 24 hours for Diamond. Only one can opens at a time, and Express cans open right away. Each of your cornholes in a match improves the odds of a better can. Opening one sprays mist and the prizes pop out one at a time.
- **No lives:** matches are limited only by coins. The Daily Drop gives a free prize every 4 hours (up to 2 wait), enough to keep playing the first court every day.
- **New players:** start as a Beginner: matches are free (no entry fee, no coin prize, computer opponents only), a win earns stars and the lowest Picnic White can (opening in 1 minute), and Bags & Boards is locked. They become a Rookie after 3 wins. The first launch shows a clubhouse tour (with SKIP; it covers the Daily Challenges and ends by offering to pick team colors), the first turn shows a How-to-throw card (LET'S THROW or SKIP TUTORIAL), and the first match coaches each step of aiming and throwing (with "Skip tutorial"). The game signs in to Game Center quietly at launch (players already signed in on the phone); otherwise the end of the tour asks whether to sign in, instead of iOS popping its sign-in up mid-match. Settings → Start over erases everything and brings the tour and tutorial back.
- **Practice:** 1, 2 or 4 players on one phone; with 1 player, play Solo (all 4 bags each inning) or against the Computer at Beginner, Intermediate or Expert. No entry fee, stars or coins.
- **Scorecard:** between innings and at the end of the match, the game score is the big number with this (or the last) inning's points and On | In under it, and the innings list shows the game score after each inning. The winner's bag (in their secondary colour, with the points on it) is tossed onto their score, sits for 3 seconds, then bursts and the score jumps up.
- **Store extras:** coin packs have drawn pictures (a handful, two stacks, a money bag, a cooler, a pickup; the vault keeps its icon). A Tip Jar card at the bottom of the Store opens six tips ($0.99 Lemonade to $99.99 Championship Trophy). Tips unlock nothing; the game says thank you and counts them.
- **Bottle caps:** the premium currency (a red cap with a star). Use them to open a can now (1 cap for every 10 minutes left). You start with 20, get some from cans (more often from rare ones) and 3 per 4-bagger, and can buy packs in the Store.
- **Profile (tap your avatar):** three tabs.
  - **Avatar:** 25 hats and helmets on their own (ball cap, devil helmet, cowboy hat, police hat, fireman helmet, tiara, crown, astronaut helmet and more; several feminine picks), made in Blender. 4 to start, 3 more with each court you open through Court 8. Your Game Center picture is the default when you have one.
  - **Profile:** your handle and stats. New players are "guest-" plus 10 digits, or their Game Center name, until they choose a handle (3–16 letters, numbers, dots, dashes or underscores). Live opponents see your handle.
  - **Settings:** music and sound effects on/off and volume, haptics, and alerts.
- **Computer opponents** and the CPU players in season groups use ordinary player handles with no cornhole puns (for example jake_m or Sarah.K; about a third are "guest-" plus 10 digits, like new real players) and aren't labeled; How to play mentions that you play a computer opponent when no one is available.
- **New-item badges:** red number badges lead from the SHOP button to the tab to the item when cards from cans unlock it (NEW!). Viewing a tab clears its badges.
- **Card discount:** cards collected toward an item take up to 30% off its coin price, growing slowly (squared), so half the cards is only 7.5% off.
- **Aiming:** two matching targets, a green ring and dot (where the bag finishes) and a yellow one (where it lands), each with a thin dark edge so they show on any board. Tap where the bag should finish, then drag the landing ring around the gold zone. Near the finish it sticks, farther back it slides, and off to the side it adds spin.
- **Throwing:** one move. Pull down for power (a moving finger shows how until you start), and the arrow swings faster the harder you pull. Let go in the gold band with the arrow straight. Pulling into overdrive makes the throw wild.
- **Wind:** set at the start of each match and steady for the whole match (never more than 10 mph), and you can see it: faint streaks drift across the court in its direction, more and faster the stronger it blows, from any direction, and stronger at higher venues. The aiming guide ignores it.
- **Other rules:**
  - Pitcher's boxes are assigned by coin flip each match.
  - If one of your own bags is in the way, a push shot shoves it along your line.
  - Scoring uses cancellation scoring to 21.
  - Sinking all four bags in one inning is a 4-BAGGER.
- **Pass & Play** for two people on one phone.
- **Throwdowns (live matches):** PLAY looks for a real player at the same court through Game Center for 8 to 15 seconds. If nobody is found, you play a computer opponent, shown exactly like a live one: no tag, the same reel, and on their turn you watch them pick their spot and drag the landing ring, with the same gold zone, flight line and slide preview you see when you aim, then wind up while their clock runs (a computer always finishes aiming within 5 seconds, so 20 or more are left on the clock, and always goes for the hole; its markers starting where it aimed last time, like yours). Live opponents' phones share their aim and wind-up the same way. A computer opponent sometimes accepts a rematch. Online, the thrower's phone sends each throw with a luck seed, so both phones play it the same way, and then sends the final bag positions. Leaving a match forfeits it. After a Throwdown both players can tap THROWDOWN REMATCH to play again at the same court.
- **Seasons:** each calendar month (UTC) is a season. There are nine titles, from Rookie up to Hall of Famer, and each title is a worldwide league (a Game Center leaderboard, free with no server) split into groups of 100 or fewer. A win earns the court's win stars in season points, and a loss earns 1 point for playing. Moving up gets harder the higher you go:

  | Title | Moves up | Moves down |
  |---|---|---|
  | Rookie | Top 20% | (lowest title) |
  | Weekend Warrior | Top 20% | Bottom 20% |
  | Backyard Hero | Top 15% | Bottom 20% |
  | Local Legend | Top 15% | Bottom 20% |
  | Semi-Pro | Top 10% | Bottom 20% |
  | Pro | Top 10% | Bottom 25% |
  | All-Star | Top 5% | Bottom 25% |
  | Champion | Top 2% | Bottom 30% |
  | Hall of Famer | (top title) | Bottom 30% |

  - Promotion also needs at least 10 matches in the season.
  - Not playing only costs a title in the top three titles (All-Star, Champion, Hall of Famer). Lower down, sitting out leaves you where you are.
  - The group standings shade the promotion zone green and the demotion zone red.
  - **Season prizes:** the top 20 in each group win a can: Platinum Sparkle for 1st, Golden Pop for 2nd, Silver Splash for 3rd and Backyard Black for 4th–20th. Each title above Rookie moves every prize up one can (up to Diamond Dazzle). Prize cans skip the cooler limit.
  - **Title perk:** each title above Rookie adds 5% more cards to every can you open (+40% at Hall of Famer).
  - While leagues are small, CPU players fill the first two titles: Rookie groups up to 100 and Weekend Warrior groups up to 50, none above that, and none once a league has that many real players. Every phone generates the same CPUs from the season and title, and they're tagged CPU in the standings.
  - Every phone loads the league and shuffles it into the same groups using a hash of each player's ID and the season. Without Game Center (the browser preview), Rookie and Weekend Warrior are judged against the CPU group and higher titles against fixed point lines.
- **Throw clock:** 25 seconds a throw in career and live matches (not Pass & Play or the tutorial). If it runs out, the bag is lost.
- **Game Center:** players are signed in automatically. Their stars, wins and 4-baggers go to the leaderboards (the 🏆 RANKINGS button).

## Project layout

```
web/src/            the game: head.html (markup and styles), engine.js (physics, planner, CPU),
                    g1_flow.js, g2_world.js, g3_objects.js, g4_ui.js (one ES module using three.js)
web/vendor/         three.js 0.160 (MIT) and the Lilita One and Nunito fonts (OFL)
web/build.sh        builds everything below from web/src
web/index.html      built: a single page for browsers (loads three.js and fonts from CDNs)
Cornhole/Web/       built: the offline copy bundled into the iPhone app
Cornhole/App/       the iOS app: full-screen WKWebView, app:// file server, sealed saves (device, iCloud, Game Center),
                    trusted clock, haptics, purchases, Game Center
docs/               the privacy policy and terms of service (published with GitHub Pages)
```

Edit files in `web/src`, then run `web/build.sh` before building the app or publishing the page.

## Running the iPhone app

1. Open `Cornhole.xcodeproj` in Xcode 16 or later.
2. Pick an iPhone simulator, or your iPhone after you set a Team under Signing & Capabilities, and press Run.

Your career is saved on the device, in iCloud and in your Game Center account. In debug builds you can inspect the game from Safari on a Mac: open the Develop menu, then choose the simulator or your phone.

## Before publishing

In Xcode, open the Cornhole target, then Signing & Capabilities, and add:

- **Game Center**, for sign-in and leaderboards.
- **iCloud** with **Key-value storage** ticked, so a player's career follows their Apple ID to a new phone.
- **In-App Purchase**.

In App Store Connect:

- Under Features > Game Center, create three leaderboards (classic, high score, best score kept):
  - `com.lawnchairgames.cornhole.stars`
  - `com.lawnchairgames.cornhole.wins`
  - `com.lawnchairgames.cornhole.fourbaggers`
- Create the in-app purchases listed in `Cornhole/App/StoreManager.swift`.
- Create nine **recurring** leaderboards for the season leagues, `com.lawnchairgames.cornhole.season.t0` (Rookie) through `com.lawnchairgames.cornhole.season.t8` (Hall of Famer). Set each to restart monthly on the 1st (UTC), and keep the best score.

## Economy

The aim is slow, earned progress: no easy maxing out and no runaway bank balance.

| Source or sink | Amount |
|---|---|
| Match | Both pay the buy-in, and the winner takes the pot (net +1 buy-in, or −1 if you lose) |
| Win | Pot, stars, a can (if the cooler has room) and your life back |
| Loss | Buy-in, stars and a life |
| 4-bagger | Half a buy-in |
| Daily Drop | A free prize every 4 hours, in its own red Daily Drop can that you open (every 4th in a row adds a bonus Bronze–Gold can; letting 2 pile up resets the streak), up to 2 waiting (more: 1 / 3 / 5 for $0.99 / $1.99 / $2.99). All six a day average about 150-200 coins, 1-2 caps and 1-2 bag or board cards; a can is rare (about one every 3 days). Coins grow with your season title |
| Bullseye Bags | One free throw a day (more for $0.99 / 3 for $1.99 / 5 for $2.99). See below |
| Open a can now | 1 cap per 10 minutes left |
| Caps from cans | chance 8% (Black) to 57% (Diamond); 1–3 caps (Black) to 15–29 (Diamond) |
| Caps per 4-bagger | 3 |
| Duplicate card | 0.1% of the item's price per card |

At an even win rate, coins barely grow, and a court's winnings buy the shop tier or two that match it.

**Bullseye Bags.** A daily challenge at a giant 5 × 10 ft board (a real board's 1:2 shape), modelled on Golf Clash's Golden
Shot (web/src/g4d_bullseye.js). The scene (Rooftop Drop, Long Bomb, Dock Drop, Cliff Toss), weather (sunny, cloudy, rain =
slick, snow = sticky, fog), wind, board, and where the prize targets and the bags already lying on the board are all come
from the date, so everyone gets the same challenge that day. Everyone throws the Golden Bag. The board is laid out like a real one: the
hole 9" (scaled) from the back, with four coloured rings around it that run off the back and sides. Easy and Hard each have
five prizes: the four rings (Easy edges 3.1 / 2.35 / 1.65 / 1.05 ft from the hole, Hard 2.3 / 1.75 / 1.25 / 0.82 ft) and the
hole. Only a bag resting on the board counts. Finish in a ring to win it, and it's plain wood for the rest of the day. Knocking the star bag into the hole doubles the prize. Coins are in buy-ins of your best court.

| Prize | Easy | Hard |
|---|---|---|
| Outer ring | Blue: 0.04 buy-in | Purple: 0.12 buy-in |
| 2nd ring | Green: 2 caps | Pink: 6 caps |
| 3rd ring | Red: 0.1 buy-in | Teal: 0.3 buy-in |
| Inner ring | Orange: Bronze–Silver can | Red: Gold–Purple can |
| The hole | Silver–Purple can, opens right away | Purple–Diamond can, opens right away |
| On the board, no ring | nothing | nothing |
| Off the board | nothing | nothing |

Extra Daily Drops are consumable in-app purchases too: `com.lawnchairgames.cornhole.wheel.1`, `.wheel.3` and `.wheel.5`.

Each throw has a 30-second clock. Every Sunday is Hole-in-One Sunday: sinking the hole also wins the exclusive Hole-in-One
bag (never sold; a bonus Golden Pop can once you have it).

Extra throws are consumable in-app purchases: `com.lawnchairgames.cornhole.bullseye.1`, `.bullseye.3` and `.bullseye.5`.

**Cans.** Chance per win and contents. Coins are counted in buy-ins of the court where the can was won.

| Can | Chance | Prizes | Coins | Cards | Life chance per prize | Time to open |
|---|---|---|---|---|---|---|
| Backyard Black | 40% | 2 | 0.05–0.15 | 2–4 | 1% | 15 min |
| Picnic White | 25% | 3 | 0.08–0.2 | 4–7 | 1.5% | 1 h |
| Bronze Fizz | 15% | 3 | 0.12–0.3 | 6–10 | 2% | 2 h |
| Silver Splash | 10.5% | 4 | 0.2–0.4 | 10–16 | 3% | 3 h |
| Golden Pop | 6% | 5 | 0.3–0.6 | 16–26 | 4% | 5 h |
| Royal Purple | 2.4% | 6 | 0.45–0.8 | 26–40 | 5% | 8 h |
| Platinum Sparkle | 0.9% | 7 | 0.6–1.1 | 40–60 | 6% | 12 h |
| Diamond Dazzle | 0.2% | 8 | 0.8–1.5 | 60–90 | 8% | 24 h |
| Express Pop | 3% | 3 | 0.12–0.3 | 6–12 | 3% | Instant |

Rolls are skewed toward the low end of each range, so a rare can is usually good but not always. Each of your cornholes in the match (up to 30) multiplies a tier's chance by 1.012 per rank above Black: 20 cornholes make a Diamond about 4.5 times as likely.

**Cards needed** to unlock an item go from 3 (the cheapest item in its tab) to 90 (the most expensive), and the steps get bigger near the top. Cards for cheap items are common; rarer cans reach further up the list.

The odds are not shown in the game. The App Store requires the odds for paid loot boxes to be shown before purchase. Before submitting, either show the odds next to the paid cans in the Store, or remove the paid cans.

### Boards in play
- Each match is played on either your board or your opponent's, picked at random (live matches agree through the
  shared seed). Every board has two traits, different rather than better: surface (Sticky, Grippy, Normal, Fast, Slick:
  how far bags slide) and bounce (Soft, Normal, Lively).
- Before the first throw, a Board check splash shows the board and gives each player 20 seconds to pick a bag (the best one for the board is picked for you) (the
  throw clock hasn't started yet). It warns about pairings that pull the same way, like a fast bag on a fast board.
- While you pick your finish and landing spots, a small card shows the board and its traits.

### Glitch protection
- A career match is remembered from the buy-in until it ends. If the game freezes (a bag that never lands, a throw
  clock that stops counting, a CPU that never throws, or the game loop dying) the watchdog stops the match and refunds
  the buy-in; no stars are lost.
- Leaving the app mid-match (switching apps, locking the phone) doesn't end it: the throw clock keeps running while
  you're away, and when you come back the time is taken off your turns (each turn that runs out loses that bag).
  Four of your bags lost to the clock in one inning loses the match.
- If the app is closed while you're out of it (force quit, iPhone closing it to free memory, power off), the next
  launch counts the match as a quit: a loss. The Backyard BBQ forgives this 3 times, with a warning each time.
- If the game crashes or freezes while it's on screen, the match is refunded (buy-in back, no stars lost).
- Quitting from the pause menu is still a loss.
- Pausing on your throw: the first pause of a match stops the throw clock for 5 seconds, then it runs again; later
  pauses leave it running, with a warning on the pause screen. A bag lost to the clock shows as a red ✕ in your tile.

## 3D art

The trees, hats, board frame and people were made in Blender and exported to `web/assets/` as glTF (`.json`) files; the
Poly Haven and Quaternius models and textures are CC0.
