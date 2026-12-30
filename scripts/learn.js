#!/usr/bin/env node
/* The website's three reading pages, in English: kingwalk.app/learn/ (how King Walk trains you), /learn/mate-in-2/ and
   /learn/chess-forks/. For people who search for those things; each has to be worth reading by itself, with positions
   picked and explained by hand. Keep them few: Google treats many similar pages made to catch searches as spam
   (https://developers.google.com/search/docs/essentials/spam-policies, doorway and scaled content abuse).

   usage: node scripts/learn.js <built site folder> [<site URL>]
     The website build (.github/workflows/pages.yml) runs it on _site, after langpages.py; with a site URL the pages get
     canonical links and join the sitemap. The apps don't have them.

   The boards and the moves come from the game's own puzzles (p/) by id, played through chess.js, so they can't be wrong;
   the words under each are written here. What /learn/ says about the game (review days, the coach's numbers) is read from
   index.html where it is a number, and the build stops if one can't be found. */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), { Chess } = require(path.join(ROOT, "chess.js"));
const page = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = name => { const m = page.match(new RegExp("\\b" + name + " = (\\[[^\\]]*\\]|[\\d.]+)")); if (!m) throw new Error("learn.js: no " + name + " in index.html"); return JSON.parse(m[1]); };

/* ---------- puzzles ---------- */
const NAMES = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
function puzzle(id, band) {
  for (const f of fs.readdirSync(path.join(ROOT, "p", String(band)))) {
    const line = fs.readFileSync(path.join(ROOT, "p", String(band), f), "utf8").split("\n").find(l => l.startsWith(id + "\t"));
    if (!line) continue;
    const [, fen, moves, rating] = line.split("\t"), g = new Chess(fen + (fen.split(" ").length < 6 ? " 0 1" : ""));
    const play = m => { const r = g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); if (!r) throw new Error("learn.js: " + id + ": " + m); return r; };
    const [first, ...rest] = moves.split(" "), last = play(first), white = g.turn() === "w", board = g.board(), start = g.fen();
    let text = "", n = 1, w = white;          /* 1. Re8+ Rf8 2. Rxf8#, or with Black first 1... b5 2. Qc2 bxa4 */
    rest.forEach((m, i) => { const r = play(m); if (w && i) n++; text += (i ? " " : "") + (w ? n + ". " : i ? "" : "1... ") + r.san; w = !w; });
    return { id, rating, last, white, board, text, fen: start, moves: rest };
  }
  throw new Error("learn.js: no puzzle " + id + " in p/" + band);
}
function boardSvg(z) {
  const files = "abcdefgh"; let s = "", where = { w: [], b: [] };
  const at = (r, f) => z.white ? [f, r] : [7 - f, 7 - r];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const [x, y] = at(r, f), sq = files[f] + (8 - r), p = z.board[r][f];
    s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100" fill="${(r + f) % 2 ? "#7c9d70" : "#eceed8"}"/>`;
    if (sq === z.last.from || sq === z.last.to) s += `<rect x="${x * 100}" y="${y * 100}" width="100" height="100" fill="#f4cd46" opacity=".55"/>`;
    if (x === 0) s += `<text x="5" y="${y * 100 + 22}">${8 - r}</text>`;
    if (y === 7) s += `<text x="82" y="794" transform="translate(${x * 100} 0)">${files[f]}</text>`;
    if (p) { s += `<use href="#pc-${p.color}${p.type}" x="${x * 100}" y="${y * 100}" width="100" height="100"/>`; where[p.color].push(NAMES[p.type] + " " + sq); }
  }
  const label = `White: ${where.w.join(", ")}. Black: ${where.b.join(", ")}. ${z.white ? "White" : "Black"} to play.`;
  return `<svg class="bd" viewBox="0 0 800 800" role="img" aria-label="${label}">${s}</svg>`;
}
const card = ([id, band, title, hint, why], i) => {
  const z = puzzle(id, band);
  return `<article><h3>${i + 1}. ${esc(title)}</h3>
<p class="muted">${z.white ? "White" : "Black"} to play · rated ${z.rating}</p>
${boardSvg(z)}
<p>${hint}</p>
<details><summary>Show the solution</summary><p><b>${esc(z.text)}</b></p><p>${why}</p><p class="muted"><a href="https://lichess.org/training/${z.id}" rel="noopener">This puzzle on Lichess</a></p></details></article>`;
};

/* ---------- the pages ---------- */
const MATES = [
  ["LSggz", 700, "The back rank", "Black has just taken on f2, and the king could take back. Look at the other king first.",
    "The black king's own pawns on g7 and h7 shut it in. The check on e8 leaves one legal reply, the rook coming back to block on f8, and White takes it with mate. Taking the rook on f2 would have been a normal recapture, and missed the end of the game."],
  ["vhLsT", 700, "Move the bishop off the file", "White's queen wants to land on e8. One black piece is in its way.",
    "The bishop on e6 blocks the e-file. The rook check on c8 pulls it away: if the bishop takes, the file is open and the queen mates on e8, while the bishop on c5 watches f8. If Black blocks with the rook on d8 instead, White takes it with mate."],
  ["gE9Pq", 800, "Bring the king closer", "White's queen has just wandered off to a7. Black's queen wants the d1 square, but Black's own rook is standing on it.",
    "Black gives up the rook to pull the king onto f1. That also clears d1, so the queen arrives there with mate. White's pawns on f2, g2 and h2 are still at home and leave the king no way out."],
  ["tEx4y", 900, "Smothered mate", "White's queen and knight are close to the king. Which one gives the first check?",
    "The queen checks first, and the only useful block is the bishop to g8. Now the king is boxed in by its own bishop and pawns, and the bishop is pinned to the king by the queen, so nothing can take the knight on f7."],
  ["z9JwV", 1100, "A pawn finishes it", "Black has two rooks near White's king. White has a pawn one step from the end.",
    "The rook check takes away the whole seventh rank, and the pawn on g5 covers h6. Wherever the king goes on the back rank, the pawn becomes a queen on a8 with mate."],
  ["KVXs7", 1300, "Give up the queen", "The black queen is on f2, exactly where the knight would like to be.",
    "The queen steps to g1 with check. The bishop on c5 protects it, so the king can't take. Whichever piece does take, it fills the king's last free square, and the knight mates on f2."],
];
const FORKS = [
  ["jbM7O", 700, "Knight: king and queen", "The knight on g6 has a check. What else does it hit from there?",
    "From e7 the knight attacks the king on c8 and the queen on d5. The king has to move, and the queen goes. A fork with check is especially strong, because the other side gets no time to save the second piece."],
  ["JzQO9", 700, "Queen: along two lines", "White's king and rook are both loose. Find one square that sees them both.",
    "On d3 the queen checks along the third rank and attacks the rook on e4 along a diagonal. Nothing protects that rook, so it falls next move whatever White does about the check."],
  ["MdRcU", 800, "Pawn: queen and rook", "A pawn attacks two squares at once. Which of White's pawns can use that?",
    "The pawn on g5 attacks the queen on h6 and the rook on f6, and the f4 pawn protects it. Black can save only one. It's an easy one to miss, because the forking piece is the smallest on the board."],
  ["zdVTi", 700, "Rook: king and bishop", "Black's bishop on c8 has no protector. Can White reach it with check?",
    "On d8 the rook checks the king one way along the back rank and attacks the bishop the other way. Blocking or moving the king doesn't help the bishop."],
  ["dTXBs", 800, "Bishop: king and rook", "The two black pieces White wants stand on the same diagonal, with a gap between them.",
    "On d5 the bishop checks the king on f7 and attacks the rook on a2 in the opposite direction. The pawn on e4 protects the bishop, and the rook has no way to stop the check and save itself."],
  ["6WRYQ", 1000, "A fork without a check", "White's knight has just gone to the edge, level with the queen. Look for a quiet move, not a check.",
    "The pawn steps to b5, attacking the queen on c4 and the knight on a4. The c6 pawn protects it, so taking it costs the queen. White moves the queen and loses the knight."],
];
function pages() {
  const gaps = num("REVIEW_GAPS"), every = num("REVIEW_EVERY"), ready = num("COACH_READY_N"), share = num("COACH_SHARE") * 10, len = num("PRACTICE_LEN"), weak = num("PRACTICE_WEAK");
  const days = gaps.slice(0, -1).join(", ") + " and " + gaps[gaps.length - 1];
  return [
    { dir: "learn", nav: "How King Walk trains you", title: "Chess tactics training with spaced repetition | King Walk",
      desc: "How King Walk trains chess tactics: puzzles at your level, missed ones that come back after " + days + " days, mixed practice, and what the research does and doesn't show.",
      h1: "How King Walk trains you", body: `
<p>King Walk looks like a game with a pawn that wants to be a king. Under it are four training ideas. This page says what each one does and how strong the evidence is.</p>
<h2>1. Puzzles you can nearly solve</h2>
<p>Your first few puzzles find your level in big steps. After that every puzzle moves your rating a little, and the next one is picked close to it. On the Balanced setting you should solve about 6 in 10. Relaxed is about 8 in 10, and Challenging about 1 in 3.</p>
<p>If you solve everything, you're repeating what you already know. If you solve almost nothing, you're guessing.</p>
<h2>2. Missed puzzles come back (spaced repetition)</h2>
<p>A puzzle you miss, or solve with a hint, returns the next day. Solve it quickly and without help, and it waits longer each time: ${days} days. Solve it slowly or with a hint and the gap stays the same. Miss it and it starts again. After the last step it leaves the list.</p>
<p>At most one puzzle in ${every} is a review, and reviews don't change your rating.</p>
<p><b>The evidence:</b> spreading practice out is one of the best-tested ideas in learning research. A <a href="https://pubmed.ncbi.nlm.nih.gov/16719566/">2006 review</a> looked at 317 experiments and found that the best gap between sessions grows with how long you want to remember. Those experiments were about recalling words and facts, not chess.</p>
<h2>3. Mixed practice</h2>
<p>In a real game nobody tells you there's a fork. So King Walk mixes the kinds of puzzle and doesn't name the tactic. The exception is checkmate: it does tell you when there's one to find.</p>
<p><b>The evidence:</b> in a <a href="https://ies.ed.gov/ncee/wwc/Study/88770">2020 trial with 787 seventh graders</a>, students who practised mixed maths problems scored 62 on a later test, against 38 for students who practised one type at a time. That's maths, but the skill is similar: seeing what kind of problem you have before you solve it.</p>
<h2>4. A coach that finds your weak spots</h2>
<p>After about ${ready} puzzles the coach compares your results in each area, such as forks, pins and back-rank mates, with what your rating predicts. Then about ${share} in 10 new puzzles come from your weaker areas. You can also start a practice set: ${len} puzzles, about ${weak} from those areas, without saying which.</p>
<h2>What it won't do</h2>
<p>Puzzles train you to see tactics. They won't teach you openings or plans, and a puzzle rating usually reads higher than a rating from full games. Play real games too.</p>
<h2>A simple routine</h2>
<ul><li>Solve the daily puzzle. It's the same for everyone, gentle on Monday and hardest on Sunday.</li><li>Play 10 to 15 more, and take your time. Look at every check and capture before you move.</li><li>When you miss one, watch the answer to the end. You'll meet it again tomorrow.</li></ul>` },
    { dir: "learn/mate-in-2", nav: "Mate in 2 puzzles", title: "Mate in 2 puzzles with solutions explained | King Walk",
      desc: "Six mate in 2 chess puzzles from real games, easiest first, each with a hint and a plain explanation: back rank, smothered mate, deflection and more.",
      h1: "Mate in 2 puzzles, explained", body: `
<p>In a mate in 2 you make a move, your opponent makes the best reply they have, and you give checkmate. These six come from real games and go from easy to hard. Each shows a different idea.</p>
<h2>How to solve a mate in 2</h2>
<ul><li><b>Start with checks.</b> In all six below, the first move is a check, because it leaves few replies to work out.</li><li><b>Count the king's free squares.</b> If its own pieces block most of them, a mate is close.</li><li><b>Include moves that give something away.</b> Three of these six start by giving up a piece.</li><li><b>Find the reply before you move.</b> If you can't name your opponent's best answer, you haven't solved it yet.</li></ul>
<h2>Six puzzles</h2>
${MATES.map(card).join("\n")}` },
    { dir: "learn/chess-forks", nav: "Chess fork puzzles", title: "Chess fork puzzles: six examples explained | King Walk",
      desc: "What a fork is in chess and how to spot one, with six puzzles from real games: knight, queen, pawn, rook and bishop forks, each with its solution explained.",
      h1: "Chess forks, explained with puzzles", body: `
<p>A fork is one piece attacking two things at once. Your opponent has one move, so they can save only one of them. Knights are famous for it, but every piece can do it, even a pawn.</p>
<h2>How to spot a fork</h2>
<ul><li><b>Look for loose pieces.</b> A piece nobody protects is half of a fork already.</li><li><b>Look at the king.</b> When one of the two targets is the king, the other side has to deal with the check first.</li><li><b>For knights, look at colours.</b> A knight attacks only squares of the opposite colour to the one it stands on, so its two targets always stand on the same colour.</li><li><b>Check the landing square.</b> A fork fails if the forking piece can simply be taken.</li></ul>
<h2>Six puzzles</h2>
${FORKS.map(card).join("\n")}` },
  ];
}

/* ---------- writing them ---------- */
function build(siteDir, site) {
  site = (site || "").trim(); if (site && !site.endsWith("/")) site += "/";
  const symbols = (page.match(/<symbol id="pc-[\s\S]*?<\/symbol>/g) || []).join(""), all = pages();
  let store = "";
  try { const c = JSON.parse(fs.readFileSync(path.join(siteDir, "config.js"), "utf8").match(/KING_WALK_CONFIG = (\{.*\});/)[1]); if (c.appLive && c.appStoreId) store = "https://apps.apple.com/app/id" + encodeURIComponent(c.appStoreId); } catch (e) {}
  for (const p of all) {
    const up = "../".repeat(p.dir.split("/").length), url = site + p.dir + "/";
    const others = all.filter(o => o !== p).map(o => `<li><a href="${up}${o.dir}/">${o.nav}</a></li>`).join("");
    const boards = p.body.includes('class="bd"');
    const play = `<a class="play" href="${up}"><img src="${up}icons/icon-192.png" alt=""><span><b>King Walk: Chess Puzzles</b><small>Free in your browser, no account needed</small></span><span class="go">Play</span></a>`;
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
${site ? `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${site}og.png">\n<meta name="twitter:card" content="summary_large_image">\n` : ""}<meta property="og:type" content="article"><meta property="og:title" content="${esc(p.h1)}"><meta property="og:description" content="${esc(p.desc)}">
<link rel="icon" href="${up}icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${up}icons/favicon-48.png" sizes="48x48" type="image/png">
<style>
:root{--bg:#edf1ef;--card:#fff;--ink:#16302c;--muted:#56645f;--accent:#1c7868;--line:#d5ddd9}
@media (prefers-color-scheme:dark){:root{--bg:#111817;--card:#1a2321;--ink:#e9efec;--muted:#9fb0aa;--accent:#56c2ad;--line:#2c3936}}
@font-face{font-family:Fredoka;font-weight:600;font-display:swap;src:url(${up}fonts/fredoka-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:400;font-display:swap;src:url(${up}fonts/nunito-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:700;font-display:swap;src:url(${up}fonts/nunito-latin-700-normal.woff2) format("woff2")}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 Nunito,system-ui,-apple-system,sans-serif;padding:max(24px,env(safe-area-inset-top)) 16px 48px}
main{max-width:660px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:24px 22px}
h1,h2,h3{font-family:Fredoka,system-ui,sans-serif;font-weight:600;line-height:1.2}h1{font-size:30px;margin:4px 0 6px}h2{font-size:22px;margin:30px 0 6px}h3{font-size:19px;margin:0}
a{color:var(--accent);font-weight:700}.muted{color:var(--muted);font-size:15px}footer{margin-top:28px;padding-top:16px;border-top:1px solid var(--line)}
article{margin:26px 0;padding-top:22px;border-top:1px solid var(--line)}article p{margin:8px 0}
.bd{display:block;width:100%;max-width:440px;margin:12px auto;border:6px solid #24443d;border-radius:12px;box-sizing:border-box}.bd text{font:700 20px Nunito,sans-serif;fill:#3d5636}
summary{cursor:pointer;color:var(--accent);font-weight:700;padding:6px 0}
.play{display:flex;align-items:center;gap:14px;margin:26px 0 10px;padding:14px 16px;border-radius:18px;background:#1c7868;color:#fdfbf2;text-decoration:none;box-shadow:0 4px 0 #0f4a40}
.play img{width:52px;height:52px;border-radius:13px;flex:none}.play span:first-of-type{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25}
.play b{font:600 19px Fredoka,system-ui,sans-serif}.play small{font-size:15px;opacity:.85}
.play .go{flex:none;padding:9px 18px;border-radius:12px;background:#f2c230;color:#16302c;font:600 17px Fredoka,system-ui,sans-serif;box-shadow:0 3px 0 #b48a12;white-space:nowrap}
@media (max-width:380px){.play{flex-wrap:wrap}.play .go{width:100%;box-sizing:border-box;text-align:center}}
</style></head><body>
${boards ? `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${symbols}</defs></svg>\n` : ""}<main>
<h1>${esc(p.h1)}</h1>${p.body}
${play}
${store ? `<p>Also <a id="app" href="${store}">on the App Store</a> for iPhone and iPad, with widgets and a daily reminder.</p>\n` : ""}<h2>More to read</h2>
<ul>${others}</ul>
<footer class="muted">${boards ? 'The positions come from the public-domain <a href="https://database.lichess.org/#puzzles">Lichess puzzle database</a>. King Walk is not made or endorsed by Lichess.<br>' : ""}<a href="${up}support.html">Support</a> · <a href="${up}privacy.html">Privacy</a></footer>
</main>
<script src="${up}config.js"></script>
<script>/* the page view, and a tap on the App Store link (GoatCounter, testing/STATS.md) */
(function(){var c=(window.KING_WALK_CONFIG||{}).goatcounter,a=document.getElementById("app");if(!c)return;
var s=document.createElement("script");s.async=true;s.src="https://gc.zgo.at/count.js";s.dataset.goatcounter=c;document.head.appendChild(s);
if(a)a.addEventListener("click",function(){try{window.goatcounter.count({path:"king-walk/promo/learn/tap",title:"promo/learn/tap",event:true})}catch(e){}})})();</script>
</body></html>
`;
    fs.mkdirSync(path.join(siteDir, p.dir), { recursive: true }); fs.writeFileSync(path.join(siteDir, p.dir, "index.html"), html);
  }
  const sm = path.join(siteDir, "sitemap.xml");
  if (site && fs.existsSync(sm)) fs.writeFileSync(sm, fs.readFileSync(sm, "utf8").replace("</urlset>", all.map(p => `  <url><loc>${site}${p.dir}/</loc></url>\n`).join("") + "</urlset>"));
  console.log("reading pages: " + all.map(p => p.dir + "/").join(", "));
}
module.exports = { MATES, FORKS, puzzle, build };
if (require.main === module) { if (!process.argv[2]) { console.error("usage: node scripts/learn.js <built site folder> [<site URL>]"); process.exit(1); } build(process.argv[2], process.argv[3]); }
