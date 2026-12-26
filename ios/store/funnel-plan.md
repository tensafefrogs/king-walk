# App Store funnel plan

Written 8 December 2026. Goal: more of the people who see King Walk on the App Store download it. The plan is ordered by how much each step is likely to move the numbers for the work it takes. Steps marked **(owner)** need a decision or a click in App Store Connect; the rest can be done in the repo.

## Where the funnel stands

From `appstats.md` (Apple's analytics, 24 November to 6 December; they count only people who share analytics, so all of them run low):

| Step | King Walk | Typical (see Sources) |
| --- | --- | --- |
| Impressions (seen in search, browse, charts) | 4,111 | |
| Product page views | 68, **1.7%** of impressions | 6 to 12% |
| Downloads | not visible yet (sales report needs `ASC_VENDOR_NUMBER`); the owner counted 3 sales | page view to download: about 5 to 9% for games, lower for board games |

The biggest gap is the first step: people see the search result and don't tap it. In search results a person sees only the icon, name, subtitle, rating, the price button and the first three screenshots, so that is what has to change first. The product page itself can't be judged until more people reach it.

Three things in that search card work against King Walk today:

1. **The price button.** It says **$0.99** where every chess puzzle app around it says **Get**. Chess.com and Lichess are free; the paid puzzle apps (Chess Hub, Chess Puzzles: Offline Tactics) are free to download and sell Pro inside. A price in search results asks for a decision before the person has seen anything, and paid apps show up only in the Paid charts.
2. **No ratings.** The rating prompt waits for 20 solved puzzles (`index.html`, the store's rating prompt), and most App Store players stop before that, so the card shows no stars.
3. **Words spent twice.** The subtitle "Chess puzzles that fight back" repeats "chess puzzles" from the name. Apple searches the name, subtitle and keyword field; words in the subtitle should be new ones (tactics, trainer, daily).

## What has changed in 2025 and 2026

- **Screenshots matter more for search.** Since iOS 26, Apple makes App Store Tags from the description, category and screenshots with a language model (reviewed by people; developers pick which ones apply). Whether screenshot captions also count as search keywords is disputed: some ASO firms say yes, Apple's documentation still names only the name, subtitle, keywords and category. Plain, searchable words in the first captions ("daily chess puzzle", "tactics trainer") cost nothing and may help either way.
- **Asset Library and custom product pages.** Since June 2026 one Asset Library holds screenshots and previews for the product page, custom product pages and In-App Events (`creative.py` already uses it). Custom product pages (up to 70) let each link (Reddit, the website, Product Hunt) open a page made for that audience; about a quarter of games use them.
- **Featuring nominations.** Any developer can nominate an app or an update for featuring in App Store Connect, at least two weeks ahead and up to three months; an In-App Event can go with the nomination.
- **Free to download wins in this genre.** Subscription and unlock data from 2026 (RevenueCat, Adapty) shows asking for money early converts more of the people who stay, but those studies are about apps that are free to download and charge inside. No source compares paid up front against free with a one-time unlock for games; developers who switched report more downloads, with no hard numbers.
- **Apple Ads taps are cheaper.** Extra search-result ad slots came to the US in March 2026, and cost per tap fell 4 to 6%; the US median is about $1.60 to $1.90, much less elsewhere.

## The plan

### 1. Measure it properly (this week)

- **(owner)** Set the `ASC_VENDOR_NUMBER` Actions variable (App Store Connect > Payments and Financial Reports, the number at the top left). `appstats.md` then shows every purchase and its proceeds, not only the people who share analytics.
- **(owner)** In App Store Connect > Analytics, look at **Sources** (Search, Browse, Web referrer, App referrer) and **Peer group benchmarks** for Board games. This shows whether the 4,000 impressions come from search (fixable with words) or browse (fixable with the icon and screenshots), and what similar apps manage.
- Add the page-view rate and the download rate to `appstats.py`'s table, so each change below can be read against the week before.

### 2. Make the search card say more (next release, a few hours)

**Done for 1.0.7 (14 December):** subtitle "Daily tactics trainer & coach", new keywords, the first three screenshots below (placement, the daily, the coach) with six in all, a plain first line in the description, and promotional text that makes the one price a reason to buy, in every language and on Google Play. They go live with 1.0.7 (the promotional text as soon as the listing workflow runs). Compare page views per impression in `appstats.md` for the weeks either side.


- **Subtitle:** new words instead of repeated ones. Candidates: "Daily tactics trainer", "Tactics trainer, daily puzzle", "Daily puzzle and tactics coach". The slogan "fight back" moves to the first screenshot.
- **Keyword field:** drop words already in the name or subtitle (they count once anywhere), and add what people search for: "mate in 1", "chess tactics", "chess training", "chess coach", "brain", "learn chess".
- **First three screenshots** are what shows in search, at thumbnail size. Each needs one big idea in a few words and a board you can read:
  1. "A chess puzzle that finds your level", showing the placement card ("You placed at Bishop").
  2. "A new puzzle every day", the daily with its week of checks.
  3. "Learns what you miss", the coach card with weak areas.
  The current first caption is a slogan; the new ones say what the app does. The rank climb and hints move to 4 and 5. Regenerate in every language (`node ios/store/screenshots.js`) and the press kit, as usual.
- **Icon:** no change yet; test it with Product Page Optimization once traffic allows (step 6).

### 3. Get ratings sooner (next release, an hour)

**Done for 1.0.7:** the prompt also comes after placement (on a clean last solve) and after a solved daily, each once its card has closed; events `rate-ask/placed`, `rate-ask/daily`, `rate-ask/solved`.


- Ask for a rating after the first daily puzzle solved without the answer, or after placement, as well as after 20 solves; keep Apple's limit (three prompts a year) and only right after a success. Track `review/asked/<when>` to see which moment works.
- **(owner)** Ask TestFlight testers and friends who bought the app to leave a rating; a handful of five-star ratings changes the search card more than anything else here.

### 4. Decide the price model **(owner, the biggest lever)**

**Decided 26 December 2026:** A, at $4.99, with no daily limit: the unlock opens the coach, rank streaks, widgets and the Control Center button. The steps are "Going free" in `ios/README.md`.


Options, best guess first:

- **A. Free to download, one-time unlock ($2.99 to $4.99).** Free: the daily puzzle, placement and a few puzzles a day. Unlock: unlimited puzzles, the coach and practice, rank streaks. The search card says **Get**; the app can join the free charts; the website stays free as it is. Existing buyers keep everything (the receipt's original app version says they paid). Work: StoreKit 2 on iOS and Play Billing on Android, a paywall screen, restore purchases, App Review notes; about a week. Most competitors do this.
- **B. Free to download, free trial, then the unlock.** As A, with a 7-day full trial instead of a daily limit. Trials convert better than limits in most 2026 data, but are more work to explain on screen.
- **C. Stay at $0.99.** Steps 2, 3 and 5 still help, but the price button stays.

This changes what the app is for players, so it's the owner's call. If A or B, the Android app should match before its production launch (Google Play closed test now).

### 5. Free promotion Apple offers (alongside, an hour each)

- **(owner)** **Featuring nomination** for the next update (App Store Connect > Featuring Nominations), at least two weeks before it ships, three months for wider consideration. Lead with what's new: the coach and practice, spaced repetition, the daily.
- **In-App Event:** a "Puzzle week" or a monthly challenge, built on the daily puzzle. Events show in search results and on the product page, and can go with the nomination.
- **Custom product pages:** one for Reddit and chess communities ("Free daily chess puzzle, no account"), one for the website's banner. Point each link at its page, then compare their rates in Analytics.

### 6. Test and pay for traffic (once steps 2 to 4 are in)

- **Product Page Optimization:** Apple's A/B test of the icon, screenshots and preview against the default. At about 300 impressions a day a test needs weeks to show a difference, so test one big change at a time (the first screenshot, then the icon).
- **Apple Ads:** a small search campaign ($5 to $10 a day) on exact terms (chess puzzles, chess tactics, daily chess puzzle) once the page converts. Start in cheaper countries the app is localized for to learn which words work before spending in the US.

## What I'd do first

1. **(owner)** Set `ASC_VENDOR_NUMBER`, check Sources and benchmarks.
2. Subtitle, keywords, the first three screenshots, and the earlier rating prompt, in 1.0.7.
3. **(owner)** Decide on the price model; if free-with-unlock, build it for 1.0.8 with a featuring nomination.

## Sources

- [App Store Optimization Statistics for 2026](https://www.webtonic.io/blog/app-store-optimization-statistics) (screenshots and video as the biggest measured lever)
- [App Store conversion rate benchmarks (Adapty)](https://adapty.io/blog/app-store-conversion-rate/) and [App Store Conversion Rate Benchmark (Snapmonk)](https://snapmonk.com/blog/app-store-conversion-rate-benchmark) (impression and page-view rates; AppTweak's 8.56% average)
- [ASO for Mobile Games in 2026](https://asoagency.io/blogs/aso-for-mobile-games) and [App conversion rates for mobile games (Mistplay)](https://business.mistplay.com/resources/app-conversion-rates) (games and board games run low)
- [TechCrunch: the App Store's AI-generated tags](https://techcrunch.com/2025/06/14/the-app-stores-new-ai-generated-tags-are-live-in-the-beta) and [Appfigures on the 2025 algorithm change](https://appfigures.com/resources/guides/app-store-algorithm-update-2025) (tags; the disputed caption indexing)
- [Apple: expanded App Store capabilities, June 2026](https://www.apple.com/newsroom/2026/06/apple-expands-app-store-capabilities-to-help-developers-grow-and-reach-new-users/) and [Apple: Getting featured](https://developer.apple.com/app-store/getting-featured/) (Asset Library, nominations, In-App Events)
- [App Store Custom Product Pages guide (Vmobify)](https://vmobify.com/blog/app-store-custom-product-pages) (custom product pages and their use)
- [RevenueCat: State of Subscription Apps 2026, Gaming](https://www.revenuecat.com/state-of-subscription-apps-2026-gaming) and [Free trial vs pay upfront (CatDoes)](https://catdoes.com/blog/free-trial-vs-pay-upfront) (paying up front vs free with an unlock)
- [Migrating an iOS app from paid up front to freemium (Donny Wals)](https://www.donnywals.com/migrating-an-ios-app-from-paid-up-front-to-freemium/) and [Changing your app's business model with StoreKit (Pol Piella)](https://www.polpiella.dev/paid-app-to-freemium) (keeping existing buyers' purchases)
- Competitors' listings: [Chess Hub](https://apps.apple.com/app/id6760587736), [Chess Puzzles: Offline Tactics](https://apps.apple.com/app/id6818876784)
- [Apple Ads benchmarks 2026 (Adapty)](https://adapty.io/blog/apple-ads-benchmarks-2026/) and [Apple App Store ads: cheaper taps](https://appleworld.today/2026/10/apple-app-store-ads-drive-up-spend-despite-cheaper-taps/) (tap costs)

Most of these are ASO firms' blogs, whose numbers differ and serve their products; read them as direction, not as targets.
