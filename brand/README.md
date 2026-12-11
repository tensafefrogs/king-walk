# King Walk brand pack

The King Walk name, logo, icon and chess pieces are all rights reserved (unlike the code, which is MIT; see `LICENSE`). Press and reviewers may use them to write about King Walk.

## Logo

| File | Use |
|---|---|
| `mark.svg`, `mark-1024.png` | The icon on its own, with rounded corners. |
| `mark-square.svg` | Square corners, for places that round the corners themselves (iOS home screen). |
| `mark-maskable.svg` | Extra padding, for Android adaptive icons. |
| `logo.svg`, `logo.png` | Icon plus name, for light backgrounds. |
| `logo-on-dark.svg`, `logo-on-dark.png` | Icon plus name, for dark backgrounds. |
| `wordmark.svg`, `wordmark-on-dark.svg` | The name on its own. The letters are outlines, so no font is needed. |

The icon is a white king about to step up a staircase of board squares, on gold: a 2x2 grid with dark and cream squares below and a dark square above on the right, and the king in the empty top-left cell. It shows the name: a king walk is a king marching up the board. Everything sits on the grid: the king is centred on his column, the top of his crown meets the top of the square beside him, and the gap under him is the same as between the squares. The cross rises above the line. The large icon uses the king as he looks on the board (shaded); the favicon, the game's header and other small sizes use the flat, outlined king, which stays crisp at 16 and 32 pixels.

All of these (the icon, its square and maskable versions, the logos, the website icons, the favicon in 16 to 96 px and `favicon.ico` for search results, and the icon in the game's header) are drawn by `node scripts/icon.js` from a few numbers at the top of it. Then run `node ios/scripts/art.js` for the app icon and `node ios/store/header.js` for the header art and `og.png`.

Rules of thumb:

- Keep clear space around the logo equal to one square of the grid.
- Do not go below 24 px for the icon or 120 px wide for the full logo.
- Do not recolor the tiles, rotate the icon, or put the gold icon on a yellow background.

## Colors

| Name | Hex | Use |
|---|---|---|
| Gold | `#f2c230` | Icon background, hints, celebration |
| Ink | `#16302c` | Icon tiles, name on light backgrounds |
| Cream | `#fdfbf2` | Icon tiles, white pieces, name on dark backgrounds |
| Teal | `#1c7868` | Buttons and links (light theme) |
| Deep teal | `#143f38` | Preview image background |
| Mint | `#56c2ad` | Buttons and links (dark theme) |
| Page | `#edf1ef` / `#111817` | Page background, light / dark |
| Board light | `#eceed8` | Light squares |
| Board dark | `#7c9d70` | Dark squares |
| Board frame | `#24443d` | Frame around the board |
| Good | `#1f7a3c` | Solved, rating up |
| Bad | `#b23a30` | Wrong move, rating down |

## Type

- **Fredoka** (500, 600, 700) for the name, headings, buttons and numbers.
- **Nunito** (400, 600, 700, 800) for body text.

Both are in `../fonts/` under the SIL Open Font License.

## Chess pieces

`pieces/` holds the twelve pieces as separate SVG files on a 100 x 100 grid: `wk`, `wq`, `wr`, `wb`, `wn`, `wp` for White and `bk` to `bp` for Black. They are original to this project. White pieces are cream with an ink outline. Black pieces are slate (`#38454b`) with a near-black outline. Each has a darker right side for depth. The king has a bold cross and the queen a fan of five balls, so the two read apart at a glance (redrawn in December 2026; the old pair looked alike on a phone). The board draws the same pieces (`index.html`, the `pc-` symbols; `testing/parity.js` checks they match).

`icon-king.svg` is the king the app icon and logo are drawn from (`scripts/icon.js`): the king as it was when the icon was made, kept apart so redrawing the board's king doesn't change the icon.

## Preview image

`../og.png` (1200 x 630) is the image shown when the link is shared, made by `node ios/store/header.js` with the store header art. Tagline: "Chess puzzles that fight back."
