# King Walk

A chess puzzle game that adapts to the player, free on the web. It has 53,000 puzzles from real games. Solve puzzles and your puzzle rating goes up and the puzzles get harder. Miss them and the puzzles get easier.

It is a static web page with no server and no accounts. Progress is saved in the browser. It works with a mouse or a touchscreen, can be installed to a phone or tablet home screen, and keeps working offline for puzzle levels it has already loaded. It counts a few anonymous events (see Stats below).

There is also an iOS app for iPhone and iPad (`ios/`), which plays the same page offline and adds haptics, Game Center, iCloud sync, widgets (rank and daily puzzle, including StandBy and the Lock Screen), a Control Center button, a Siri and Shortcuts action, a Home Screen quick action and an optional daily reminder. See `ios/README.md`.

Every day there's a daily puzzle, the same for everyone, picked from the date with no server (`dailyPuzzle` in `index.html`). What's planned next is in `ROADMAP.md`, what changed in each release in `CHANGELOG.md`, and how the 44 languages work in `LANGUAGES.md`.

The name comes from chess: a king walk is when a king marches up the board to help win the game. The best-known example is Short vs. Timman, Tilburg 1991. In this game you start at Pawn rank and work your way up to King.

## How it works

- **Puzzle rating.** Each player has a puzzle rating and each puzzle has a rating. A clean solve (no mistakes, no hints) raises the player's rating. A miss lowers it. The size of the change follows the Elo formula, so beating a hard puzzle is worth more than beating an easy one. The rating moves faster during the first 30 puzzles so it finds the player's level quickly.
- **Puzzle choice.** The game picks a puzzle the player has not seen, rated about 50 points below the player. By the rating formula that is a success rate of a little over half, and in practice somewhat more, because the game shows the goal of each puzzle. The "Easier" and "Harder" settings shift the target to 300 below or 100 above.
- **What the number means.** Puzzle ratings come from Lichess, where they are set by how real players did on each puzzle. The player's number is on that same puzzle scale. It measures puzzle solving, not game play, and it usually reads higher than a rating earned by playing games. Treat it as a way to track progress, not as an official Elo rating. Each puzzle links to its page on Lichess at the bottom of the progress card.
- **Hints.** On each move, the first hint lights up the piece to move and the second draws an arrow to where it goes. After two wrong tries on a move the next hint comes up by itself. A puzzle solved with a hint counts as half a solve.
- **Second tries.** A missed puzzle comes back once, about 30 new puzzles later, as practice. New puzzles come first; practice puzzles do not change the rating.
- **Ranks.** Pawn (below 700), Knight (700), Bishop (1000), Rook (1300), Queen (1600), King (1900).
- **Starting over.** "Start over" in the menu erases progress and begins again at 600.
- **Moving progress.** "Advanced" in the menu copies a save code to the clipboard; "Paste save code" on the other device loads it.

## Run it

The page loads puzzle files with `fetch`, so it needs to be served over HTTP. Opening `index.html` straight from disk will not work.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. To publish it, turn on GitHub Pages for the repository.

The live copy is at https://kingwalk.app/ (it used to be at geoffstearns.com/king-walk/, which forwards there). The social preview tags in `index.html` use relative addresses; the website build makes them absolute from `SITE_URL` (below), as link previews need.

## Test it

```
node testing/smoke.js
```

Plays puzzles in a browser (Playwright) on the web and in a simulated iOS app: tap and keyboard play, a rank streak, the foldable and sideways layouts. `node testing/layout.js` checks the layout at every supported screen size (phones, iPad, desktop, iPhone Duo) in several languages with every overlay open. `node testing/unit.js` checks the rules one at a time: the rating, damaged saves, save codes, streak puzzles, awards, and that every language has every string. GitHub runs both on every push.

## Stats

The game sends anonymous events to GoatCounter: no cookies, no identifiers, nothing linked to a person. `testing/STATS.md` lists them: `start`, `platform/<device>`, `lang/<code>`, `lang-wanted/<code>`, `lang-chosen/<tag>`, `played/<n>`, `hint/1`, `hint/2`, `hint/auto/<n>`, `answer`, `save/unread`, `review/up/<step>`, `review/same/<step>`, `review/reset/<step>`, `review/learned/<step>`, `rank/<name>`, `placed/<rank>`, `back/<days>`, `mode/<difficulty>`, `share`, `share/daily`, `share/award`, `share/placed`, `award/<id>`, `run/start/<rank>`, `run/end/<rank>/<n>`, `run/cleared/<rank>`, `run/quit/<rank>`, `coach/ready`, `coach/open`, `coach/practice`, `coach/practice-done/<n>`, `coach/practice-quit`, `coach/choice/<coached|any>`, `coach/holdback`, `coach-back/<days>`, `daily/start`, `daily/start/new-player`, `daily/resume`, `daily/later`, `daily/continue`, `daily/pause`, `daily/solved`, `daily/missed`, `daily/missed/tried`, `daily/missed/untried`, `daily/streak/<n>`, `daily/freeze-earned`, `daily/done-card`, `daily/practice`, `daily/freeze-used`, `link/daily`, `open/daily`, `tip/closed`, `promo/<where>/shown`, `promo/<where>/tap`, `promo/bar/close`, `inapp/shown/<app>`, `inapp/open/<app>`, `inapp/close`, `promo/foot/close`, `remind/<hour>`, `remind/off`, `remind/offered`, `remind/offer-yes`, `fold/table`, `fold/book`, `lefty-on`, `lefty-off`, `gamecenter`, `rate-ask/<when>`, `sound-off`, `sound/restart`, `haptics-off`, `reset`, `save-code/copy`, `save-code/load`, `icloud/newer`, `store/shown/<where>`, `store/buy`, `store/bought`, `store/failed`, `store/restored`. The privacy policy is `privacy.html`.

## Your own copy

Nothing in the code points at the owner's accounts. Accounts and IDs come from GitHub Actions variables and secrets (Settings → Secrets and variables → Actions), so a copy of this repo builds and runs as its own game and sends nothing anywhere until you set your own:

| Variable | What it's for | Example |
| --- | --- | --- |
| `GOATCOUNTER_URL` | Anonymous stats (optional; none are sent without it) | `https://example.goatcounter.com/count` |
| `SITE_URL` | Where the website lives: the app's Share link and its Support, Privacy and Terms links | `https://example.github.io/king-walk/` |
| `BUNDLE_ID` | The iOS app's bundle ID (the widget gets `.widget` on the end) | `com.example.kingwalk` |
| `APP_STORE_ID` | The app's Apple ID in App Store Connect, so the app's Share link goes to its App Store page (optional) | `1234567890` |

The iOS secrets (`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`) are in `ios/README.md`. The website deploys through `.github/workflows/pages.yml`, which writes `config.js` from the variables: set Settings → Pages → Source to **GitHub Actions**. To run it somewhere else, fill in `config.js` by hand.

## Install it

- **iPhone or iPad:** get the app (`ios/`), or open the site in Safari, tap Share, then "Add to Home Screen".
- **Android:** get the app (`android/`, once it's on Google Play), or use "Install app" in Chrome's menu.
- **Desktop Chrome or Edge:** use "Install app" in the browser menu.

## Files

- `index.html` - the whole game: markup, styles and code.
- `chess.js` - the chess rules library (see credits).
- `p/400/` to `p/2400/` - the puzzles, one folder per 100-point rating band, cut into chunks of 300 (`p/600/0.txt`, `1.txt`…) so a player downloads only a few; `scripts/puzzles.py` makes them and writes their list into `index.html`. Each line is tab-separated: puzzle id, position (FEN), solution moves, rating, themes. The first move in the solution is the opponent's move that sets up the puzzle.
- `manifest.webmanifest`, `sw.js`, `icons/` - home screen install and offline support.
- `fonts/` - the typefaces, bundled so the game makes no outside requests: Fredoka and Nunito (with their accented, Cyrillic and Vietnamese letters), Rubik for Hebrew, Baloo Bhaijaan 2 for Arabic, the Baloo 2 family for India's scripts, M PLUS Rounded 1c for Greek and Mitr for Thai (each loaded only when the page shows that script).
- `lang/` - the translations, one file per language (`de.js`) or regional variant (`pt-PT.js`); a player downloads only their own.
- `og.png` - the preview image shown when the link is shared.
- `brand/` - logo, icon, colors and the chess piece set. See `brand/README.md`. `scripts/icon.js` draws the icon, logos, favicon and website icons.
- `privacy.html`, `terms.html`, `support.html` - the policy and support pages (linked from the menu and the App Store). `404.html` is the page for a mistyped address.
- `ios/` - the iOS app, its App Store listing and the release tooling. See `ios/README.md`.
- `press/` - the press kit page, at /press/ (linked from the menu, beside Support, Privacy and Terms; also from the support, privacy and terms pages and listed in the sitemap the website build writes).
- `testing/` - the browser test and the stats notes.

## License

The code is released under the MIT license (see `LICENSE`). The King Walk name, logo and icon, the chess pieces and the other artwork (`brand/`, `icons/`, `og.png`, the store and press images and videos) are not: they are all rights reserved, so a copy of the code must use its own name and art. Press may use them to write about King Walk. Versions published before 15 November 2026 included them under MIT.

Parts made by others keep their own licenses:

- **Puzzles:** the [Lichess puzzle database](https://database.lichess.org/#puzzles), released by Lichess into the public domain (CC0). The puzzles here are a sample of that set: 3,000 per rating band from 400 to 1999 and 1,000 per band from 2000 to 2499, limited to well-tested, well-liked puzzles. This game is not made or endorsed by Lichess. Lichess is a free, donation-funded chess site: https://lichess.org
- **Chess rules:** [chess.js](https://github.com/jhlywa/chess.js) version 0.10.3 by Jeff Hlywa, BSD 2-Clause license. The license text is at the top of `chess.js`.
- **Fonts:** [Fredoka](https://fonts.google.com/specimen/Fredoka), [Nunito](https://fonts.google.com/specimen/Nunito), [Rubik](https://fonts.google.com/specimen/Rubik) (Hebrew), [Baloo Bhaijaan 2](https://fonts.google.com/specimen/Baloo+Bhaijaan+2) (Arabic) and its [Baloo 2](https://fonts.google.com/specimen/Baloo+2) sisters (India's scripts), [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c) (Greek), [Mitr](https://fonts.google.com/specimen/Mitr) (Thai), SIL Open Font License. The license files are in `fonts/`.
