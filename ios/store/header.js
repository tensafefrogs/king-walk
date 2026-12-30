// Makes the App Store header and search results art (creative assets, iOS 27 and later), also the press kit's key art:
// the King Walk icon, name and tagline in the middle, between two real puzzle boards from the game, tilted, on the
// brand's deep teal. An iPhone shows only part of the header: about the middle 56% of the width and the top 63% of the
// height (measured from a phone, December 2026). The icon, name and tagline sit inside the art safe area Apple gives for
// the universal image (1402x962 at x 1921, y 660: "Creative assets specifications" in App Store Connect Help), which
// every device shows; the boards, at the sides, may be cut. The script stops if they don't fit.
// Also the website's link preview, og.png (1200x630): the same board and tagline, laid out for a wide card.
// usage: node ios/store/header.js [--play]     Needs Playwright.
// Also Google Play's feature graphic, android/store/feature-1024x500.png (the same board and tagline, 1024x500, RGB);
// --play makes only that one.
// Output in ios/store/header/: universal-16x9.png (5244x2950, fills both placements), header-21x9.png (3840x1646)
// and search-3x2.png (3840x2560), both cut from the middle. Flattened to RGB (Apple rejects alpha).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const server = require("../../testing/server");
const { seedRandom } = require("../../testing/media");
const ROOT = path.join(__dirname, "..", "..");
const out = path.join(__dirname, "header"); fs.mkdirSync(out, { recursive: true });
const b64 = f => fs.readFileSync(path.join(ROOT, f)).toString("base64");
const font = (name, w) => `@font-face{font-family:${name};font-weight:${w};src:url(data:font/woff2;base64,${b64("fonts/" + name.toLowerCase() + "-latin-" + w + "-normal.woff2")})}`;

(async () => {
  const srv = await server.start(), b = await chromium.launch();
  // 1. the boards: puzzles mid-solve, with the move's target circled, captured large
  const shot = async seed => {
    const g = await b.newContext({ viewport: { width: 900, height: 1000 }, deviceScaleFactor: 3 });
    const gp = await g.newPage();
    await gp.route(/zgo\.at|goatcounter/, r => r.abort());
    await gp.addInitScript(seedRandom, seed);
    await gp.goto(srv.url);
    await gp.waitForFunction(() => typeof locked !== "undefined" && !locked && !done && cur, null, { timeout: 20000 });
    await gp.evaluate(() => { const m = cur.pz.moves[idx]; sel = m.slice(0, 2); paint(); });
    await gp.waitForTimeout(600);
    // the frame has rounded corners: clear the page behind it so the corners come out transparent, not page-coloured
    await gp.addStyleTag({ content: "html,body,.wrap{background:transparent!important}" });
    const img = await (await gp.$("#frame")).screenshot({ omitBackground: true });
    await g.close();
    return img;
  };
  const board = await shot(5), board2 = await shot(11);

  const playOnly = process.argv.includes("--play");
  if (!playOnly) {
  // 2. the picture
  const p = await (await b.newContext({ viewport: { width: 2622, height: 1475 }, deviceScaleFactor: 2 })).newPage();
  const mark = fs.readFileSync(path.join(ROOT, "brand/mark.svg"), "utf8").trim();
  const word = fs.readFileSync(path.join(ROOT, "brand/wordmark-on-dark.svg"), "utf8").trim();
  await p.setContent(`<!doctype html><html><head><style>${font("Fredoka", 600)}${font("Nunito", 700)}
    html,body{margin:0;width:2622px;height:1475px;overflow:hidden}
    body{background:radial-gradient(60% 80% at 50% 40%,#1f8572 0%,#165547 50%,#0e2f29 100%);position:relative}
    .grid{position:absolute;inset:0;background-image:linear-gradient(45deg,rgba(255,255,255,.035) 25%,transparent 25%,transparent 75%,rgba(255,255,255,.035) 75%),linear-gradient(45deg,rgba(255,255,255,.035) 25%,transparent 25%,transparent 75%,rgba(255,255,255,.035) 75%);
      background-size:184px 184px;background-position:0 0,92px 92px;mask-image:radial-gradient(80% 80% at 50% 50%,#000,transparent)}
    .board{position:absolute;width:860px;filter:drop-shadow(0 50px 90px rgba(0,0,0,.5)) drop-shadow(0 8px 20px rgba(0,0,0,.3))}
    .board img{display:block;width:100%}
    .b1{left:20px;top:290px;transform:perspective(2600px) rotateY(24deg) rotateX(4deg) rotate(-4deg)}
    .b2{right:20px;top:230px;transform:perspective(2600px) rotateY(-24deg) rotateX(4deg) rotate(4deg)}
    .mid{position:absolute;left:0;right:0;top:340px;z-index:1;display:flex;flex-direction:column;align-items:center;gap:32px}
    .mark{width:190px;height:190px;filter:drop-shadow(0 20px 40px rgba(0,0,0,.35))}.mark svg{width:100%;height:100%}
    .word svg{width:680px;height:auto;display:block;margin:-24px 0 -12px}
    .tag{font:600 52px/1.12 Fredoka,sans-serif;color:#fdfbf2;margin:0;letter-spacing:-.01em;text-align:center}.tag b{color:#f2c230;font-weight:600}
    </style></head><body><div class="grid"></div>
    <div class="board b1"><img src="data:image/png;base64,${board.toString("base64")}"></div>
    <div class="board b2"><img src="data:image/png;base64,${board2.toString("base64")}"></div>
    <div class="mid"><div class="mark">${mark}</div><div class="word">${word}</div><p class="tag">Chess puzzles that <b>fight back.</b></p></div>
    </body></html>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  // Apple's safe area, in this page's pixels (the picture is drawn at 2x)
  const outside = await p.evaluate(() => [...document.querySelectorAll(".mark,.word svg,.tag")].filter(e => {
    const range = document.createRange(); range.selectNodeContents(e);
    const q = e.matches(".tag") ? range.getBoundingClientRect() : e.getBoundingClientRect();
    return q.left < 1921 / 2 || q.right > (1921 + 1402) / 2 || q.top < 660 / 2 || q.bottom > (660 + 962) / 2;
  }).map(e => { const q = e.getBoundingClientRect(); return [e.className.baseVal ?? e.className, q.left, q.right, q.top, q.bottom].join(" "); }));
  if (outside.length) throw new Error("outside Apple's art safe area: " + outside.join("; "));
  await p.screenshot({ path: path.join(out, "raw-16x9.png") });

  // 3. the link preview: 1200x630, drawn at 2x
  const o = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })).newPage();
  await o.setContent(`<!doctype html><html><head><style>${font("Fredoka", 600)}${font("Nunito", 700)}
    html,body{margin:0;width:1200px;height:630px;overflow:hidden}
    body{background:radial-gradient(80% 110% at 25% 40%,#1f8572 0%,#165547 50%,#0e2f29 100%);position:relative;font-family:Nunito,sans-serif}
    .board{position:absolute;left:640px;top:70px;width:560px;transform:perspective(1800px) rotateY(-14deg) rotateX(4deg) rotate(3deg);
      filter:drop-shadow(0 30px 50px rgba(0,0,0,.5))}
    .board img{display:block;width:100%}
    .side{position:absolute;left:76px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:22px}
    .mark{width:112px;height:112px}.mark svg{width:100%;height:100%}
    .word svg{width:440px;height:auto;display:block}
    .tag{font:600 44px/1.1 Fredoka,sans-serif;color:#fdfbf2;margin:0}.tag b{color:#f2c230;font-weight:600}
    .chips{display:flex;gap:12px}.chips span{font:700 21px Nunito,sans-serif;color:#fdfbf2;background:rgba(253,251,242,.12);padding:8px 16px;border-radius:999px}
    .chips span:first-child{background:#f2c230;color:#16302c}</style></head><body>
    <div class="board"><img src="data:image/png;base64,${board.toString("base64")}"></div>
    <div class="side"><div class="mark">${mark}</div><div class="word">${word}</div><p class="tag">Chess puzzles that<br><b>fight back.</b></p>
      <div class="chips"><span>53,000 puzzles</span><span>A daily puzzle</span><span>Free</span></div></div></body></html>`);
  await o.evaluate(() => document.fonts.ready); await o.waitForTimeout(300);
  await o.screenshot({ path: path.join(ROOT, "og.png") });
  execFileSync("python3", ["-c", `
from PIL import Image
d='${out}'
im=Image.open(d+'/raw-16x9.png').convert('RGB').resize((5244,2950),Image.LANCZOS)
im.save(d+'/universal-16x9.png')
W,H=im.size
def cut(w,h,size,name):
    x,y=(W-w)//2,(H-h)//2
    im.crop((x,y,x+w,y+h)).resize(size,Image.LANCZOS).save(d+'/'+name)
cut(W,round(W*9/21),(3840,1646),'header-21x9.png')
cut(round(H*3/2),H,(3840,2560),'search-3x2.png')
`]);
  fs.unlinkSync(path.join(out, "raw-16x9.png"));
  console.log("saved to", out);
  }

  // 4. Google Play's feature graphic: 1024x500, drawn at 2x then made exactly that size; the words kept in the middle
  // area (Play may cut the edges or put a play button over the centre on some screens, so nothing sits there alone)
  const f = await (await b.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 2 })).newPage();
  const fmark = fs.readFileSync(path.join(ROOT, "brand/mark.svg"), "utf8").trim();
  const fword = fs.readFileSync(path.join(ROOT, "brand/wordmark-on-dark.svg"), "utf8").trim();
  await f.setContent(`<!doctype html><html><head><style>${font("Fredoka", 600)}${font("Nunito", 700)}
    html,body{margin:0;width:1024px;height:500px;overflow:hidden}
    body{background:radial-gradient(80% 110% at 25% 40%,#1f8572 0%,#165547 50%,#0e2f29 100%);position:relative}
    .board{position:absolute;left:560px;top:40px;width:420px;transform:perspective(1800px) rotateY(-14deg) rotateX(4deg) rotate(3deg);
      filter:drop-shadow(0 26px 44px rgba(0,0,0,.5))}
    .board img{display:block;width:100%}
    .side{position:absolute;left:70px;top:0;bottom:0;width:460px;display:flex;flex-direction:column;justify-content:center;gap:18px}
    .mark{width:92px;height:92px}.mark svg{width:100%;height:100%}
    .word svg{width:380px;height:auto;display:block}
    .tag{font:600 40px/1.1 Fredoka,sans-serif;color:#fdfbf2;margin:0}.tag b{color:#f2c230;font-weight:600}</style></head><body>
    <div class="board"><img src="data:image/png;base64,${board.toString("base64")}"></div>
    <div class="side"><div class="mark">${fmark}</div><div class="word">${fword}</div><p class="tag">Chess puzzles that<br><b>fight back.</b></p></div>
    </body></html>`);
  await f.evaluate(() => document.fonts.ready); await f.waitForTimeout(300);
  const playOut = path.join(ROOT, "android", "store"), raw = path.join(playOut, "raw-feature.png");
  await f.screenshot({ path: raw });
  await b.close(); srv.close();
  execFileSync("python3", ["-c", `
from PIL import Image
Image.open('${raw}').convert('RGB').resize((1024,500),Image.LANCZOS).save('${path.join(playOut, "feature-1024x500.png")}')
`]);
  fs.unlinkSync(raw);
  console.log("saved", path.join(playOut, "feature-1024x500.png"));
})();
