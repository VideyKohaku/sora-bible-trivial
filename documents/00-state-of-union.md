# State of the Union: handoff cho session mới

> Cập nhật: 2026-12-07 (Phase 3 đã có engine + nối app tối giản; **chưa kiểm trên trình duyệt**). Đọc file này trước, rồi `01-game-design.md` (GDD 1.1), `02-system-design.md` (1.1), `design-handoff/HANDOFF.md` và `proposals/board-36-60.md`.
> Trả lời người dùng bằng **tiếng Việt**. Tuân thủ `AGENTS.md` (tiếng Anh) và `.claude/rules/`: review thiết kế trước khi sửa; **tóm tắt và chờ người dùng review trước mỗi commit**; smoke test đứng yên quá 1 phút thì dừng và báo tiến độ; code/comment/SQL và file md về config/agent/rule viết tiếng Anh.

## 1. Dự án
Game đố vui theo đội, đua trên board (pack Giáng Sinh "Đường Đến Bết-lê-hem"). Host Controller trên laptop, Display chiếu máy chiếu, phone là remote. React 19 + Vite + TS + Tailwind 4, Supabase (realtime), deploy ưu tiên **Vercel**. Chế độ **Local** (BroadcastChannel + localStorage, một trình duyệt nhiều tab) khi không có `.env`.

## 2. Quyết định đã chốt
- **Code cũ không dùng lại;** dựng app mới theo GDD 1.1 + system design 1.1 + design handoff.
- **Từ ngữ theo Kinh Thánh bản 1925.**
- **Styling:** design system của handoff chuyển sang Tailwind (`src/ui/`). System design mục 4 và 8.6 cần cập nhật (bỏ `[data-style="pixel"]`, SVG vẽ bằng code → `data-theme` + avatar PNG) — **chưa làm**.
- Khối chỉ dùng ở một màn viết trong section của app; khối lặp lại thêm vào `src/ui/` khi màn đầu tiên cần.
- **Tên + avatar đoàn:** host đặt ở Setup, sửa ở Lobby; avatar từ `pack.avatarLibrary` (26 nhân vật), không trùng; màu đội cố định.
- Local mode: phiên player ở `sessionStorage` (mỗi tab một người); Supabase dùng `localStorage`.
- **Thứ tự phase:** Phase 3 (engine) trước trên Local, Phase 2 (Supabase phía client) sau.
- **Thời gian:** `CHOOSE_SEC` 20s, `READ_SEC` 20s, `SELECT_TARGET_SEC` 15s. Artboard vẫn ghi 8s.
- **Board 24 ô** chỉ là minh họa trong GDD 8.4.
- **Link Display** giữ `#display=CODE&k=KEY`; nối phía client ở Phase 2.
- **Board 36/60 (2026-12-07):** áp theo `documents/proposals/board-36-60.md` vì người dùng bảo "làm tiếp", **chưa được duyệt riêng**. 3 câu cần chốt nằm ở mục 6 của file đề xuất (Nghỉ chân co giãn 4/6/8; ô Cả phòng chọn sự kiện ngẫu nhiên; Nghỉ chân +1 ⭐).
- Theme: Display + Player `data-theme="christmas"`, Host Controller `data-theme="light"`.

## 3. Git
- PR #1 (`feature/ui-design-handoff-preparation`) đã merge vào `main` (`794d026`, đã push).
- Nhánh làm việc: **`feature/prepare-game-engine`**, **chưa push**. 4 commit trên `main`:
  - `d912193` pack Giáng Sinh: board, thẻ, thử thách, sự kiện + validator
  - `457931e` engine luật 1.1
  - `b320cb5` nối app (host / phone / display tối giản)
  - `7776387` quy tắc agent (tiếng Anh, review trước commit, smoke test)
- 3 commit code trên được tạo **trước** khi có quy tắc review và chưa qua review của người dùng.
- Máy chưa có `gh` CLI; tạo PR bằng tay trên GitHub.

## 4. Đã làm
**Khung app (phiên trước):** `src/ui/` (Tailwind port của design system), `src/hooks/` (`useRoomSnapshot`, `useCountdown`, `useServerClock` offset 0, `useWakeLock`), apps host/player/display tới lobby, router hash, transport Local + Supabase.

**Phase 3 (2026-12-07):**
- **Pack** (`game/content/packs/christmas.ts`): board 36/48/60 viết dạng chuỗi ký hiệu theo 4 vùng, 14 thẻ Cơ hội, 10 thử thách, 3 sự kiện cả phòng. `RoomEvent` thêm `rewardAllPoints`, `rewardTriggerPoints`. `validatePack` (`content/validators/pack.ts`), `buildBoard` (`engine/board.ts`).
- **Engine** (`game/engine/`): `reduce.ts` (router + guard phase / vai trò / `turnNumber` / pause), `turn.ts` (luồng lượt, chung kết, vòng, vòng cuối), `effects.ts` (ô, thẻ, swap, thử thách, sự kiện), `questions.ts` (chọn câu không lặp, xáo lại, thời gian trả lời), `roles.ts` (xoay captain/roller theo online, xoay **cuối lượt**), `movement.ts`, `scoring.ts` (`computeRankings`), `referee.ts` (pause, chỉnh tay, đổi câu, đổi captain), `helpers.ts`.
- Hành vi engine cần biết:
  - Phase `REVEAL` có hai trạng thái: `correctAnswerIndex == null` là đã khóa, chờ host bấm Công bố; ngược lại là đã công bố.
  - Đúng câu thường thì chuyển thẳng sang `ROLL`; sai, câu thưởng, câu toàn phòng thì dừng ở `REVEAL` chờ `NEXT_TURN`.
  - `FINISH_MOVE` xử lý ô (bỏ action `RESOLVE_TILE`); phase `RESOLVE_TILE` là "đã xử lý xong, chờ Lượt kế".
  - `BEGIN_ANSWER` dùng chung: mở trả lời ở `READ`, bắt đầu tính giờ ở `CHALLENGE`.
  - Action phía phone có `playerId`/`turnNumber` tùy chọn; không có `playerId` nghĩa là host bấm thay.
  - `RESTORE_SNAPSHOT` giữ nguyên danh sách người chơi hiện tại.
  - `START_GAME` từ chối bộ câu thiếu nhóm dễ / vừa / khó / chung kết.
  - Câu thưởng và câu toàn phòng dùng nhóm `easy`.
- **Nối app:**
  - `useCommandInbox`: 4 lệnh phone → action; lấy lệnh `pending` khi host mở lại.
  - `useHostController`: lệnh bị engine từ chối thì đánh dấu `rejected`; hoàn tác 3 bước trong bộ nhớ.
  - `useAutoAdvance`: hết giờ (`ANSWER` cộng thêm 500ms ân hạn), `TURN_START` 2.5s, `MOVE` 3s, giới hạn giờ cả trận.
  - Host `HostControl`: nút theo phase, bảng đoàn ±⭐ / ±ô, tạm dừng, hoàn tác, bỏ lượt, gọi vòng cuối.
  - Phone `Play`: nút theo vai trò.
  - Display `Game`: chữ theo phase, câu hỏi, timer, bảng đoàn.
  - `components/game.ts` (nhãn chung), `QuestionView`; xóa `PhasePlaceholder`.
  - Bộ câu hỏi chỉ nằm trong bundle host (đã kiểm `dist`).
- **Test:** 58 test đạt, gồm `turn.test.ts` (luật 1.1 và trường hợp không hợp lệ) và `simulation.test.ts` (bot chơi 60 ván trên pack + bộ câu thật, mọi ván kết thúc có người thắng). Build đạt.
- **Nhịp độ (từ simulation, bot đúng 70%, chọn độ khó ngẫu nhiên):** số vòng tới người thắng đầu tiên trung bình 8 / 10 / 14 (board 36 / 48 / 60), thấp hơn ước lượng GDD 4.8 (12–14 / 16–18 / 20–22). Cần playtest thật trước khi chỉnh luật.

## 5. Việc tiếp theo
1. **Người dùng review** 3 commit code của Phase 3 và duyệt đề xuất board 36/60.
2. **Sửa theo audit 2026-12-07** (người dùng chọn số):
   - (1) Bấm đúp "Lượt kế" / "Bỏ lượt này" làm mất lượt đội kế: gửi `turnNumber` kèm `NEXT_TURN`.
   - (2) Local: các tab ghi đè cả bản ghi phòng (presence ping, gửi lệnh, commit), có thể làm mất người chơi (nghi là nguyên nhân phone bị đá về Join khi smoke test). Chỉ host ghi bản ghi phòng; phone ghi presence/lệnh vào key riêng.
   - (3) Lệnh bị từ chối vẫn commit lại cả state: gom id vào lần commit thật kế tiếp.
   - (4) Timer tự chuyển có thể bắn sớm 1ms rồi kẹt ở 0:00: thêm 100ms.
   - (5) Test cho `commandToAction`.
   - Nhỏ: (6) dùng `ROOM_QUIZ_STARS`; (7) bảng `teams` / `answers` và cột thừa trong DB; (8) `validateQuestionBank` chưa ai dùng.
3. **Smoke test trên trình duyệt (chưa kiểm được):** script ở scratchpad đã tạo phòng, phone vào đội, nhưng không bấm được "Bắt đầu" (regex `^Bắt đầu$` không khớp chữ của nút) nên ván không rời lobby. Lần chạy lại bị dừng. Chạy lại theo `.claude/rules/testing.md`.
4. Push nhánh + mở PR vào `main`.
5. **Phase 2:** Supabase phía client. Hiện ở chế độ Supabase **không chơi được**: client vẫn nghe `postgres_changes` trên `rooms`, nhưng `rooms` đã bỏ khỏi publication. Cần nối kênh broadcast private, `join_as_display` + display key, `server_now`.
6. Sau đó: UI theo artboard; cập nhật system design mục 4, 5.2, 7.3 (các điểm engine ở mục 4 trên), 8.6 và `HANDOFF.md`.

## 6. Còn treo
- Có chép quy ước code (system design 5.3) sang `AGENTS.md` không.
- Display letterbox 16:9 cả trên phone dọc (đúng handoff); đổi là thay đổi thiết kế.
- Chênh lệch artboard ↔ design system chưa chốt: chia đoàn ngẫu nhiên, Thêm đoàn, Đổi đoàn trên phone, "Chấp nhận đáp án khác", tên buổi chơi, mã phòng 4 ký tự (code sinh 5).
- `settings.showOptionsOnPhone` chưa có chỗ bật trong Setup.
- Shortcut còn trong code: link Display chưa có `k=`; `useServerClock` offset 0; player reload trước lần `SYNC_PLAYERS` đầu bị coi là bị kick; "Rời phòng" không xóa player khỏi DB; UI trong game là bản tối giản.
- `.mcp.json` có MCP `supabase` (project `rxijoefxabibvqbnrnun`) chưa xác thực; sửa DB thì đưa SQL cho người dùng dán. Migration `choose_difficulty` **không cần** (đã có trong `schema.sql`).

## 7. Môi trường
Windows, PowerShell 5.1 + Git Bash, Node 22, Tailwind 4.3.5; **không có** Docker, Supabase CLI, Vercel CLI, `gh`. Phase 0 (DB) đã xong: `supabase/schema.sql`, `scripts/phase0-verify.mjs` 43/43 đạt. Smoke test trình duyệt: Edge headless + CDP (`msedge.exe --headless=new --remote-debugging-port=...`), Node 22 có `WebSocket` sẵn; nhớ tắt Vite và Edge sau khi chạy.
