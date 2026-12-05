# State of the Union: handoff cho session mới

> Cập nhật: 2026-12-06 (khung app tới lobby đã commit; session sau bắt đầu **Phase 3**). Đọc file này trước, rồi `01-game-design.md` (GDD 1.1), `02-system-design.md` (1.1) và `design-handoff/HANDOFF.md`.
> Trả lời người dùng bằng **tiếng Việt**. Tuân thủ `AGENTS.md`: thay đổi thiết kế sản phẩm/kỹ thuật phải **review và chờ xác nhận** trước khi sửa tài liệu hay code; code/comment/SQL viết tiếng Anh.

## 1. Dự án
Game đố vui theo đội, đua trên board (pack Giáng Sinh "Đường Đến Bết-lê-hem"). Host Controller trên laptop, Display chiếu máy chiếu, phone là remote. React 19 + Vite + TS + Tailwind 4, Supabase (realtime), deploy ưu tiên **Vercel**. Chế độ **Local** (BroadcastChannel + localStorage, một trình duyệt nhiều tab) khi không có `.env`.

## 2. Quyết định đã chốt (2026-12-05 → 06)
- **Code cũ không dùng lại.** Mục tiêu: dựng app mới theo GDD 1.1 + system design 1.1 + design handoff. Code cũ (HostApp, PlayerApp, DisplayView, engine 1.0, pack.ts, themeAssets) **đã xóa**; tra lại qua git history nếu cần.
- **Từ ngữ theo Kinh Thánh bản 1925** (kẻ chăn chiên, con trẻ, thầy bác sĩ ở đông phương, tin lành, An-ne...). Đã sửa GDD, `theme-packs.md`, bộ câu hỏi.
- **Styling: chuyển design system của handoff sang Tailwind** (không dùng `bundle.css`). `bundle.css`/`bundle.js` trong handoff chỉ còn để tham chiếu. Cần cập nhật system design mục 4 và 8.6 (bỏ `[data-style="pixel"]` và SVG vẽ bằng code → `data-theme` + avatar PNG từ pack) — **chưa làm**.
- **Thứ tự:** dựng khung app trước (apps/host, player, display + ui + hooks), sau đó mới vẽ từng màn theo artboard.
- Người dùng tự vẽ 4 màn còn thiếu trên canvas: phone mất kết nối, `ROOM_EVENT`, "Vòng cuối!", biến thể phone hiện chữ đáp án.
- **So design system với artboard (đã chốt):** khối chỉ dùng ở một màn viết trong section của app; khối lặp lại (ô nhập, segmented, công tắc, thanh đầu Display/Phone, thẻ độ khó, danh sách đáp án) thêm vào `src/ui/` khi màn đầu tiên cần; `AnswerButton` (ô chữ cái 150px) và `Button size="hero"` (Dẫn lối 240px) đã sửa theo artboard phone.
- **Tên + avatar đoàn (đã làm):** host đặt ở Setup và sửa ở Lobby; avatar chỉ chọn từ `pack.avatarLibrary` (26 nhân vật trong `public/packs/giang-sinh/avatars/`), không trùng; màu đội cố định; không upload ảnh. Engine: `SET_TEAM_PROFILE` (chỉ `LOBBY`), `game/engine/teams.ts`. Phòng Local tạo trước thay đổi này thiếu `avatarLibrary`: tạo phòng mới.
- Local mode: phiên player lưu ở `sessionStorage` (mỗi tab một người); Supabase vẫn `localStorage`.
- **Thứ tự phase (chốt 2026-12-06):** làm **Phase 3 (engine luật 1.1) trước** trên Local, Phase 2 (Supabase phía client) sau. Lý do: engine là hàm thuần, tách khỏi transport; Phase 2 chỉ kiểm trọn được khi đã có lượt chơi (ân hạn 500ms, đồng hồ, kết nối lại giữa lượt). Điều kiện: Phase 3 phải có guard từ chối lệnh sai phase / sai `turn_number` / sai vai trò / đã xử lý, kèm test, để mạng thật ở Phase 2 không lộ lỗ hổng luật.
- **Thời gian (chốt 2026-12-06):** `CHOOSE_SEC` 20s, `READ_SEC` 20s, `SELECT_TARGET_SEC` 15s. Đã sửa `rules.ts`, GDD (bảng lượt + ghi chú nhịp độ 4.8), system design 7.3/14.2/15, `screens.md`. Artboard trên canvas vẫn ghi 8s.
- **Board 24 ô:** bỏ khỏi settings (chốt), chỉ còn minh họa trong GDD 8.4.
- **Link Display giữ `#display=CODE&k=KEY` (chốt 2026-12-06):** mã phòng là công khai, `KEY` (server sinh, chỉ host có) giới hạn người nhận state; mở Display cùng trình duyệt với host không cần `k=`. Nối phía client ở Phase 2.
- **Git:** commit thẳng trên nhánh hiện tại `feature/ui-design-handoff-preparation`; không dùng `feature/app-scaffold` (nhánh rỗng, cùng commit `3136faa`, có thể xóa khi người dùng đồng ý).
- Theme: Display + Player `data-theme="christmas"` (từ `pack.defaultTheme`), Host Controller `data-theme="light"`.

## 3. Git
- Nhánh làm việc: **`feature/ui-design-handoff-preparation`**. Khung app tới lobby đã commit trên nhánh này (2026-12-06). Chưa push.
- `main` (local) = `3136faa`; **`origin/main` vẫn ở `b7df41f`** (chưa push `3136faa`). Remote: `git@github.com:VideyKohaku/sora-bible-trivial.git`. Máy chưa có `gh` CLI.

## 4. Khung app: đã làm (đã commit; build + 9 test đạt; người dùng đã chơi thử Local tới lobby)
- **Xóa:** `src/components/*`, `src/game/{engine.ts,engine.test.ts,pack.ts,themeAssets.tsx}`, `src/index.css`.
- **Chuyển:** `game/questions.ts` → `game/content/questions/christmas.ts` (bỏ `timeLimitSec`/`points` cũ 20s để dùng mặc định theo độ khó, sửa từ 1925, bỏ validator trùng ở cuối file); `game/questionValidator.ts` → `game/content/validators/questionBank.ts`.
- **Asset:** `public/packs/giang-sinh/` (hero, pattern, finish icon, `avatars/` 26 nhân vật gồm cả 6 nhân vật đội mặc định, `board-scene.png` = `documents/background.png`).
- **`game/types.ts`** viết lại theo luật 1.1 (phase `CHOOSE_DIFFICULTY`, tile `gate`, `TileType` dùng tên của design system: `point`, `room`...; `TeamState.color: TeamNumber 1–6`, `avatar`; `GamePack` theo theme-packs + `boards: Partial<Record<36|48|60, TileDef[]>>` + `avatarLibrary`; `TeamPreset` chỉ có `tokenKey`, ảnh lấy từ kho).
- **`game/rules.ts`** (hằng số 7.3 + `suggestedSetup`), **`game/state.ts`** (`defaultSettings`, `createInitialState`), **`game/content/packs/christmas.ts`** (boards/zones/thẻ/thử thách/sự kiện **để trống tới Phase 3**).
- **`game/engine/reduce.ts`** tối thiểu: `SYNC_PLAYERS`, `TOGGLE_LOCK`, `SET_TEAM_PROFILE`, `RESTORE_SNAPSHOT`; action khác ném `Not implemented` (nên nút **Bắt đầu** còn khóa). `game/engine/teams.ts` (kiểm tên 1–24 ký tự, avatar thuộc kho, không trùng). `createInitialState` nhận `teams` (tên + avatar từng slot). Test: `reduce.test.ts` (8), `App.test.ts` (1).
- **`transport/types.ts`:** thêm `choose_difficulty` vào `CommandKind`. Transport còn lại giữ nguyên.
- **`src/ui/`** (Tailwind port của design system): `theme.css` (token 3 theme, `@theme inline`, type styles `text-question`..., `@utility` `frame`, `frame-thick`, `press`, `focus-ring`, `team-1..6`, `tile-kind-*`, `tile-frame*`, `dashed-frame`), `Icon.tsx` (+`cx`, `Glyph`), `Button`, `Panel`, `RoomCode`, `Team.tsx` (`TeamToken`, `TeamChip`), `BoardTile`, `TileLegend`, `StarPath` (hook `useStarGlow`), `Timer`, `AnswerButton` (không `children` = ô chữ cái 150px theo PhoneAnswer), `Button` (`size="hero"` 240px cho Dẫn lối), `PackDrop`, `TextField`, `index.ts`.
- **`src/hooks/`:** `useLatest`, `useServerClock` (offset 0 tới Phase 2), `useCountdown` (từ `phaseDeadline`, tick 250ms, đứng yên khi pause), `useRoomSnapshot` (getRoom + một subscribe/phòng, bỏ bản `stateVersion` không mới hơn; handlers realtime chỉ host truyền), `useWakeLock`.
- **`src/apps/host/`:** `useHostSession` (token `tqbr_host_<CODE>`, `tqbr_host_last`), `useHostController` (hàng đợi tuần tự, CAS lỗi → reload rồi chạy lại 1 lần), `useCommandInbox` (players + presence → `SYNC_PLAYERS`; lệnh player để Phase 3); sections `Setup` (số đoàn → gợi ý board, 36/48/60, 6/4 sao, tên + avatar từng đoàn), `Lobby` (link Display/Player, đoàn + người chơi + Mời ra, Sửa tên/avatar đoàn, Khóa phòng, Bắt đầu disabled), `TeamProfileEditor` dùng chung; phase khác `PhasePlaceholder` "HostControl".
- **`src/apps/player/`:** `usePlayerSession` (`tqbr_player`; Local dùng `sessionStorage`) + `useKickWatch`, `useSendCommand`; `Join` (mã + tên → chọn đoàn), `Lobby` (TeamChip, TileLegend compact, Rời phòng); phase khác placeholder theo artboard.
- **`src/apps/display/`:** khung 1280×720 căn giữa bằng `translate(-50%,-50%) scale()` (đã kiểm bằng ảnh chụp 1920×1080 → 390×844, luôn letterbox 16:9), `useStageScale`, `useWakeLock`, `useQrDataUrl`; `Lobby` (hero, RoomCode, QR, TeamChip); phase khác placeholder.
- **`App.tsx`** router hash (`parseHash` có test), `main.tsx` import `ui/theme.css`, `index.html` font Be Vietnam Pro 400–700 + Pixelify Sans. `src/components/` có `PhasePlaceholder`, `CenterMessage`.
- Shortcut đã ghi trong code: link Display chưa có `k=` (Phase 2); `displayKey` chưa dùng; player reload trước lần `SYNC_PLAYERS` đầu tiên bị coi là bị kick; "Rời phòng" không xóa player khỏi DB.

## 5. Việc tiếp theo (session mới bắt đầu ở đây): Phase 3, engine luật 1.1
Mục tiêu: chơi được trọn một ván ở Local (tạo phòng → Bắt đầu → các lượt → chung kết → kết quả) với UI tối giản; mọi luật GDD 1.1 có test. Ước tính ~1.5 ngày. Mỗi bước có test + một commit.

1. **Dữ liệu pack + validator.** **Bắt đầu bằng việc viết đề xuất bảng ô board 36 và 60 vào một file** (vd. `documents/proposals/board-36-60.md`; GDD 5.2 chỉ có phân bố 48 ô và nói "co giãn ô điểm, Cơ hội, Thử thách") **rồi dừng chờ người dùng duyệt**. Sau khi duyệt: board 36/48/60 theo GDD 5.2 + 8.4 (4 vùng), 14 thẻ Cơ hội (8.5), 10 thử thách (8.6), 3 sự kiện (8.7) vào `game/content/packs/christmas.ts`; validator (1 Xuất phát, Cổng đích ô N−1, Đích ô N, thưởng thử thách ≤ +2 ô); `buildBoard`.
2. **Luồng lượt cơ bản:** `START_GAME`, `BEGIN_TURN`, `CHOOSE_DIFFICULTY`, `BEGIN_ANSWER`, `SUBMIT_ANSWER`, `TIME_EXPIRED`, `REVEAL`, `ROLL`, `FINISH_MOVE`, `NEXT_TURN` (modules `turn`, `roles`, `timing`, `questions`, `scoring`, `movement`; system design 7.3, 9.2). Guard phase / `turn_number` / vai trò / lệnh trùng.
3. **Các loại ô + thẻ:** `RESOLVE_TILE`, `APPLY_CHANCE`, `SELECT_TARGET`, `JUDGE_CHALLENGE`, `RESOLVE_ROOM_EVENT` (swap, shield, extraTurn, câu thưởng, câu toàn phòng).
4. **Chung kết + hết giờ cả trận + xếp hạng** (`END_BY_TIME_LIMIT`, `GAME_OVER`, `computeRankings`).
5. **Chỉnh tay của host + hoàn tác 3 bước** (`referee.ts`, `RESTORE_SNAPSHOT`).
6. **Nối vào app:** `useCommandInbox` xử lý 4 lệnh phone (ân hạn `SUBMIT_GRACE_MS`), `useAutoAdvance` (REVEAL/CHALLENGE/sự kiện vẫn chờ host); nút tối thiểu: host (Bắt đầu, Công bố, Đạt/Không đạt, Lượt kế, Tạm dừng, Hoàn tác), phone (3 độ khó, A/B/C/D + Chốt bằng `AnswerButton`, Dẫn lối bằng `Button lead hero`), Display hiện chữ phase/câu hỏi/timer/điểm. Migration `choose_difficulty` cho DB: đưa SQL cho người dùng dán.

Ngoài phạm vi Phase 3: UI đẹp theo artboard; Phase 2 (kênh private, display key, `server_now`).
Sau Phase 3: Phase 2 + chơi thử nhiều phone thật; cập nhật system design mục 4, 5.2, 8.6 và `HANDOFF.md` (code dùng bản Tailwind).

## 6. Còn treo
- PR vào `main`: cần push `main` + nhánh; tạo PR bằng tay trên GitHub hoặc cài `gh`.
- Có chép quy ước code (system design 5.3) sang `AGENTS.md` không.
- Display hiện letterbox 16:9 cả trên phone dọc (đúng handoff). Nếu người dùng muốn Display tự xếp lại cho màn dọc thì là thay đổi thiết kế, cần review.
- Chênh lệch artboard ↔ design system còn lại (xem phân tích 2026-12-05): artboard có thêm "chia đoàn ngẫu nhiên", "Thêm đoàn", "Đổi đoàn" trên phone, "Chấp nhận đáp án khác", tên buổi chơi, mã phòng 4 ký tự (code sinh 5): chưa chốt có đưa vào GDD không.
- `.mcp.json` có MCP `supabase` (project `rxijoefxabibvqbnrnun`) chưa xác thực; lệnh ghi DB qua MCP bị từ chối, sửa DB thì đưa SQL cho người dùng dán.

## 7. Môi trường
Windows, PowerShell 5.1 + Git Bash, Node 22, Tailwind 4.3.5; **không có** Docker, Supabase CLI, Vercel CLI, `gh`. Phase 0 (DB) đã xong: `supabase/schema.sql`, `scripts/phase0-verify.mjs` 43/43 đạt. Có Edge và Chrome: chụp màn hình được bằng Edge headless + CDP (Node 22 có `WebSocket` sẵn), tạo phòng Local bằng `import('/src/transport/local.ts')` trong trang dev.
