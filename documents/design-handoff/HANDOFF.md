# Design handoff: UI cho sora-bible-trivial

> Đọc file này trước khi code UI. Thiết kế đi kèm `01-game-design.md` (GDD 1.1) và `02-system-design.md` (1.1). Theo `AGENTS.md`: đề xuất kế hoạch, chờ xác nhận rồi mới sửa code; code, comment viết tiếng Anh.

## 1. Nguồn gốc (source of truth)

| Thứ | Ở đâu | Ghi chú |
|---|---|---|
| Design system | Artifact claude.ai "sora-bible-trivial" (riêng tư): https://claude.ai/code/artifact/70bc6154-1dd3-49ee-a0f5-c0279a3af2c2 | Bản gốc. Folder `design-system/` ở đây là bản chụp ngày 2026-12-05 |
| Màn hình (Design canvas) | Artifact "sora-bible-trivial — Host screens" (riêng tư): https://claude.ai/artifact/AF6rF3aGLERgS2ZFfFMZ6B | 28 artboard: Display, Controller, Player, Board 36/48/60. Danh sách ở `screens.md` |
| Asset | `assets/` ở đây | Icon SVG, ảnh pack Giáng Sinh, avatar nhân vật |
| Tranh nền board | `documents/background.png` (của dự án, đã có) | Trong pack gọi là `board-scene.png` |

Khi design system đổi trên claude.ai, chép lại folder `design-system/` từ artifact.

## 2. Folder này có gì

```
design-handoff/
  HANDOFF.md                  ← file này
  screens.md                  ← từng màn: phase, vai trò, component dùng
  design-system/
    README.md                 ← brand book: nguyên tắc, màu, chữ, quy tắc projector, bản dịch 1925
    theme-packs.md            ← slot thay theo dịp, pack Giáng Sinh, pack Phục Sinh dự kiến
    tokens.json               ← token gốc (màu theo theme light / dark / christmas, spacing, radius, shadow, type)
    tokens.css                ← token đã compile thành CSS variable ([data-theme="…"])
    components/
      bundle.js               ← bản tham chiếu của component (React, classic script, window.Sbt) — KHÔNG import trực tiếp
      bundle.css              ← CSS của component (class sbt-*): dùng được gần như nguyên
      index.d.ts              ← props của từng component
      <Component>.md          ← hướng dẫn dùng từng component
  assets/
    icons/*.svg               ← 11 icon pixel 12×12 (ink #141a26); trong code dùng path từ bundle.js để đổi màu theo currentColor
    pack-giang-sinh/          ← pack.json, hero-dark.png, pattern-stars-dark.png, finish-stable.png, 6 avatar nhân vật
```

## 3. Cách đưa vào code (gợi ý, cần xác nhận)

1. **Token:** import `tokens.css` một lần ở entry (`src/main.tsx`). Theme đặt bằng `data-theme` trên root của từng app:
   - Display (máy chiếu) và Player (phone): `data-theme="christmas"` (lấy từ `pack.defaultTheme`).
   - Host Controller (laptop): `data-theme="light"`.
2. **Font:** Google Fonts `Be Vietnam Pro` (400–700) và `Pixelify Sans` (chỉ cho wordmark). Mọi thông tin, kể cả số (điểm, timer, số ô), dùng Be Vietnam Pro với `font-variant-numeric: tabular-nums`.
3. **Component:** viết lại thành TSX trong `src/ui/` (hoặc nơi system design 5.2 chỉ định), giữ nguyên tên class `sbt-*` để dùng `bundle.css`. `bundle.js` là bản tham chiếu logic/markup, props theo `index.d.ts`:
   `Button, Panel, Icon, RoomCode, TeamChip, TeamToken, BoardTile, TileLegend, StarPath, Timer, AnswerButton, PackDrop`.
4. **Display:** thiết kế ở khung logic 1280×720, phóng theo viewport (vd. `transform: scale(min(vw/1280, vh/720))`), giữ đúng tỉ lệ 16:9.
5. **Board:** bố cục theo `components/BoardTile.md`: 36 ô = 4 hàng × 9 (avatar treo dưới ô, có tên); 48 = 6 × 8 và 60 = 6 × 10 (avatar nằm trong ô). Đường rắn bò bắt đầu từ góc dưới phải; Xuất phát ở hàng dưới (nhãn bên dưới), Cổng đích (ô N−1) và Đích (ô N) ở hàng trên (nhãn bên trên). Loại ô lấy từ dữ liệu board của pack.
6. **Ngôi sao dẫn lối (`StarPath`):** hiển thị của phase `ROLL`; luôn dừng ở `turn.diceResult`, chạy ~2.5s, bỏ hiệu ứng khi `prefers-reduced-motion` hoặc khi vào lại giữa chừng (system design 9.4). Tên nội bộ (`diceType`, `diceResult`, `ROLL`) giữ nguyên.
7. **Pack:** đọc `pack.json` (theme, hero, pattern, nhãn Xuất phát/Đích, icon Đích, đội và avatar). Board thật không phụ thuộc tranh nền; tranh chỉ là nền phủ tối 66%.

## 4. Quy tắc không được làm sai

- Chữ Kinh Thánh theo **Kinh Thánh Tin Lành bản dịch 1925**: kẻ chăn chiên (không "mục đồng"), con trẻ (không "Hài Nhi"), thầy bác sĩ ở đông phương (không "đạo sĩ"), tin lành, An-ne, Giăng Báp-tít, Phao-lô.
- Không dùng chữ/hình ảnh xúc xắc, vòng quay, máy đánh bạc, "bốc thăm", "Chúa chọn". Nút là **Dẫn lối**, vai trò là **Người dẫn lối**.
- Phone **không bao giờ** hiện nội dung câu hỏi; mặc định chỉ hiện A/B/C/D.
- Màu ô board (`tile-*`) giữ nguyên ở mọi theme; màu ngữ nghĩa (`grass` đúng/đi tiếp, `berry` sai/thử thách, `sun` dẫn lối/Cơ hội) không đổi theo pack.
- Không phân biệt bằng màu đơn thuần: đội luôn có tên + avatar, đúng/sai luôn có icon ✓/✗.
- Chế độ một màn hình: Controller ẩn đáp án đúng tới `REVEAL`.
