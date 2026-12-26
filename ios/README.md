# King Walk for iOS

A native app for iPhone and iPad that plays the game offline. It shows the same `index.html` in a web view, served from inside the app, and adds native parts the website can't have. GitHub Actions builds, signs and uploads it to App Store Connect on a macOS runner, so no Mac is needed. The setup follows the Spark app's (tensafefrogs/spark, `ios/`).

## What's here

- `project.yml`: the Xcode project, as an [XcodeGen](https://github.com/yonaskolb/XcodeGen) spec. The `.xcodeproj` is generated and not committed. Two targets: the app and its widget.
- `KingWalk/`: the app's Swift code and asset catalog (app icon, launch color).
  - `GameViewController.swift`: the web view, and the messages the page sends the app. Links open in Safari; JavaScript dialogs appear as iOS alerts; no pinch zoom or text selection.
  - `BundleSchemeHandler.swift`: serves the game's files at `kingwalk://app/`. That gives the page a stable origin for its saves and lets it load the puzzle files with `fetch()`.
  - `SaveStore.swift`: keeps a copy of the save in the app's own storage and in iCloud (see below). Also sends copy-to-clipboard through the app.
  - `Haptics.swift`, `GameCenter.swift`, `WidgetData.swift`, `Reminders.swift`, `Shortcuts.swift`: the native parts below.
  - `KingWalkApp.swift`: the app, and where requests to open the daily puzzle come in (a link from a widget, a quick action, a reminder).
- `KingWalkWidget/`: the widget extension (SwiftUI, WidgetKit).
- `Shared/Progress.swift`: the progress the widgets show, the daily puzzle's calendar, and `Launch` (a request to open part of the game), shared by both targets. `Shared/Intents.swift`: the "Play today's puzzle" action, used by Siri, Shortcuts and the Control Center control.
- `scripts/prepare-web.sh`: copies the game into `KingWalk/web/` (not committed) and writes its `config.js` from the `GOATCOUNTER_URL`, `SITE_URL` and `APP_STORE_ID` variables.
- `scripts/upload.sh`: archives the app, checks its entitlements, and uploads it to App Store Connect.
- `scripts/art.js`: makes the app icon (light, dark and tinted), the widget's piece images and the Game Center achievement images from `brand/`.
- `store/`: the App Store listing, screenshots, header art, app preview, Game Center setup and the scripts that upload them. See `store/listing.md`.
- `release.json`: what the App Store release workflow should do (below). `store/launch.md`: the launch checklist and post drafts.
- `../.github/workflows/`: `ios.yml` (build, upload), `release.yml` (release from `release.json`), `store.yml` (listing, screenshots, Game Center), `test.yml` (plays puzzles in a browser on every push).

The app always bundles the game as it is on the branch being built. To ship a game change to iOS, push it to `main` and make a new build. The website is the repo root on GitHub Pages; the `ios/` folder rides along there but nothing links to it.

## What the app adds to the game

The page talks to the app through `window.webkit.messageHandlers.kingwalk`; the app tells the page what it offers in `window.kingWalkApp` (read as `APP` in `index.html`). On the web none of this runs.

- **Haptics** (`Haptics.swift`): a tick when you pick up a piece and as you drag it over squares it can go to, a click when it lands (firmer for a capture), a soft tap for the other side's move, an error buzz for a wrong move, a success for a solve, and a short drumroll for a new rank. Menu → Haptics turns them off. On the website, Android browsers get the same moments as simple vibrations.
- **Game Center** (`GameCenter.swift`): signs in at launch (iOS shows the banner or sign-in sheet when it decides to), then submits scores to ten leaderboards (puzzle rating, best streak, hardest solve, daily streak, and one per rank streak) and unlocks 22 achievements (first solve, solved 50/250/1000, streaks of 5/10/20, daily puzzles 3/7/30 days in a row, each rank, clearing each rank streak, and solving a puzzle rated 300+ above you). Together they use all of Game Center's 1,000 points, so a new achievement needs points taken from an existing one before that one goes live. Seven challenges let friends compete: a streak for each rank (15 puzzles climbing through it, no hints, one miss ends it) and Hardest Solve. Menu → Game Center opens the dashboard. On launch the page reports what an existing save has already earned. Leaderboards and achievements are set up in App Store Connect by `store/gamecenter.py`.
- **Widget** (`KingWalkWidget/`): home screen (small, medium) and Lock Screen (circular, rectangular, inline). Shows the rank with its piece, the rating, progress to the next rank, and on the medium size the rating chart and stats. The page sends the numbers after each puzzle; the app saves them in a keychain item it shares with the widget (`SharedStore` in `Shared/Progress.swift`) and refreshes the widget. Not an app group: Xcode can't set those up when it signs with an App Store Connect API key, as the GitHub build does.
- **Daily puzzle widget**: small (also the StandBy one), medium and large, and Lock Screen circular, rectangular and inline. The medium and large sizes show the day's position itself (the page sends today's and the next six days' boards with the widget data, `dailyBoards` in `index.html`, so the widget has them past midnight with the app closed), seen from the side to play, with the opponent's last move, whose turn and the goal; solved, the board dims and the status line has the check (one check per widget). The small size shows a 3 × 3 close-up around `focus` (for a checkmate, the king to be mated; otherwise the opponent's last move) with the number on its top edge, the gold play button or the green check on its bottom edge, and the goal on the bottom margin, and no status sentence, which doesn't fit that size in many languages; the board is drawn left to right in every language, as in the game; in StandBy, which has no container background, it keeps the big plain number. Today's puzzle number and day, done or waiting, and the daily streak. The rank widget also shows a check or a dot for today's puzzle. Both refresh themselves at midnight, and tapping either while today's puzzle waits opens it (`kingwalkgame://daily`).
- **Control Center** (iOS 18 and later): a "Daily puzzle" control (also for the Lock Screen and the Action button) that opens today's puzzle.
- **Siri and Shortcuts** (`Shortcuts.swift`, `Shared/Intents.swift`): "Play today's King Walk puzzle", with no setup.
- **Quick action**: long press the app icon for "Today's puzzle".
- **Daily reminder** (`Reminders.swift`): off until the player picks a time in Menu → Daily reminder. A local notification at that hour, skipped on days the puzzle is already solved; with a streak going it says so. The page schedules the next week each time something changes; tapping one opens today's puzzle. Nothing goes through a server.
- **iCloud saves** (`SaveStore.swift`): the save is copied to iCloud key-value storage, and on launch the newer copy wins, so progress carries over between the player's iPhone and iPad.
- **Share sheet**: the Share button under the board after each puzzle (and Menu → Share) opens the iOS share sheet with an emoji summary: rank, rating, the last ten puzzles and the streak, linking to the App Store page (`APP_STORE_ID`), or the website until that is set. The daily puzzle's share links the website's daily instead (free, so whoever taps it can play the same puzzle). On the web, Share uses the browser's share sheet or copies the text, linking to the website. After the daily puzzle, Share sends its result instead: a coloured square per move (first try, hint, wrong try, shown), the time and the daily streak, with no moves, so it spoils nothing (text only, like Wordle's). Every 7 days in a row earns a streak freeze (up to 2); a skipped day uses one and the streak carries on. The widgets count them too.
- **iPhone Duo**: built with Xcode 27.1, the app fills the inner screen and reports the fold to the page. Propped up like a laptop, the board and its buttons lie on the flat half and the status and progress stand up on the other. Held like a book, the board, its buttons, the ladder and stats are on one page and the rating chart and the notes on how ranks work on the other. The board is on the right (the flat half's right side, or the right page), or on the left with Menu → Left-handed layout, which also decides its side with a phone held sideways. The app also turns to landscape on iPhone.
- **Rating prompt**: right after a clean solve, once the player has solved 20 puzzles, at most every 4 months, never right after a rank-up. iOS decides whether it actually shows.
- **Sound**: short effects, mixed with the player's music, quiet when the ring switch is on silent (the "ambient" audio session, in the app and the page). The game's own Sound switch turns them off.
- Light and dark mode follow the system, and the layout uses the whole screen around the notch and home indicator.

## One-time setup (in your Apple and GitHub accounts)

Below, `BUNDLE_ID` is your app's bundle ID (for this game's own release, the value of the `BUNDLE_ID` Actions variable).

1. **Register the App IDs.** In developer.apple.com → Certificates, IDs & Profiles → Identifiers:
   - **The app:** **+** → App IDs → App, Bundle ID (Explicit) `BUNDLE_ID`. Capabilities: **iCloud** (key-value storage is enough; CloudKit isn't needed) and **Game Center** (on by default).
   - **The widget:** **+** → App IDs → App, Bundle ID `BUNDLE_ID.widget`. No capabilities needed.
   Xcode's automatic signing can register these itself during the upload, but doing it by hand first avoids a failed first build. No app group is needed.
2. **Create the app record.** In App Store Connect → Apps, click **+** → New App: Platform iOS, Name **King Walk: Chess Puzzles**, Primary language English (U.S.), Bundle ID `BUNDLE_ID`, SKU `king-walk`. The name under the icon on the home screen is "King Walk". Note the app's **Apple ID** (App Information → General): it's `APP_STORE_ID` below.
3. **TestFlight group.** In the app's TestFlight tab, add an internal group called **Internal** and add yourself. (`release.json` gives new builds to it.)
4. **API key.** App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → generate a key with the **Admin** role (needed so the build can create its own signing certificate), download the `.p8` (only once), and note the Key ID and Issuer ID. An existing team key works too (keys belong to the team, not an app).
5. **Secrets and variables** in GitHub → the repo → Settings → Secrets and variables → Actions. Nothing here is in the code, so a copy of the repo uses its own.

   | Secret | Value |
   | --- | --- |
   | `ASC_KEY_ID` | The key's Key ID |
   | `ASC_ISSUER_ID` | The Issuer ID shown above the keys list |
   | `ASC_KEY_P8` | The whole contents of the `.p8` file, including the BEGIN and END lines |
   | `APPLE_TEAM_ID` | Your Team ID (developer.apple.com → Account → Membership details) |

   | Variable | Value |
   | --- | --- |
   | `BUNDLE_ID` | The app's bundle ID (the widget's is this plus `.widget`). Required for uploads and the store scripts; simulator builds use `com.example.kingwalk` |
   | `SITE_URL` | The website, for the app's Share link and its Support/Privacy/Terms links |
   | `APP_STORE_ID` | The app's Apple ID from step 2, so the app's Share link goes to its App Store page (until it's set, Share links to the website) |
   | `GOATCOUNTER_URL` | Optional: your GoatCounter count URL, for anonymous stats from the website and the app |

6. **Website:** Settings → Pages → Build and deployment → Source: **GitHub Actions**, so `.github/workflows/pages.yml` publishes the site with `config.js` written from the variables.
7. **Run the first build:** edit `note` in `ios/release.json` and push to `main` (or Actions → App Store release → Run workflow). It builds with Xcode 27.1 (for iPhone Duo), uploads, waits for processing and gives the build to the Internal group. Then Actions → App Store listing → Run workflow uploads the listing, screenshots and Game Center setup (it also runs by itself when those files change).
8. **By hand in App Store Connect** (Apple's API doesn't cover these): App Privacy answers, price (Free) and availability, the App Review contact details. See `store/listing.md`.

If the upload stops with "The signed app is missing: …", the App ID lacks that capability: turn it on as in step 1 and run it again. If it fails at archiving with a signing error, try `ARCHIVE_SIGNING=automatic` (an Actions variable passed to `upload.sh`, see the script).

## Making a build by hand

GitHub → Actions → **iOS app** → Run workflow (branch `main`, "Upload to TestFlight" checked; "Build with Xcode 27.1" on, for iPhone Duo). About 10 minutes, then 5 to 15 for Apple to process it. Build numbers are the UTC date and time, so each upload is higher than the last. To release a new version, change `version` in `ios/release.json` (or `MARKETING_VERSION` in `project.yml`).

Pushes to `main` that change the app or `index.html` also run a simulator build without signing (with Xcode 26, so without the fold code), to check that the app still compiles. To check the fold code compiles, run the iOS app workflow by hand with Upload off and Xcode 27.1 on.

## Releasing from the repo

`ios/release.json` drives releases, so anyone with push access (or Claude) can ship without clicking through App Store Connect. When it changes on `main`, the **App Store release** workflow does what it says, then writes `ios/store/status.md` (versions, App Review state, recent builds, TestFlight groups) and adds it to the `status` branch (`python3 scripts/status.py fetch` puts it in place; it's not on `main`, which takes only commits whose tests passed first). Every 6 hours it refreshes the status. It does nothing until the secrets are set. The same runs write `ios/store/appstats.md` (`store/appstats.py`): impressions, product page views, downloads and sessions from Apple's analytics reports (the first run asks Apple for them; they start a day or two later), and units and proceeds from Sales and Trends once the `ASC_VENDOR_NUMBER` variable is set (Payments and Financial Reports, top left).

```json
{
  "version": "1.0",
  "xcode27": true,
  "build": true,
  "testflight": {"groups": ["Internal"], "whats_new": "What testers should try"},
  "app_store": {"submit": true, "release": "manual", "whats_new": "What's new (not allowed on 1.0)", "replace_in_review": false},
  "release_now": false
}
```

- `version`: the App Store version. A new number creates that version in App Store Connect.
- `build`: build the app from `main` and upload it as this version. `false` uses the newest processed build already uploaded for it.
- `xcode27`: build with Xcode 27.1 on GitHub's `xcode-27` machines (default). Needed for iPhone Duo: built with an older SDK, the app runs in a phone-sized frame on the inner screen and doesn't hear about the fold.
- `testflight`: give the build to these TestFlight groups, with "What to Test" (how to write it, and What's New: `CLAUDE.md`, "Release notes"). A group is a name (made in App Store Connect), or `{"name": "Friends", "public_link": true}`: an external group this creates if it's missing, with a public invite link, which `store/status.md` then shows. External groups need Apple's beta review, which this submits; it also needs Test Information (a feedback email and a review contact), set once in App Store Connect → TestFlight → Test Information, and the run says if it's missing. `null` skips TestFlight.
- `app_store`: attach the build to the version, upload the listing and screenshots, and with `submit` send it to App Review. `release`: `manual` (release it yourself, or with `release_now`) or `after_approval`. `null` skips the App Store. Only one version can be in review at a time; while another is, this step waits and the 6-hourly run does it later.
- `release_now`: release a version that's approved and waiting for a manual release.
- `whats_new` under `app_store` can be one text or one per App Store language (`{"en-US": "…", "de-DE": "…"}`; `"es"` covers `es-ES` and `es-MX`, `"pt"` covers `pt-BR` and `pt-PT`, `"zh"` is Simplified only (give Traditional its own `"zh-Hant"`), and a language without one gets the English).

Any change to the file runs it again; change `note` to re-run with the same settings. Don't submit to App Review or release without the owner's go-ahead for that version.

**A TestFlight build of the next version while release.json is busy** (a version queued for the App Store, say): put the version and its `testflight` settings in `ios/beta.json` (`version`, `xcode27`, `testflight` as above), push, then Actions → **App Store release** → Run workflow with "Build ios/beta.json's version for TestFlight only" checked. It builds `main` as that version and gives it to the groups; it never touches the App Store, so whatever release.json is waiting to do still happens (the 6-hourly run submits the newest build of release.json's version, not this one). Each upload expires older builds of the same version only, so the newest build of every version stays (an expired build can't be submitted). Keep beta.json's version ahead of release.json's, or a preview build becomes the newest build of the version being submitted.

**A submission takes the newest build at that moment.** A queued version goes to review as soon as the version ahead of it is released, with whatever build is newest then; a change pushed a few minutes later misses it (1.0.3 went in without the daily share change, which then waited for 1.0.4). After each submission, compare the build in review (`store/status.md`) with what's on `main` and move anything newer to "Next app version" in `CHANGELOG.md`. Before a release you want everything in, push all of it first and wait for the build before the version ahead is released.

To submit 1.0 for review once TestFlight looks good:

```json
"app_store": {"submit": true, "release": "manual"}
```

Not possible through Apple's API, so still done in App Store Connect: reading and answering App Review's messages, App Privacy answers, and agreements.

### Going free

The app can sell a one-time unlock (`KingWalk/Store.swift`; the screen is `offerUnlock` in `index.html`), but only in a build made with `first_free_build` in `release.json` (or `beta.json`). Without it nothing is locked or sold, so the code can sit on `main` while the app has a price. To switch, each step with the owner's go-ahead:

1. **Make the product** in App Store Connect (the app → In-App Purchases): non-consumable, product ID `<bundle ID>.unlock`, $4.99, Family Sharing on, with a name, description and review screenshot. The first one goes to review together with an app version: add it to the version's page.
2. **Test it on TestFlight:** put `first_free_build` and the new version in `beta.json`. TestFlight and App Review run in Apple's sandbox, where the original version is always "1.0", so everyone there sees the locked app and buys without paying. That means TestFlight can't show that earlier buyers keep everything; `testing/UnlockCases.swift` checks that rule.
3. **Choose `first_free_build`:** a build number (`yyMMddHHmm`, as text) higher than every build that was sold for a price and no higher than the first free one. Anyone whose first download was an older build keeps everything. Never change it afterwards.
4. **Change the words that say what it costs,** in every language: the listing (`store/listing.json`, `store/l10n/`, `android/store/listing.json`), the promotional text, screenshot captions that show paid features, `press/index.html` ("$0.99", "no in-app purchases"), the support page, and the review notes (what is locked and where Restore purchase is).
5. **Submit the version with a manual release. Once it's approved, set the price to Free and then release it.** In that order, someone who downloads in between gets the old build, unlocked, for free; the other way round, someone would pay for an app that then asks for more.

Android follows about four weeks later, once the iOS numbers are in, because Google Play never lets a free app cost money again: `android/README.md`, "Going free".

### Things that have gone wrong (and what to do instead)

- **Emoji in What's New or What to Test.** App Store Connect refuses them as `INVALID_TEXT` and the run failed after the build (three times). `ios/store/release_config.py` now checks release.json and beta.json on every push (the Test workflow, through parity.js), naming each character; release.py reads them only through it.
- **A push to `release.json` always runs a release.** With `"build": true` it builds again (about 10 minutes). After a failed run whose build uploaded fine, set `"build": false` to reuse it.
- **Cancelling a run doesn't take back what it already did.** A submission happens within seconds of its step starting; a cancel came too late once. To hold a version, change `release.json` first (rename `app_store`, or `"submit": false`) and push, then look at `store/status.md` or the run's log for what actually happened.
- **Swapping the build of a version in review** works only with the same version number: set `"replace_in_review": true` and the same `version`. A new number waits behind the version in review.
- **New languages.** Adding a language's name and subtitle makes App Store Connect add an empty page for it to the version being prepared; `upload_listing.py` reads the version's pages after that and fills them in (they were once left empty, and App Review refused the version for missing descriptions and keywords). Languages wait for the first version whose build has them (`"from_version"` in `store/l10n/<locale>.json`); App Store Connect uses region codes for some (`ta-IN`, `bn-BD`, `no` for Norwegian).
- **Screenshots still processing.** Right after the listing upload, App Store Connect refuses the submission until the new screenshots are processed; `submit_for_review` waits and retries (up to 15 minutes). Localized screenshots can only be added while the version is editable; a language without its own shows the English ones.
- **Two workflows at once.** The App Store listing workflow (`store.yml`) and this one both edit App Store Connect. Let a listing run finish before pushing a release.
- **Resubmitting after a rejection.** The API refused to resubmit 1.0.6 after App Review turned it down (its submission is then `UNRESOLVED_ISSUES`): "Version is not ready to be submitted yet" for 40 minutes, with the fix in place, while the **Resubmit to App Review** button in App Store Connect took it at once. Now a release run gets the version ready (build, listing, What's New, preview) and stops with a warning saying to resubmit by hand; read App Review's message there first.
- **Shipping a fix without what else is on `main`.** Make a branch from the commit the last build came from (the release run's commit), add only the fix (and any release tool fixes), set `release.json` there, push the branch, and start the App Store release workflow on that branch (Actions → App Store release → Run workflow, or the API with `ref`). The build is made from the branch. 1.0.2's third build was made this way (`release-1.0.2`).
- **Reading a run's log.** Logs are long; the useful lines start with `App Store:`, `TestFlight:`, `Language`, `Screenshots:` and API errors (`failed with 409`, then `"code"` and `"detail"`). `store/status.md` is rewritten at the end of every run (on the `status` branch: `python3 scripts/status.py fetch`).

## Working on a Mac (optional)

```
brew install xcodegen
ios/scripts/prepare-web.sh && (cd ios && xcodegen generate) && open ios/KingWalk.xcodeproj
```

Run `prepare-web.sh` again after changing the game. To run it on a phone, set your team in the targets' Signing settings and `KW_BUNDLE_ID` (project build settings) to your bundle ID.
