// Plays a few puzzles in a browser and checks the game works on the web and inside the iOS and Android apps.
// The apps are simulated: window.webkit.messageHandlers.kingwalk (iOS) and window.KingWalkAndroid record what the page
// sends to them. android/testing/device.js plays the real Android app on an emulator.
// usage: node testing/smoke.js            Needs Playwright (npm i -g playwright, or the one in this environment).
const { chromium } = require("playwright");
const server = require("./server");
const fs = require("fs"), path = require("path");

async function solve(p) {          // play the listed solution for the player's moves
  await p.waitForFunction(() => typeof locked !== "undefined" && !locked && !done, null, { timeout: 15000 });
  while (await p.evaluate(() => !done)) {
    await p.waitForFunction(() => done || !locked, null, { timeout: 15000 });
    if (await p.evaluate(() => done)) break;
    const m = await p.evaluate(() => cur.pz.moves[idx]);
    if (m.length > 4) await p.evaluate(m => commit(m.slice(0, 2), m.slice(2, 4), m[4]), m);
    else for (const sq of [m.slice(0, 2), m.slice(2, 4)]) {          // tap the piece, then the square, like a player
      const box = await p.evaluate(sq => { const r = sqEls[sq].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sq);
      await p.mouse.click(box.x, box.y); await p.waitForTimeout(60);
    }
    await p.waitForTimeout(150);
  }
}

async function run(b, url, app) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });   // ERR_FAILED: the stats script, blocked here
  await p.route(/zgo\.at|goatcounter/, r => r.abort());
  if (app === "ios") await p.addInitScript(() => {
    window.sent = [];
    window.webkit = { messageHandlers: { kingwalk: { postMessage: m => window.sent.push(JSON.parse(JSON.stringify(m))) } } };
    window.kingWalkApp = { platform: "iphone", gameCenter: true, widget: true };
  });
  if (app === "android") await p.addInitScript(() => {          // as android/app/src/main/java/kingwalk/android/MainActivity.kt sets it up
    window.sent = [];
    window.KingWalkAndroid = { postMessage: json => window.sent.push(JSON.parse(json)) };
    window.kingWalkApp = { platform: "android-phone", gameCenter: false, widget: true, reminders: true };
  });
  await p.goto(url);
  for (let i = 0; i < 3; i++) { await solve(p); await p.evaluate(() => $("nextBtn").click()); }
  const share = await p.evaluate(() => shareText(lastResult));
  await p.waitForTimeout(1200);          // the first-solve celebration comes a moment after the solve
  const r = await p.evaluate(() => ({ celebrated: window.celebrated || [], coach: Object.keys(me().coach || {}).length, n: me().n, solved: me().solved, rating: me().rating, level: me().place && me().place.r, shown: $("rating").textContent, haptics: !$("hapticsRow").hidden, gc: !$("gcRow").hidden,
    sent: window.sent ? window.sent.map(m => m.op + (m.kind ? ":" + m.kind : m.id ? ":" + m.id : m.board ? ":" + m.board : "")) : null, help: $("helpSaved").textContent,
    os: APP && APP.os, prefix: TRACK_PREFIX, remind: !$("remindRow").hidden, back: typeof kingWalkBack === "function" }));
  // a wrong move, a hint and the answer
  await p.waitForFunction(() => !locked && !done, null, { timeout: 15000 });
  await p.evaluate(() => {
    const want = cur.pz.moves[idx];
    for (const f of "abcdefgh") for (let k = 1; k <= 8; k++) { const sq = f + k, pc = game.get(sq);
      if (pc && pc.color === orient) for (const m of game.moves({ square: sq, verbose: true })) if (m.from + m.to !== want.slice(0, 4) && !m.flags.includes("p")) {
        const g = new Chess(game.fen()); g.move(m); if (!g.in_checkmate()) { tryMove(m.from, m.to); return; } } }
  });
  await p.waitForTimeout(1200);
  await p.evaluate(() => showHint()); await p.evaluate(() => showAnswer());
  await p.waitForFunction(() => done, null, { timeout: 20000 });
  const after = await p.evaluate(() => ({ n: me().n, streak: me().streak, review: me().review.length, sent: window.sent ? window.sent.map(m => m.op + (m.kind ? ":" + m.kind : "")) : null }));
  await ctx.close();
  return { r, after, errs, share };
}

(async () => {
  const srv = await server.start(), b = await chromium.launch();
  // award celebrations cover the board: count each one and press Continue, so play can go on
  const newContext = b.newContext.bind(b);
  b.newContext = async o => { const c = await newContext(o); await c.addInitScript(() => {
    new MutationObserver(() => { const g = document.querySelector(".cele:not(.out) .go"); if (g && !g.dataset.seen) { g.dataset.seen = 1; window.celebrated = (window.celebrated || []).concat(document.querySelector(".cele-title").getAttribute("aria-label")); g.click(); } })
      .observe(document, { childList: true, subtree: true }); }); return c; };
  let bad = 0;
  for (const app of [false, "ios", "android"]) {
    const { r, after, errs, share } = await run(b, srv.url, app);
    const name = app === "ios" ? "iOS app (simulated)" : app === "android" ? "Android app (simulated)" : "web";
    const check = (ok, what) => { if (!ok) { bad++; console.log("FAIL", name, what); } };
    check(r.n === 3 && r.solved === 3, "three puzzles solved: " + JSON.stringify(r));
    check(r.coach > 0, "the coach recorded the solved puzzles' areas: " + JSON.stringify(r.coach));
    check(r.level > 600 && r.rating === 600 && r.shown === "?", "placement: three clean solves raise the level being tried, the rating stays hidden: " + JSON.stringify([r.level, r.rating, r.shown]));
    check(r.celebrated.includes("First Steps"), "the first clean solve is celebrated: " + JSON.stringify(r.celebrated));
    check(after.n === 4 && after.streak === 0 && after.review === 1, "a missed puzzle counts as a miss and comes back: " + JSON.stringify(after));
    check(!errs.length, "no page errors: " + errs.join(" | "));
    check(/King Walk \u00b7 Finding your level/.test(share) && /\u2705\u2705\u2705/.test(share) && /3 solved/.test(share), "share text: " + JSON.stringify(share));
    if (!app) check(share.includes("http://127.0.0.1") === false && !/apps\.apple/.test(share), "web share links to the site, not the App Store");
    if (app === "android") {
      check(r.os === "android" && r.prefix === "king-walk-android/", "the page knows it's the Android app: " + JSON.stringify([r.os, r.prefix]));
      check(r.sent.includes("ready") && r.sent.includes("reminders"), "ready and the reminder list reach the app");
      for (const op of ["haptic:pick", "haptic:solve"]) check(r.sent.includes(op), "sent " + op);
      check(!r.sent.some(m => /^(score|achieve)/.test(m)), "no Game Center messages: " + r.sent.filter(m => /^(score|achieve)/.test(m)).join(", "));
      check(r.sent.includes("widget"), "the progress reaches the app's home screen widgets");
      check(r.haptics && !r.gc && r.remind, "Haptics and reminder rows shown, no Game Center row");
      check(/Google/.test(r.help) && !/iCloud/.test(r.help), "the help text mentions the Google backup, not iCloud: " + r.help);
      check(r.back, "the back gesture has kingWalkBack");
    } else if (app) {
      check(r.os === "ios" && r.prefix === "king-walk-ios/", "the page knows it's the iOS app");
      check(r.sent.includes("haptic:move") || r.sent.includes("haptic:take"), "sent haptic:move or haptic:take");
      for (const op of ["haptic:pick", "haptic:opp", "haptic:solve", "score:streak", "achieve:first_solve", "widget"]) check(r.sent.includes(op), "sent " + op);
      for (const op of ["haptic:wrong", "haptic:hint"]) check(after.sent.includes(op), "sent " + op);
      check(!r.sent.includes("score:rating"), "no rating sent to Game Center during placement");
      check(r.haptics && r.gc, "Haptics and Game Center rows shown");
      check(/iCloud/.test(r.help), "the help text mentions iCloud");
    } else {
      check(!r.gc, "no Game Center row on the web");
    }
    console.log(name, "rating", r.rating, app ? "messages " + [...new Set(r.sent)].join(", ") : "");
  }
  // without a pointer: a whole puzzle played with the arrow keys and Enter, as a keyboard, Switch Control or a screen
  // reader user would; the squares have names and the moves are announced
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.route(/zgo\.at|goatcounter/, r => r.abort()); await p.goto(srv.url);
    await p.waitForFunction(() => typeof locked !== "undefined" && !locked && !done && cur, null, { timeout: 15000 });
    const heard = [];
    await p.exposeFunction("hear", t => heard.push(t));
    await p.evaluate(() => new MutationObserver(() => { const t = $("announce").textContent; if (t) hear(t); }).observe($("announce"), { childList: true, characterData: true, subtree: true }));
    const opening = await p.evaluate(() => $("announce").textContent);
    await p.focus("#squares .sq[tabindex='0']");
    const goTo = async target => {
      for (let i = 0; i < 20; i++) {
        const [at, want] = await p.evaluate(t => [document.activeElement.dataset.sq, t], target);
        if (at === want) return;
        const d = await p.evaluate(([a, t]) => { const [ax, ay] = xy(a), [tx, ty] = xy(t); return tx > ax ? "ArrowRight" : tx < ax ? "ArrowLeft" : ty > ay ? "ArrowDown" : "ArrowUp"; }, [at, want]);
        await p.keyboard.press(d);
      }
    };
    while (!(await p.evaluate(() => done))) {
      await p.waitForFunction(() => done || !locked, null, { timeout: 15000 });
      if (await p.evaluate(() => done)) break;
      const m = await p.evaluate(() => cur.pz.moves[idx]);
      await goTo(m.slice(0, 2)); await p.keyboard.press("Enter");
      await goTo(m.slice(2, 4)); await p.keyboard.press("Enter");
      if (m.length > 4) { await p.waitForTimeout(200); await p.keyboard.press("Enter"); }   // the promotion picker opens on the queen
      await p.waitForTimeout(400);
    }
    const r = await p.evaluate(() => ({ solved: me().solved, name: document.querySelector("#squares .sq").getAttribute("aria-label"), tabbable: document.querySelectorAll("#squares .sq[tabindex='0']").length }));
    const ok = r.solved === 1 && /^[a-h][1-8], (empty|white|black)/.test(r.name) && r.tabbable === 1 && /from [a-h][1-8] to [a-h][1-8]/.test(opening) && heard.some(t => /selected/.test(t)) && !errs.length;
    if (!ok) { bad++; console.log("FAIL keyboard play", JSON.stringify({ r, opening, heard: heard.slice(0, 6), errs })); }
    else console.log("keyboard: solved a puzzle; heard \"" + opening + "\" and \"" + heard.find(t => /selected/.test(t)) + "\"");
    await ctx.close();
  }
  // a rank streak: puzzles from that rank, climbing; no hints; a miss ends it; the rating doesn't change; the normal
  // game's puzzle comes back after
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.route(/zgo\.at|goatcounter/, r => r.abort()); await p.goto(srv.url);
    await p.waitForFunction(() => typeof locked !== "undefined" && !locked && !done && cur, null, { timeout: 15000 });
    const before = await p.evaluate(() => ({ rating: me().rating, now: cur.pz.id }));
    await p.evaluate(() => document.querySelectorAll("#runRow .run-btn")[1].click());          // Knight
    const ratings = [];
    for (let k = 0; k < 2; k++) {
      await p.waitForFunction(() => !locked && !done && RUN, null, { timeout: 15000 });
      ratings.push(await p.evaluate(() => cur.pz.r));
      while (!(await p.evaluate(() => done))) {
        await p.waitForFunction(() => done || !locked, null, { timeout: 15000 });
        await p.evaluate(() => { if (done) return; const m = cur.pz.moves[idx]; commit(m.slice(0, 2), m.slice(2, 4), m[4] || ""); });
        await p.waitForTimeout(300);
      }
      await p.evaluate(() => $("nextBtn").click());
    }
    await p.waitForFunction(() => !locked && !done && RUN, null, { timeout: 15000 });
    const hintHidden = await p.evaluate(() => getComputedStyle($("hintBtn")).display === "none");
    await p.evaluate(() => {          // a wrong move ends the run
      const want = cur.pz.moves[idx];
      for (const f of "abcdefgh") for (let k = 1; k <= 8; k++) { const sq = f + k, pc = game.get(sq);
        if (pc && pc.color === orient) for (const m of game.moves({ square: sq, verbose: true })) if (m.from + m.to !== want.slice(0, 4) && !m.flags.includes("p")) {
          const g = new Chess(game.fen()); g.move(m); if (!g.in_checkmate()) { tryMove(m.from, m.to); return; } } }
    });
    await p.waitForFunction(() => done, null, { timeout: 30000 });
    const after = await p.evaluate(() => ({ over: RUN && RUN.over, best: me().runs.n, rating: me().rating, label: $("nextLabel").textContent, share: shareText(lastResult) }));
    await p.evaluate(() => $("nextBtn").click());
    await p.waitForFunction(() => !RUN && cur && !done && !locked, null, { timeout: 15000 });
    const back = await p.evaluate(() => cur.pz.id);
    const ok = after.over && after.best === 2 && after.rating === before.rating && hintHidden && back === before.now && ratings.every(r => r >= 700 && r <= 999) && ratings[1] >= ratings[0] - 40 && /Knight streak/.test(after.share) && !errs.length;
    if (!ok) { bad++; console.log("FAIL rank streak", JSON.stringify({ after, ratings, hintHidden, back, before, errs })); }
    else console.log("rank streak: 2 solved at " + ratings.join(", ") + ", ended on a miss, best saved, rating unchanged, the waiting puzzle came back");
    await ctx.close();
  }
  // the board's side: right for right-handed players, left with the Left-handed layout; on screen, off the fold.
  // Held like a book (fold-v), propped up like a laptop (fold-h, the board below the fold too), a phone on its side
  for (const lefty of [false, true]) for (const [w, h, q, name] of [[669, 951, "?fold=v", "book"], [951, 669, "?fold=h", "laptop"], [844, 390, "", "sideways"]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
    await p.route(/zgo\.at|goatcounter/, r => r.abort());
    if (lefty) await p.addInitScript(() => { if (!sessionStorage.getItem("s")) { sessionStorage.setItem("s", 1); localStorage.setItem("chess-climb-v1", JSON.stringify({ v: 2, updatedAt: 1, cur: 0, sound: true, lefty: true, players: [{ rating: 600, hist: [600] }] })); } });
    await p.goto(srv.url + q); await p.waitForTimeout(900);
    const f = await p.evaluate(() => { const r = $("frame").getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight }; });
    const onLeft = f.r <= f.w / 2 + 1, onRight = f.l >= f.w / 2 - 1, below = f.t >= f.h / 2 - 1;
    const ok = (lefty ? onLeft : onRight) && f.r <= f.w + 1 && f.b <= f.h - (name === "sideways" ? 8 : -1) && (name !== "laptop" || below);   // sideways: a margin under the board
    const label = name + (lefty ? ", left-handed" : "");
    if (!ok) { bad++; console.log("FAIL", label, "board in the wrong place", JSON.stringify(f)); } else console.log(label + ": board on the " + (lefty ? "left" : "right"));
    await ctx.close();
  }
  // Safari on iPhone Duo's inner screen, which may not report the fold: held upright the page is a book, the board
  // wholly on one side of the middle (it used to lie across the fold); the app, which reports the fold itself, and other
  // phones aren't guessed for; sideways nothing is guessed. 780 tall: Safari's bars and the app banner take the rest.
  const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1";
  for (const [name, w, h, sw, sh, app, want] of [["Safari on Duo, upright", 669, 780, 669, 951, false, "v"], ["the app on Duo, opened flat", 669, 951, 669, 951, true, ""],
      ["Safari on Duo, sideways", 951, 560, 669, 951, false, ""], ["Safari on an iPhone", 390, 664, 390, 844, false, ""]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, screen: { width: sw, height: sh }, userAgent: SAFARI, isMobile: true, hasTouch: true }), p = await ctx.newPage();
    await p.route(/zgo\.at|goatcounter/, r => r.abort());
    await p.addInitScript(() => { try { delete Window.prototype.viewport; delete window.viewport; } catch (e) {} });          // Safari without the segments API (Chromium has it)
    if (app) await p.addInitScript(() => { window.sent = []; window.webkit = { messageHandlers: { kingwalk: { postMessage: m => window.sent.push(m) } } }; });
    await p.goto(srv.url); await p.waitForTimeout(900);
    if (app) { await p.evaluate(() => kingWalkFold(null)); await p.waitForTimeout(200); }
    const f = await p.evaluate(() => { const r = $("frame").getBoundingClientRect(), c = document.documentElement.classList; return { kind: c.contains("fold-v") ? "v" : c.contains("fold-h") ? "h" : "", l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight }; });
    const half = f.r <= f.w / 2 + 1 || f.l >= f.w / 2 - 1;
    const ok = f.kind === want && (want !== "v" || (half && f.b <= f.h + 1 && f.r - f.l >= 250));
    if (!ok) { bad++; console.log("FAIL", name, JSON.stringify(f)); } else console.log(name + ": " + (want ? "a book, the board " + Math.round(f.r - f.l) + " wide on one side of the fold" : "the usual layout"));
    await ctx.close();
  }
  // a player in English downloads only Latin fonts: the language picker's 45 names once fetched one for every script (390 KB)
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), fonts = [];
    p.on("request", r => { if (/\/fonts\//.test(r.url())) fonts.push(r.url().split("/").pop()); });
    await p.route(/zgo\.at|goatcounter/, r => r.abort());
    await p.goto(srv.url); await p.waitForFunction(() => typeof cur !== "undefined" && cur && !locked, null, { timeout: 15000 });
    await p.click("#menuBtn"); await p.waitForTimeout(700);
    const extra = fonts.filter(f => !/-latin-/.test(f)), names = await p.evaluate(() => $("langSel").options.length);
    if (extra.length || !fonts.length || names < 45) { bad++; console.log("FAIL fonts downloaded in English:", extra, names); } else console.log("fonts in English: " + new Set(fonts).size + ", all Latin, the menu open too");
    await ctx.close();
    // hyphens: auto asks for U+2010, so a script's font that lists it is fetched on an English page now and then (1 in 8)
    const faces = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").match(/@font-face\s*\{[^}]*\}/g).filter(f => !/-latin-/.test(f));
    const hyphen = faces.filter(f => ((f.match(/unicode-range:([^;}]*)/) || ["", "U+0-10FFFF"])[1]).split(",").some(r => { const [lo, hi] = r.trim().slice(2).split("-").map(x => parseInt(x, 16)); return lo <= 0x2010 && (hi || lo) >= 0x2010; })).map(f => f.match(/url\(([^)]*)/)[1]);
    if (hyphen.length || !faces.length) { bad++; console.log("FAIL fonts for other scripts list the hyphen U+2010:", hyphen); }
  }
  // the board's size doesn't follow Safari's bars as they slide away while the page scrolls (dvh): it made the board
  // grow and the page jump. Chromium can't show the bars, so this reads the rule itself.
  {
    const css = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").split("\n").filter(l => /--bw:/.test(l) && !/html\.fold-|--fold-a/.test(l));          // the fold layouts fill the screen as it is
    const dvh = css.filter(l => /dvh/.test(l));
    const page = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    if (dvh.length || css.some(l => /100s?vh/.test(l)) || !css.some(l => /var\(--vh\)/.test(l)) || !/@supports \(height: 100svh\) \{ :root \{ --vh: 100svh; \} \}/.test(page) || /--vh:[^;]*dvh/.test(page)) { bad++; console.log("FAIL the board's size follows dvh:", dvh.map(l => l.trim().slice(0, 90))); }
    else console.log("board size: from svh, steady while Safari's bars slide away");
  }
  await b.close(); srv.close();
  console.log(bad ? bad + " failed" : "all passed");
  process.exit(bad ? 1 : 0);
})();
