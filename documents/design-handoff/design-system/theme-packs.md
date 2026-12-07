# Theme packs

Each event (Christmas, Thương Khó & Phục Sinh, …) is a **theme pack**: one JSON file plus 3–5 pixel images. The components, colours and type stay the same at every event; only the slots below change. A new event costs some art and one JSON file, not a redesign.

## What a pack may change — and what it may not

| Slot | Changes per pack | Where it shows |
| --- | --- | --- |
| `name` | yes | Lobby title, winner screen (`title` style) |
| `defaultTheme`, `themeSwitch` | yes | Light, Dark or the pack's own theme for the whole evening, or a switch mid-game |
| `heroArt` | yes | Lobby (beside `RoomCode`) and the winner screen |
| `boardPattern` | yes | Behind the board track |
| `finish.label`, `finish.icon` | yes | `BoardTile kind="finish"`: `label`, `iconSrc` |
| `start.label`, `start.icon` | optional | `BoardTile kind="start"` |
| `leadGlyph` | optional | `StarPath` `iconSrc` (default: the star) |
| `cards.chanceTitle`, `cards.challengeTitle` | yes | `Panel` tone sun / berry titles |
| Colour tokens (`grass`, `berry`, `sun`, `sky`, teams) | **no** | Meanings stay fixed so players never relearn them |
| Buttons, answers, timer, room code, pack upload | **no** | Functional UI is identical at every event |
| `teams` (names + character avatars) | yes | A pack may bring its own character set (Giáng Sinh: Chăn Chiên, Bác Sĩ…); otherwise the apostle set |
| A pack theme (e.g. `christmas`) | yes, as a named theme in tokens | Same token names and meanings, retuned to the pack's palette; contrast rules still apply |

## Asset specs

All art is pixel art on whole-pixel grids, exported at 4× with nearest-neighbour scaling (no smoothing), PNG with transparency unless noted.

- **heroArt**: 320 × 180 grid → export 1280 × 720. Shown at an integer scale (×4 on 1280-wide, ×6 on a 1920 × 1080 projector). Keep the left half calm and low-detail (the room code and team list sit there); put the focal subject in the right third. Provide `light` and `dark` versions if the pack uses both themes. Opaque background is fine here.
- **boardPattern**: 32 × 32 tileable grid → export 128 × 128. One colour on transparent, very low contrast against paper (≤ 1.3:1) so tiles and pawns stay readable. Provide `light` and `dark`.
- **finish.icon / start.icon / leadGlyph**: 12 × 12 grid → export 48 × 48, single ink `#141a26`, transparent. Shown at 24px on tiles and 36px in the star row. Must read at 24px: a silhouette, not a scene.
- File names: lowercase, hyphens, no spaces (`hero-light.png`, `finish-stable.png`).

## Pack file

```json
{
  "id": "giang-sinh-2026",
  "name": "Đường Đến Bết-lê-hem",
  "defaultTheme": "christmas",
  "themeSwitch": null,
  "heroArt": { "christmas": "hero-dark.png" },
  "boardPattern": { "christmas": "pattern-stars-dark.png" },
  "start": { "label": "Na-xa-rét" },
  "finish": { "label": "Bết-lê-hem", "icon": "finish-stable.png" },
  "leadGlyph": null,
  "cards": { "chanceTitle": "Quà của bác sĩ", "challengeTitle": "Thử thách của kẻ chăn chiên" }
}
```

`themeSwitch` is `null`, `{"to": "light", "at": "half"}` (when the first team passes the middle of the board) or `{"to": "light", "at": "winner"}`. Switch themes with a single instant change of `data-theme` on `<html>`, no fade.

## Pack 1 — Giáng Sinh: Đường Đến Bết-lê-hem

**Built**: Assets › Pack-GiangSinh; applied in the PackGiangSinh card.

- **Theme**: `christmas` all evening — the game design's palette (night #0F1B33, pine #0B3D2E, red #B3202A, star gold #E8B73A, snow #F7F5EE) mapped onto the usual tokens. No switch.
- **Board scene**: the painted road to Bết-lê-hem; tiles follow the road.
- **heroArt**: night sky, the hills of Bết-lê-hem, the stable lit under the star.
- **Finish**: "Bết-lê-hem", stable icon. Start: "Na-xa-rét".
- **Teams**: Đoàn Chăn Chiên, Bác Sĩ, Thiên Sứ, Lữ Hành, Si-mê-ôn, An-ne, each with its pixel character.
- **Labels**: "Đoàn" for team, "Ngôi sao" for points.
- **Cards**: the game design's own labels, "Cơ hội" and "Thử thách".

## Pack 2 — Thương Khó & Phục Sinh (planned)

The story moves from night to dawn, so the pack uses the two themes that already exist instead of new colours:

- **Theme**: start in Dark (Thương Khó); `themeSwitch: {"to": "light", "at": "half"}` (Phục Sinh). The switch is the evening's big moment and costs no new design.
- **heroArt**: `dark` shows the garden of Ghết-sê-ma-nê at night or three crosses far away, kept simple and quiet; `light` shows a sunrise over the empty tomb. Avoid detailed images of suffering in a game setting.
- **boardPattern**: `dark` sparse stars; `light` small leaf or lily shapes.
- **Finish**: label "Ngôi mộ trống", tomb-with-stone-rolled-away icon.
- **leadGlyph**: optional ray-of-light glyph; keeping the star is fine.
- **Cards**: titles to be chosen with the question pack.

Art to make for Pack 2: 2 hero images, 2 patterns, 1–2 icons. Everything else is reused.
