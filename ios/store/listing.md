# App Store listing and materials: King Walk

Everything the App Store needs for King Walk, what makes each piece, and what is still done by hand. Limits are App Store Connect's.

The text, URLs, categories, age rating, review notes and screenshots are uploaded from `listing.json` and `screenshots/` by `upload_listing.py`. The header art and app preview go up through `creative.py`, and Game Center through `gamecenter.py`. All three run on GitHub (the **App Store listing** workflow, `.github/workflows/store.yml`) whenever their files change on `main`. Edit `listing.json` to change the listing, and keep this page in step.

## Checklist

| Material | Size / limit | Made by | Status |
| --- | --- | --- | --- |
| App icon (light, dark, tinted) | 1024×1024 | `node ios/scripts/art.js` from `brand/mark-square.svg` | Done: `ios/KingWalk/Assets.xcassets/AppIcon.appiconset/` |
| iPhone screenshots, 6.9" | 1320×2868, 3 to 10 | `node ios/store/screenshots.js iphone` | Done: `screenshots/iphone-1` to `6` |
| iPad screenshots, 13" | 2064×2752, 3 to 10 | `node ios/store/screenshots.js ipad` | Done: `screenshots/ipad-1` to `6` |
| iPhone Duo screenshots | inner screen 2007×2853 (open, or held like a book) and 2853×2007 (propped up) | `node ios/store/screenshots.js duo-inner`, `duo-book`, `duo-table` | Done: one set of five, `APP_IPHONE_DUO` in `listing.json` |
| App preview video (iPhone, also used for iPhone Duo) | 886×1920, 15 to 30 s, stereo audio track | `node scripts/trailer.js --preview` | `previews/iphone-1.mp4` |
| Product page header and search results art (iOS 27) | 5244×2950 (16:9), no alpha | `node ios/store/header.js` | Done: `header/universal-16x9.png` (+ 21:9 and 3:2 cuts) |
| Game Center achievement images | 512×512, 13 of them | `node ios/scripts/art.js` | Done: `gamecenter/*.png` |
| Name, subtitle, promotional text, description, keywords | see below | `listing.json` | Done |
| Privacy policy, terms, support pages | URLs | `privacy.html`, `terms.html`, `support.html` at the repo root | Done (live once pushed to `main`) |
| Press kit | | `press/index.html`, `python3 scripts/press-kit.py` | Done |
| Trailer for the press kit and social posts | 1920×1080 and 1080×1920 | `node scripts/trailer.js`, `--vertical` | `press/king-walk-trailer*.mp4` |
| App Privacy answers | | by hand, see below | To do in App Store Connect |
| Pricing ($0.99), availability | | by hand | Done in App Store Connect |
| App Review contact (name, phone, email) | | by hand | To do in App Store Connect |
| TestFlight group "Internal" | | by hand | To do in App Store Connect |

Optional, later: a Promotional Event card (needs a 1920×1080 image, no text), in-app events, a custom product page, localizations.

## App information

- **Name** (30): King Walk: Chess Puzzles
- **Subtitle** (30): Daily tactics trainer & coach (since 1.0.7; new search words, none repeated from the name. Before: "Chess puzzles that fight back", which is now the line under the first screenshot)
- **Category:** Games. Subcategories: Board, Puzzle. Secondary category: Education
- **Content rights:** Yes, it contains third-party content, and we have the rights: the puzzles are from the Lichess puzzle database, public domain (CC0)
- **Age rating:** None to every question. Rating: 4+
- **Copyright:** © 2026 Geoff Stearns

## Version text

The text as it is now; `listing.json` is what's uploaded, so change it there and keep this in step. Since 1.0.7 the first line of the description says plainly what the app is (only that line shows before "more"), and the promotional text makes the one price a reason to buy (`funnel-plan.md`, step 2).

**Promotional text** (170, can change without a new build: while the listing is locked, `upload_listing.py` still sets it on the version on sale, in every language):

> A daily chess puzzle, a coach that learns your weak spots, and 53,000 real-game puzzles at your level. Pay once: no ads, no account, no subscription. Plays offline.

**Description** (4000):

> King Walk is a chess tactics trainer: a daily puzzle, a coach that finds your weak spots, and 53,000 puzzles from real games, matched to your level.
>
> Think you can see three moves ahead? Prove it. King Walk throws real chess puzzles at you, 53,000 of them, pulled from actual games. Solve one and the next gets tougher. Miss one and it backs off. A few dozen puzzles in, it knows exactly how good you are. Then it starts pushing.
>
> You start as a Pawn. Earn Knight, Bishop, Rook and Queen. Reach King and you've walked the whole board.
>
> • 53,000 puzzles from real games: forks, pins, skewers and sneaky back-rank mates
> • A rating that finds your level and climbs with you
> • A coach that learns your weak spots, with practice sets to work on them
> • A daily puzzle, the same for everyone. Keep the streak alive, brag in emoji
> • Rank streaks: 15 puzzles, no hints, one miss and you're out
> • Challenge friends in Game Center and settle who's actually good
> • Stuck? Take a hint. We won't tell anyone.
> • Missed one? It comes back later for a rematch
> • Big, loud celebrations every time you rank up
> • Widgets for your Home Screen, Lock Screen and StandBy
> • A daily reminder, if you want one
> • Haptics, dark mode, VoiceOver and larger text
> • Plays fully offline: every puzzle is on your device. No account, no ads, no in-app purchases
>
> The puzzles come from the public-domain Lichess puzzle database. King Walk is not made or endorsed by Lichess.

**Keywords** (100, commas, no spaces after them; words already in the name or subtitle count once anywhere, so they aren't repeated):

> checkmate,mate in 1,mate in 2,elo,rating,strategy,board,offline,fork,pin,endgame,learn,training

**Other languages** (`l10n/<locale>.json`): the same fields, translated for search in that language rather than word for word, and `play_short_description`, Google Play's short description (80) in that language (`android/store/listing.py` uses it, or the subtitle where there's none). `testing/parity.js` checks every field's limit in every language.

**Support URL:** https://kingwalk.app/support.html
**Marketing URL:** https://kingwalk.app/
**Privacy policy URL:** https://kingwalk.app/privacy.html

## Screenshots

Six per device, in this order. Each is the real game at the device's size, framed on the brand's deep teal with a caption. They're made from a saved player at Bishop rank (rating about 1110), so the progress card and chart look lived in. Re-run the script after any change to what's on screen and look at the results.

The first three are what App Store search results show, at thumbnail size, so each says what the app does in a few words (since 1.0.7; `funnel-plan.md`, step 2). Slogans and the rest come after.

| # | Caption | Shows |
| --- | --- | --- |
| 1 | Finds your level in minutes | The card at the end of placement: You placed at Bishop |
| 2 | A new puzzle every day | Dark mode, the daily puzzle just solved: a seventh day in a row |
| 3 | Learns what you miss | The coach: what to work on, what the player is strong at, Practise my weak spots |
| 4 | 53,000 real-game puzzles | Solved: confetti, the rating going up, the puzzle's themes |
| 5 | Stuck? Take a hint. | Both hint circles on the board |
| 6 | Pawn to King. Go. | The new-rank celebration on reaching Rook |

The page's clock is fixed to Saturday 21 November 2026 (`SHOT_DATE` in `testing/media.js`), so the daily puzzle and its week look the same whenever the screenshots are made.

**Other languages:** the App Store listing workflow makes each language's set (`screenshots.js --lang <locale>`: the game in that language, with the captions from `l10n/<locale>.json` → `screenshots`) and uploads it to that language's page. They aren't committed; each run keeps them as a workflow artifact for 30 days, to look at.

**A new language:** add `l10n/<locale>.json` with `"from_version"`, the first app version whose build has the language (its `.lproj` folders and `CFBundleLocalizations` in `ios/project.yml`). Until that version is being prepared, the upload skips its page, so the store never lists a language the app doesn't have. The 34 languages added in November 2026 (Arabic, Hebrew, Traditional Chinese, Portugal's Portuguese, Hindi and the other Indian languages, Thai, Turkish, Indonesian, Malay, Vietnamese, and Europe's: see `.github/workflows/store.yml`) go up with 1.0.2, the first build that has them.

**iPhone Duo** (one set, `APP_IPHONE_DUO`): `duo-inner-1`, `duo-table-2`, `duo-inner-3`, `duo-table-5` ("Prop it up. Laptop mode.": a hint on the board on the flat half, the scoreboard on the upright half), `duo-book-4` ("Fold it like a book": the board on the right page), `duo-table-6`. The Duo captions replace shots 5 (propped up) and 4 (held like a book); the other `duo-*` files are there to swap in. If Apple's API refuses the Duo type, the upload skips that set and says so; it can go up by hand.

Ideas for later sets: the widget on a home screen (needs a real device screenshot), Game Center achievements, an iPad landscape shot, the emoji share text in Messages.

## Header and search results (iOS 27 and later)

`header/universal-16x9.png` (5244×2950) fills both the product page header and the search results slot. The icon, the name and the tagline sit in the middle, between two real puzzle boards from the game, tilted. An iPhone's product page shows only part of the picture: about the middle 56% of the width and the top 63% of the height (measured from a phone in December 2026; the first version, with the name at the right, lost half of it there). So the icon, name and tagline stay inside Apple's art safe area for this image (1402×962 at x 1921, y 660), which `header.js` checks, and the boards at the sides may be cut. `header/header-21x9.png` and `header/search-3x2.png` are the same picture cut for each slot, and keep all of the middle. A new header reaches the store with the next version (`creative.py` places it on the version being prepared), or without one by hand: upload it in App Store Connect's Asset Library, submit it for review there, and once it's approved open the live version → Header and Search Results → Browse Assets → Publish. Uploaded by `creative.py` from `creative` in `listing.json`.

## App preview (video)

`previews/iphone-1.mp4`: 886×1920, under 30 seconds, real gameplay at normal speed (a new player's last placement puzzle and the card saying where they placed, then the daily puzzle and its done card), no URL or price on screen, the game filling the whole picture (no window, background, device frame, or title and end cards: App Review turned down 1.0.6 for a framed one) with the captions laid over it, with the sizzle reel's music as a bed (`scripts/sizzle/music.py --bed`). Only screen recordings of the game: Apple accepts nothing else in a preview (guideline 2.3.4), so the sizzle reel and any drawn widget stay out. Made with `node scripts/trailer.js --preview`; re-record it when the game's look changes, and watch it before committing. Placed for iPhone by `creative.py`, on the store workflow when it changes while a version is being prepared, and by `release.py` when it prepares a version. App Store Connect makes the poster frame from the video.

## Game Center

`gamecenter.json` lists the 10 leaderboards (Puzzle Rating, Best Streak, Hardest Solve, Daily Streak and a streak for each rank), 22 achievements (all 1000 points allowed) and 7 challenges (each rank's streak, and Hardest Solve), with names, descriptions and images. `gamecenter.py` turns Game Center on for the app, creates whatever is missing and adds Game Center to the version being prepared. Ids are `kingwalk.<id>`. Achievements and leaderboards can't be deleted, and points can't change, once they're live, so settle them before the first release.

Challenge images are 3840x2160 (Apple turned 1920x1080 down as IMAGE_INCORRECT_DIMENSIONS); the script prints whether Apple accepted each one. The order challenges appear in can't be set through the API.

If the script can't do a step (it says which), do it in App Store Connect → the app → Features → Game Center: add each leaderboard and achievement with the id, name, description and image from `gamecenter.json` and `gamecenter/`, then on the version page under Game Center, turn it on and add them all.

## App Privacy

- **Data used to track you:** none
- **Data linked to you:** none
- **Data not linked to you,** both used for Analytics only:
  - Usage Data → Product Interaction (GoatCounter event counts)
  - Location → Coarse Location (GoatCounter works out the country from the IP address and doesn't store the address)

Game Center and iCloud are Apple's services and aren't declared by the app.

## Pricing and availability

$0.99 (US price tier), all countries and regions. Needs the Paid Apps Agreement, banking and tax forms in App Store Connect → Business. The website stays free.

## App Review notes

Uploaded from `review_notes` in `listing.json` (App Review Information → Notes). They answer, briefly, what App Review asked Spark for on its 1.0 (guideline 2.1, information needed): purpose and audience, how to use it, external services, regions, regulation and third-party material, and a screen recording (the trailer, uploaded as the review attachment from `review_attachment`). They also say what the app adds on iOS beyond the website (App Review checks web-based apps under guideline 4.2, minimum functionality). Keep them short. Set the contact details in App Store Connect by hand. No sign-in is needed, so no demo account.

> King Walk is a single-player chess puzzle game. No account, no login, no in-app purchases, no ads, no user-generated content, no chat.
>
> PURPOSE AND AUDIENCE
> For anyone who wants to get better at chess tactics, from beginners to club players. Each puzzle is a position from a real game where there is one best line. The player's puzzle rating goes up with clean solves and down with misses, and the next puzzles are chosen near that rating, so the difficulty follows the player.
>
> HOW TO USE IT (no setup needed)
> - Launch the app. The first puzzle loads right away: the other side moves first, then it is your turn ("White to play", with the goal, e.g. "Checkmate in 2").
> - Tap a piece, then tap where it goes (or drag it). A wrong move is shown and taken back.
> - Hint circles the piece to move; a second hint circles where it goes. Answer plays the solution.
> - After each puzzle: Next puzzle. The Progress card shows the rating, the rank ladder (Pawn to King), stats and a rating chart.
> - Daily puzzle: one a day, the same for everyone (picked from the date, no server). One puzzle a day, the same for everyone (picked from the date, no server). Hints are allowed; Answer ends it for the day. Solving it on consecutive days builds a daily streak. Afterwards, Share sends a row of coloured squares and the time, with no moves.
> - Rank streaks (under Progress, tap Rank streaks to open them): tap a rank for 15 puzzles that climb through it, with Hint and Answer off; a wrong move ends the run. They don't change the rating, and are the Game Center challenges (Pawn Streak to King Streak, plus Hardest Solve).
> - After each puzzle: Share (iOS share sheet). Menu (top right): Sound, Left-handed layout, Haptics, Daily reminder (off unless the player picks a time; a local notification), puzzle difficulty, Share, Game Center (leaderboards and achievements), Start over, How it works, Credits, Advanced (a save code to move progress to the website), and Support / Privacy / Terms links.
> - Widgets: rank (Home Screen and Lock Screen) and daily puzzle (Home Screen, Lock Screen, StandBy). Control Center control and Siri / Shortcuts action "Play today's puzzle"; long press the app icon for "Today's puzzle".
>
> WHAT THE APP ADDS ON iOS
> Haptic feedback for moves, captures, wrong moves and solves; Game Center leaderboards, 22 achievements and 7 challenges; Home Screen, Lock Screen and StandBy widgets; a Control Center control and a Siri / Shortcuts action; an optional daily reminder (a local notification, scheduled on the device); iCloud sync of progress between the player's devices; the iOS share sheet (an emoji summary of the player's progress with a link to the App Store page); on iPhone Duo, layouts for half open like a laptop (the board on the flat half, progress on the upright half) and like a book (the board on one page, notes on the other), with a left-handed option; light and dark appearance, portrait and landscape. All 53,000 puzzles are bundled, so it plays fully offline.
>
> EXTERNAL SERVICES
> None are needed to play. Optional: Game Center (Apple), iCloud key-value storage (Apple) for syncing progress, and GoatCounter, which receives anonymous event counts (for example, "reached Bishop rank") with no personal data, no identifiers and no cookies. Each puzzle has a link to its page on lichess.org, which opens in Safari.
>
> REGIONS
> The app works the same in every region. The game is in 44 languages (every App Store language), following the device's language.
>
> THIRD-PARTY MATERIAL
> The puzzles come from the Lichess puzzle database, which Lichess released into the public domain (CC0): https://database.lichess.org/#puzzles. The app is not made or endorsed by Lichess and says so in Credits. Chess rules: chess.js (BSD license). Fonts: Fredoka and Nunito (SIL Open Font License). The pieces, icon and artwork are original.
