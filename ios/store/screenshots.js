// Makes the App Store screenshots: loads the game with a saved player partway up the ranks, poses six moments,
// captures the screen at the exact device size, then frames each with a caption.
// usage: node ios/store/screenshots.js [iphone|ipad|duo-inner|duo-book|duo-table|android|tablet] [--lang <locale>]   (default: all devices,
//        in English). Needs Playwright.
// Output: ios/store/screenshots/<device>-<n>.png (captioned, upload these) and raw/<device>-<n>.png.
// --lang de-DE (a file in l10n/): the game in that language with the captions from that file's "screenshots", saved to
// screenshots/l10n/<locale>/ (not committed: the App Store listing workflow makes them before it uploads them).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const server = require("../../testing/server");
const { savedPlayer, seedRandom, SHOT_DATE } = require("../../testing/media");
const LOCALE = (process.argv.find((a, i) => process.argv[i - 1] === "--lang") || "");
const L10N = LOCALE ? JSON.parse(fs.readFileSync(path.join(__dirname, "l10n", LOCALE + ".json"), "utf8")) : null;
/* Chinese, Japanese and Korean share characters drawn differently in each: the caption font for this one */
const CJK = { "zh-Hans": "SC", "zh-Hant": "TC", ko: "KR" }[LOCALE] || "JP";
const PAGE_LANG = LOCALE ? ({ "zh-Hans": "zh", "pt-BR": "pt", "es-MX": "es", "zh-Hant": "zh-Hant", "pt-PT": "pt-PT", "es-ES": "es-ES", no: "nb" }[LOCALE] || LOCALE.split("-")[0]) : "";          /* the page's own regional tables */
const DEVICES = {   // App Store sizes: iPhone 6.9" 1320x2868, iPad 13" 2064x2752, iPhone Duo inner screen 2007x2853
  iphone: { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  ipad: { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  // iPhone Duo: open flat, held like a book and propped up like a laptop (q fakes the fold; see Fold in index.html)
  "duo-inner": { viewport: { width: 669, height: 951 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  "duo-book": { viewport: { width: 669, height: 951 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, q: "?fold=v" },
  "duo-table": { viewport: { width: 951, height: 669 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, q: "?fold=h" },
  // Google Play's phone screenshots: 1080x2160 (Play takes at most 2:1), saved to android/store/screenshots/
  android: { viewport: { width: 360, height: 720 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  // Google Play's tablet screenshots, 1600x2560: one set for both its 7-inch and 10-inch slots (7-inch: 320-3840 px a
  // side, 10-inch: 1080-7680, both at most 2:1), saved beside the phone ones
  tablet: { viewport: { width: 800, height: 1280 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const FRAME = { iphone: { cap: 34, sub: 19, top: 0.17, r: 30 }, ipad: { cap: 56, sub: 28, top: 0.15, r: 22 },   // caption sizes, caption band height, corner radius
  "duo-inner": { cap: 40, sub: 22, top: 0.17, r: 26 }, "duo-book": { cap: 40, sub: 22, top: 0.17, r: 26 }, "duo-table": { cap: 38, sub: 21, top: 0.15, r: 22 },
  android: { cap: 28, sub: 16, top: 0.2, r: 26 }, tablet: { cap: 46, sub: 24, top: 0.15, r: 22 } };
// captions that say what a half-open iPhone Duo does, in place of the usual ones, on a shot that shows the board
const CAPTIONS = {
  "duo-book": { 4: { caption: "Fold it like a <b>book</b>", sub: "Board on one page. Notes on the other." } },
  "duo-table": { 5: { caption: "Prop it up. <b>Laptop mode.</b>", sub: "Board flat under your hands, score up top." } },
};
const DUO_ID = { "duo-book": 4, "duo-table": 5 };
// In the order the stores show them. The first three are what App Store search results show, at thumbnail size: each
// says what the app does in a few words (ios/store/funnel-plan.md, step 2)
const SHOTS = [
  { id: 1, caption: "Finds your <b>level</b> in minutes", sub: "Chess puzzles that fight back: solve one and the next gets tougher." },
  { id: 2, caption: "A new puzzle <b>every day</b>", sub: "Same one for everyone. Keep your streak alive." },
  { id: 3, caption: "Learns what you <b>miss</b>", sub: "Your coach finds your weak spots and builds practice sets." },
  { id: 4, caption: "<b>53,000</b> real-game puzzles", sub: "Forks, pins, skewers and sneaky mates." },
  { id: 5, caption: "Stuck? <b>Take a hint.</b>", sub: "We won't tell anyone." },
  { id: 6, caption: "Pawn to <b>King</b>. Go.", sub: "Climb the ranks. Clear the streaks. Show off." },
];
// another language: its captions (l10n/<locale>.json, "screenshots": {"1": {caption, sub}, ..., "duo-book", "duo-table"})
if (L10N) {
  const t = L10N.screenshots || {};
  for (const s of SHOTS) if (t[s.id]) Object.assign(s, t[s.id]); else console.log(LOCALE, "has no caption", s.id, "(English used)");
  for (const d of ["duo-book", "duo-table"]) if (t[d]) Object.assign(CAPTIONS[d][DUO_ID[d]], t[d]);
}
const out = LOCALE ? path.join(__dirname, "screenshots", "l10n", LOCALE) : path.join(__dirname, "screenshots"), raw = path.join(out, "raw");
fs.mkdirSync(raw, { recursive: true });
/* where a device's pictures go: Google Play's beside the Android app's other store files */
const PLAY = LOCALE ? path.join(__dirname, "..", "..", "android", "store", "screenshots", "l10n", LOCALE) : path.join(__dirname, "..", "..", "android", "store", "screenshots");
const outFor = name => name === "android" || name === "tablet" ? PLAY : out, rawFor = name => path.join(outFor(name), "raw");
const FONT_DIR = path.join(__dirname, "..", "..", "fonts");
// the captions use the game's own fonts: its @font-face rules for the weights they use (Fredoka 600 and Nunito 700), each script's file inlined, so a caption in any language is drawn as the game draws it
const CAPTION_FONTS = (fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8").match(/@font-face\{[^}]*\}/g) || [])
  .filter(r => /font-family:'Fredoka';font-weight:600;|font-family:'Nunito';font-weight:700;/.test(r))
  .map(r => r.replace(/url\(fonts\/([^)]+)\)/, (m, f) => "url(data:font/woff2;base64," + fs.readFileSync(path.join(FONT_DIR, f)).toString("base64") + ")")).join("");
/* the families for this language's captions: Vietnamese headings in Nunito (Fredoka has none) */
const CAP_FAMILY = { vi: ["Nunito", "Nunito"] }[(LOCALE || "").split("-")[0]] || ["Fredoka", "Nunito"];

async function newGame(b, name, dark, seed) {
  const { q, ...dev } = DEVICES[name];
  const ctx = await b.newContext({ ...dev, colorScheme: dark ? "dark" : "light", reducedMotion: "no-preference" });
  const p = await ctx.newPage(), errs = [];
  await p.clock.setFixedTime(SHOT_DATE);
  p.on("pageerror", e => errs.push(e.message));
  await p.route(/zgo\.at|goatcounter/, r => r.abort());
  await p.addInitScript(seedRandom, seed);
  await p.addInitScript(save => {
    if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("chess-climb-v1", JSON.stringify(save)); }
  }, savedPlayer());
  await p.goto(srv.url + (q || "") + (PAGE_LANG ? (q ? "&" : "?") + "lang=" + PAGE_LANG : ""));
  await p.waitForFunction(() => typeof locked !== "undefined" && !locked && !done && cur, null, { timeout: 20000 });
  await p.waitForTimeout(500);
  return { ctx, p, errs };
}
// play the player's moves of the solution (the other side answers by itself)
async function playMove(p) {
  await p.waitForFunction(() => done || !locked, null, { timeout: 15000 });
  await p.evaluate(() => { if (done) return; const m = cur.pz.moves[idx]; commit(m.slice(0, 2), m.slice(2, 4), m[4] || ""); });
}
async function solve(p) { while (!(await p.evaluate(() => done))) { await playMove(p); await p.waitForTimeout(200); } }
const shot = (p, name, id) => { fs.mkdirSync(rawFor(name), { recursive: true }); return p.screenshot({ path: path.join(rawFor(name), `${name}-${id}.png`) }); };

// Seeds that deal a good-looking puzzle (a full-ish board with a clear goal); found by trying a few
const SEEDS = { 1: 11, 2: 41, 3: 11, 4: 5, 5: 23, 6: 11 };
let srv;

async function capture(b, name) {
  // 1: placement done: the card that says where the player placed, over the board
  let g = await newGame(b, name, false, SEEDS[1]);
  await g.p.evaluate(() => showPlaced(me()));
  await g.p.waitForSelector(".cele .cele-btns", { timeout: 10000 }); await g.p.waitForTimeout(2200);
  await shot(g.p, name, 1); await g.ctx.close();
  // 2: dark mode, the daily puzzle just solved: a seventh day in a row
  g = await newGame(b, name, true, SEEDS[2]);
  await g.p.evaluate(() => startDaily());
  await g.p.waitForFunction(() => DAILY && cur && cur.daily && !locked, null, { timeout: 20000 });
  await g.p.evaluate(() => { DAILY.spent = 52; });          /* the page's clock is fixed, so time the solve by hand */
  await solve(g.p);
  /* the seventh day earns Full Week: close its celebration (shot 6 shows one) to show the board and the week */
  /* then the share card: close each card as it comes, until none has come for a few seconds */
  for (let quiet = 0; quiet < 8; ) {
    const go = await g.p.$(".cele .go");
    if (go) { quiet = 0; await g.p.waitForTimeout(1400); await go.click().catch(() => {}); await g.p.waitForTimeout(400); } else { quiet++; await g.p.waitForTimeout(400); }
  }
  await g.p.evaluate(() => document.activeElement && document.activeElement.blur());
  await g.p.waitForTimeout(500); await shot(g.p, name, 2);
  if (g.errs.length) console.log(name, "page errors", g.errs);
  await g.ctx.close();
  // 3: the coach: what to work on, what the player is strong at, and the practice button
  g = await newGame(b, name, false, SEEDS[3]);
  await g.p.evaluate(() => { const c = document.getElementById("coachBox"); c.scrollIntoView({ block: "center" }); });
  await g.p.waitForTimeout(400); await shot(g.p, name, 3); await g.ctx.close();
  // 4: solved, with confetti, the rating going up and the puzzle's themes
  g = await newGame(b, name, false, SEEDS[4]);
  await g.p.evaluate(() => { countTo = (el, from, to, fmt = String) => { el.textContent = fmt(to); }; });          /* the rating's flip-board count, at its end (the shot comes mid-confetti) */
  await solve(g.p); await g.p.waitForTimeout(420); await shot(g.p, name, 4); await g.ctx.close();
  // 5: two hints showing
  g = await newGame(b, name, false, SEEDS[5]);
  await g.p.evaluate(() => { showHint(); showHint(); }); await g.p.waitForTimeout(500); await shot(g.p, name, 5); await g.ctx.close();
  // 6: reaching Rook: the new-rank celebration, once its motion has settled
  g = await newGame(b, name, false, SEEDS[6]);
  await g.p.evaluate(() => { const p = me(); p.rating = 1291; p.hist.push(1291); renderPanel(); cur.pz.r = Math.max(cur.pz.r, 1420); });
  await solve(g.p);
  await g.p.waitForSelector(".cele .cele-btns", { timeout: 10000 }); await g.p.waitForTimeout(2200);
  await shot(g.p, name, 6); await g.ctx.close();
  console.log(name, "captured");
}

async function caption(b, name) {
  const d = DEVICES[name], W = d.viewport.width, H = d.viewport.height, F = FRAME[name];
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: d.deviceScaleFactor }); const p = await ctx.newPage();
  for (const s0 of SHOTS) {
    const s = Object.assign({}, s0, (CAPTIONS[name] || {})[s0.id]);
    const f = path.join(rawFor(name), `${name}-${s.id}.png`); if (!fs.existsSync(f)) continue;
    const img = "data:image/png;base64," + fs.readFileSync(f).toString("base64");
    const top = Math.round(H * F.top), iw = Math.round(Math.min(W * 0.86, (H - top - H * 0.035) * W / H));
    await p.setContent(`<!doctype html><html lang="${(LOCALE || "en").split("-")[0]}"${/^(ar|he|ur)/.test(LOCALE || "") ? ' dir="rtl"' : ""}><head><style>${CAPTION_FONTS}
      html:is([lang=ar],[lang=ur],[lang=hi],[lang=mr],[lang=bn],[lang=gu],[lang=pa],[lang=ta],[lang=te],[lang=kn],[lang=ml],[lang=or],[lang=th]) h1{letter-spacing:0}
      body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(130% 80% at 50% 0%,#1c7868,#143f38 55%,#0d2925)}
      .cap{height:${top}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(F.sub * 0.5)}px;padding:0 ${Math.round(W * 0.07)}px;box-sizing:border-box;text-align:center}
      h1{margin:0;text-wrap:balance;font:600 ${F.cap}px/1.12 ${CAP_FAMILY[0]},"Noto Sans CJK ${CJK}","Noto Sans",sans-serif;color:#fdfbf2;letter-spacing:-0.01em}h1 b{color:#f2c230;font-weight:600}
      p{margin:0;text-wrap:balance;font:700 ${F.sub}px/1.3 ${CAP_FAMILY[1]},"Noto Sans CJK ${CJK}","Noto Sans",sans-serif;color:rgba(253,251,242,.78)}
      img{display:block;margin:0 auto;width:${iw}px;border-radius:${F.r}px;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 24px 70px rgba(0,0,0,.45)}</style></head>
      <body><div class="cap"><h1>${s.caption}</h1><p>${s.sub}</p></div><img src="${img}"></body></html>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(outFor(name), `${name}-${s.id}.png`) });
  }
  await ctx.close();
}

(async () => {
  const named = process.argv.slice(2).filter(a => DEVICES[a]), which = named.length ? named : Object.keys(DEVICES);
  srv = await server.start(); const b = await chromium.launch();
  for (const n of which) { await capture(b, n); await caption(b, n); }
  await b.close(); srv.close(); console.log("saved to", out);
})();
