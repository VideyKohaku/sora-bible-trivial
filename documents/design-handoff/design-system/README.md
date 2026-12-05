# sora-bible-trivial

A game engine for team trivia nights: the host loads a **question pack** and a **theme pack**, projects a race board, and everyone plays from their phones. The first audience is Protestant church groups in southern Vietnam (Tin Lành miền Nam) playing big Bible trivia evenings, like the Christmas pack *Đường Đến Bết-lê-hem*.

The look is **pixel art, made calm**: square corners, 2px outlines, hard offset shadows and a 4px grid, on a warm paper ground with plenty of air. Joy comes from a few clear colours and the moments that matter (the Dẫn lối star lighting up, a correct answer), not from decoration everywhere.

## Principles

1. **Look up, not down.** The projector is the stage; phones are remotes. Phone screens hold one decision at a time and then get out of the way.
2. **Calm by default, joyful on cue.** Paper and ink most of the time. Sun-yellow is saved for **Dẫn lối** (the glow on the star row) and Chance tiles, grass for "go / correct", berry for "challenge / wrong".
3. **Read from the back row.** Question text is 36px on the projector; scores and timers are Be Vietnam Pro bold at 32px+, and the room code is Be Vietnam Pro bold at 40px.
4. **Never colour alone.** Every team has a name and an avatar (or glyph); correct and wrong always carry ✓ / ✗ icons.
5. **Pixel, not retro kitsch.** No CRT scanlines, no 8-bit sound by default, no gradients, no glow, no emoji, no purple-blue AI gradients. One outline weight, one shadow direction (down).

## Voice (Vietnamese UI)

- Short, warm, plain. Verb first on buttons: **Bắt đầu**, **Dẫn lối**, **Gửi đáp án**, **Tải file mẫu**.
- Sentence case; no exclamation marks except the winner screen.
- **All Bible wording follows Kinh Thánh Tin Lành, bản dịch 1925 (Bản Truyền Thống)**: names, places and terms as that translation writes them. Use its words, not later or Catholic ones:

  | Use (bản 1925) | Not |
  | --- | --- |
  | kẻ chăn chiên | mục đồng |
  | con trẻ (Lu-ca 2:12) | Hài Nhi |
  | thầy bác sĩ ở đông phương (Ma-thi-ơ 2:1) | đạo sĩ, nhà thông thái |
  | tin lành (Lu-ca 2:10) | tin vui |
  | Giăng Báp-tít, Phao-lô (Sau-lơ), Ma-ri, An-ne | Gioan Tẩy Giả, Phaolô, Maria, Anna |

  Quotes on screen are the 1925 text word for word, with the reference (Ma-thi-ơ 2:11). Check new wording against the printed Bible before an event.
- Game words stay consistent: *phòng* (room), *đội* (team), *ô* (tile), *Cơ hội* (chance), *Thử thách* (challenge), *pack*, *host*, *dẫn lối* (the move step), *Người dẫn lối* (the player who triggers it).
- Moving is **dẫn lối**, never *tung xúc xắc*. Don't say or imply that God chooses the number, and don't use *bắt thăm* / casting-lots language. No wheels, dice or slot-machine reels anywhere in the UI.

## Colour

Two themes from the same tokens: **Light (hall)** for bright rooms and **Dark (projector)** for dim rooms. The first theme is the fallback.

| Role | Tokens | Rule |
| --- | --- | --- |
| Ground | `paper-100`, raised `paper-200`, sunken `paper-050` | Most of every screen. |
| Text | `ink`, `ink-muted` | Both pass 4.9:1+ on every paper in both themes. |
| Outline & shadow | `line`, `shadow-ink` | 2px outline (`border-thin`), hard drop (`pixel-sm/md/lg`). |
| Go / correct / Start tile | `grass`, `on-grass`, `grass-soft`, `grass-ink` | One primary action per screen. |
| Info / focus / Finish tile / whose turn | `sky`, `on-sky`, `sky-soft`, `focus` | Focus ring is 3px sky, 4px outside the outline. |
| Dẫn lối / Chance tile | `sun`, `sun-ink`, `sun-soft` | Never sun as text on paper; use `sun-ink`. |
| Challenge / wrong / destructive | `berry`, `on-berry`, `berry-soft`, `berry-ink` | Small doses. |
| Teams | `team-1` … `team-6` | Fixed in both themes. White text on teams 2, 3, 5; ink `#141a26` on teams 1, 4, 6. |

Text on any `-soft` fill is `ink`. Teams 3 and 6 (green, teal) are close in lightness; the glyph and name on the token tell them apart.

## Projector rules

The host screen is projected, often in a lit church hall: blacks turn grey, pastels wash to white, thin lines vanish. So:

- **Vivid fill, dark text.** Grass, sun and berry are saturated, and text on them is dark ink (`on-grass`, `on-berry`), not white. Only sky and teams 2, 3, 5 keep white text.
- **Soft fills are saturated, not pastel.** `grass-soft`, `sky-soft`, `sun-soft`, `berry-soft` stay visibly coloured on a weak beam. Text on them is always `ink`.
- **Coloured text uses `-ink` tokens** (`grass-ink`, `berry-ink`, `sun-ink`), never the fill colour.
- **Paper is near-white, ink is near-black.** Light `paper-200` is pure white; Dark uses true-black shadows and a bright outline (`line`, 7:1) so frames stay visible.
- **States never rely on hue alone**: ✓ / ✗ icons, team glyphs, the lifted Dẫn lối star.
- Test on the real projector with the room lights on before the event; if it's dim, switch to Dark.

## Type

- **Sans** (`--font-sans`: Be Vietnam Pro) carries ALL information: sentences, titles, questions, and every number — scores, timers, tile and star numbers, ranks, room codes, A/B/C/D. Numbers use tabular numerals so they don't jitter while counting.
- **Pixel** (`--font-pixel`: Pixelify Sans → VT323 → monospace): the wordmark and decorative brand moments only. Never for information.
- Both are Google Fonts, loaded by `components/bundle.css`; no font files are stored here.
- Why the split: pixel faces handle stacked Vietnamese marks (ề, ữ, ậ) poorly or not at all. Before using the pixel face for any Vietnamese word, test it with *Đường Đến Bết-lê-hem*.

Styles: `pixel-hero` 72 (wordmark only); `room-code` 40, `number` 32 (tabular) (Be Vietnam Pro bold, wide tracking), `question` 36, `title` 28, `heading` 20, `body-lg` 18, `body` 16, `label` 14, `caption` 12.

## Shape, space, depth

- **4px grid.** Every size, gap and offset is a `space-*` step.
- **Square corners** (`radius-0`). The pixel frame's corners are notched by drawing the outline as four offset shadows — use the `.sbt-frame` class, don't use `border` + `border-radius`.
- **Hard shadows only**, straight down: `pixel-sm` (2px) chips, `pixel-md` (4px) buttons and tiles, `pixel-lg` (8px) cards. Pressed = moves down by its shadow depth and the shadow disappears.
- **Motion** is stepped and short (60ms `steps(1)` on press). The one long motion is the Dẫn lối glow: it steps from star to star, slowing down, and stops in about 2.5s. Each step is an instant jump (no fades or blur), so it stays pixel. Respect reduced motion.

## Team avatars

Each team plays as a Bible character, shown as a small pixel portrait. The default set is the apostles (Phi-e-rơ, Giăng, Gia-cơ, Anh-rê, Phi-líp, Thô-ma…); a pack may bring its own set (Giáng Sinh: Chăn Chiên, Bác Sĩ, Thiên Sứ, Lữ Hành, Si-mê-ôn, An-ne). The avatar marks the team on the board (`BoardTile` pawns) and on the scoreboard (`TeamChip`); the team colour sits behind it.

Spec for generating them:

- **16 × 16 pixel grid**, head and shoulders, facing front, centred. Export as PNG at 4× (64 × 64) with nearest-neighbour scaling; the UI shows it at 32px (and 64px on big moments), always a whole multiple so pixels stay square.
- **Transparent background.** The team colour fills the square behind it, so one avatar set works for any team colour.
- **Same style across the set:** 1 dark outline/eye colour (`#141a26`), 2–3 skin tones, hair and beard in browns/greys, robes in muted earth tones (cream, brown, olive, slate). Avoid robes in a team colour; no text. Attributes that name the character (a crown, a halo, a staff) are welcome.
- Make each character recognisable by silhouette and attribute (Phao-lô's scroll, Giăng Báp-tít's camel-hair cloak, Ma-ri's veil, a crown, a staff), not by colour.
- Until a team has an avatar, its `glyph` (one letter) shows instead. `Sbt.sampleAvatar(i)` draws placeholder portraits for prototypes only.

## Iconography

Eleven 12×12 pixel glyphs (Assets › Icons, and the `Icon` component): star, question, flag, phone, upload, users, clock, gift, alert, check, cross. Show at 12, 24 or 48px only so pixels stay square. Board meanings: flag = Start, star = Finish and the Dẫn lối stars, gift = Cơ hội, alert = Thử thách.

There is no logo yet; the wordmark is the name set in the pixel face.

## Screens and the components they use

- **Host · create room**: `Panel`, `PackDrop` (question pack, theme pack), `Button` (Tải file mẫu, Bắt đầu).
- **Host · lobby**: `RoomCode`, `TeamChip` list, `Button` (Khoá phòng = danger, Bắt đầu = primary).
- **Host · board**: `BoardTile` track with team pawns (avatar + name on the tile's edge), `TeamChip` scoreboard (active = whose turn), `Timer`, question in the `question` style, `StarPath` for Dẫn lối, `Panel` tone sun / berry for Chance and Challenge cards.
- **Phone · remote**: team header (`TeamChip`), `AnswerButton` ×4, `Button size="lg"` (Gửi đáp án, and **Dẫn lối** with `variant="lead"` for the Người dẫn lối), `Timer`.

## Events and theme packs

Each event (Giáng Sinh, Thương Khó & Phục Sinh, …) only swaps a few slots: name, hero art, board pattern, Start/Finish labels and icons, card titles, and Light/Dark. Colours, components and avatars never change. Full spec and the first two packs: the **Theme packs** section.

## Using this system

Components are in `components/bundle.js` as `window.Sbt` and expect React 18 on the page; styles are in `components/bundle.css` (it also loads the two Google Fonts). Tokens compile to CSS custom properties (`var(--grass)`, `var(--space-4)`); set `data-theme="dark"` on `<html>` for the projector theme. Team colours come in as classes `sbt-team-1` … `sbt-team-6`, which set `--team` and `--on-team`.

## Product brief

Name of the app: sora-bible-trivial  Description: this app is more like a game engine allow host to insert game question pack + them pack into the web so that it can become a trivial game # Team Quiz Board Race: Game Design

> Game thi đố theo đội, đua đến đích trên board. Host chiếu board trên laptop/projector, người chơi dùng điện thoại làm remote. Game được thiết kế **tổng quát**: luật chơi cố định, nội dung (câu hỏi, thẻ, thử thách, theme) thay được theo từng dịp. Phần 8 là ví dụ cụ thể: **pack Giáng Sinh "Đường Đến Bết-lê-hem"** với bộ câu hỏi Kinh Thánh.

