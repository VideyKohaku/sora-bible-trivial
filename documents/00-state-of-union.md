# State of the Union: handoff cho session mới

> Cập nhật: 2026-12-09 (Phase 3 xong; Phase 2 phía client đã commit `27b508b`; sửa đồng hồ vượt độ dài phase và thông báo vòng cuối `85c7d1b`). Đọc file này trước, rồi `01-game-design.md` (GDD 1.1), `02-system-design.md` (1.1), `design-handoff/HANDOFF.md` và `proposals/board-36-60.md`.
> Trả lời người dùng bằng **tiếng Việt**. Tuân thủ `AGENTS.md` (tiếng Anh) và `.claude/rules/`: review thiết kế trước khi sửa; **tóm tắt và chờ người dùng review trước mỗi commit**; smoke test đứng yên quá 1 phút thì dừng và báo tiến độ; code/comment/SQL và file md về config/agent/rule viết tiếng Anh; code tự giải thích, tên biến có nghĩa (`.claude/rules/code-style.md`).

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
- **Board 36/60:** theo `documents/proposals/board-36-60.md`, **đã duyệt 2026-12-08**: Nghỉ chân co giãn 4/6/8; ô Cả phòng chọn sự kiện ngẫu nhiên; Nghỉ chân +1 ⭐.
- Theme: Display + Player `data-theme="christmas"`, Host Controller `data-theme="light"`.

## 3. Git
- PR #1 (`feature/ui-design-handoff-preparation`) đã merge vào `main` (`794d026`, đã push).
- Nhánh Phase 3 `feature/prepare-game-engine` (đã merge qua PR #2) gồm:
  - `d912193` pack Giáng Sinh: board, thẻ, thử thách, sự kiện + validator
  - `457931e` engine luật 1.1
  - `b320cb5` nối app (host / phone / display tối giản)
  - `eb4659c` quy tắc agent (tiếng Anh, review trước commit, smoke test)
  - `53a97fa` sửa audit (2): Local mỗi key một người ghi + smoke test có cửa sổ Edge
  - `303d960` sửa audit (1)(3)(4)(5)
  - `8310ed3` quy tắc code style
  - (commit kế) sửa review 2026-12-08: hoàn tác + thông báo từ chối
- 3 commit code đầu được tạo trước khi có quy tắc review; người dùng đã xem bản review tổng ngày 2026-12-08 (mục 4).
- PR #2–#4 đã merge vào `main`. Trên `main` (2026-12-09, chưa push): `27b508b` Phase 2 Supabase phía client, `85c7d1b` sửa đồng hồ + thông báo vòng cuối.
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
- **Sửa sau audit / review (2026-12-08):**
  - Transport Local: mỗi key `localStorage` chỉ một tab ghi: `tqbr_room_CODE` (chỉ host: state, version, `commandStatus`), `tqbr_p_CODE_<id>` (người chơi), `tqbr_ping_CODE_<id>` (presence), `tqbr_cmd_CODE_<id>` (lệnh). Hết lỗi phone bị đá về Join.
  - `NEXT_TURN` mang `turnNumber` của lượt đang hiện: bấm đúp "Lượt kế" / "Bỏ lượt này" không bỏ thêm đoàn kế.
  - Lệnh phone bị từ chối không commit riêng; id được đánh dấu `rejected` cùng lần commit thật kế tiếp.
  - `TIME_EXPIRED` hẹn trễ 100ms sau hạn (hết kẹt 0:00).
  - Hoàn tác: chỉ ghi bước do host bấm (không ghi bước tự chuyển / lệnh phone); khôi phục thì đồng hồ chạy tiếp phần thời gian còn lại lúc chụp.
  - Từ chối của engine: bước tự chuyển hoặc cú bấm trên màn đã cũ (bấm đúp, va với bộ tự chuyển) thì bỏ qua im lặng; cú bấm còn lại báo "Không thực hiện được: …"; lỗi transport báo "Lỗi ghi trạng thái: …".
- **Sửa nhỏ (2026-12-08, lần 2):** `reveal` dùng `ROOM_QUIZ_STARS`; `applyChance` đặt lại `blocked` cho từng hiệu ứng (khiên chỉ chặn hiệu ứng xấu, không chặn hiệu ứng tốt sau nó); `SKIP_QUESTION` lúc tạm dừng giữ đồng hồ dừng (thời gian đọc mới chờ lúc tiếp tục); `useAutoAdvance` hẹn giờ theo phase / lượt / hạn / giờ bắt đầu ván thay vì `stateVersion`, nên `SYNC_PLAYERS` hay chỉnh điểm giữa phase không làm màn chào lượt / di chuyển đếm lại; `validateQuestionBank` có test chạy trên bộ câu mặc định (để dành cho màn tải câu hỏi).
- **Smoke test:** `node scripts/smoke-local.mjs` tự bật Vite + cửa sổ Edge (tắt dịch tự động, vì Edge dịch giao diện sang tiếng Anh làm script không tìm được nút), ghi từng bước, đứng yên 60s thì dừng và in trang. Ván 3 đoàn, 36 ô, 2 phone (An, Bình) + host đánh thay đoàn thứ ba; phone thứ ba (Xuyến) vào rồi bị **mời ra** ở lobby (phải về màn Join); host **tải lại** giữa ván (phải về màn điều khiển, cùng lượt, chơi tiếp). Host **lái đoàn** trong phase `MOVE` (tạm dừng, ±1 ô tới ô cần, tiếp tục; bảng ô lấy bằng `import()` mã nguồn qua Vite) để đi qua: thẻ Cơ hội, thử thách, sự kiện hoạt động, câu toàn phòng (phone trả lời), chung kết. Kiểm thêm: tạm dừng + đổi câu (đồng hồ phải đứng), hoàn tác sau Công bố, bấm đúp "Lượt kế" (đúng một lượt, không báo lỗi). Thiếu nhánh nào thì in "NOT covered" và thoát mã 1. Lần chạy 2026-12-08: đủ cả 12 mục (9 nhánh + tải lại host + mỗi phone đều chọn / trả lời / dẫn lối), `GAME_OVER` sau 118s, không lỗi console, không thông báo từ chối. Chưa kiểm: đổi chỗ, khiên, câu thưởng (chỉ ghi nếu gặp ngẫu nhiên), phone tải lại giữa ván, mời ra giữa ván. Trang host được chờ tới 50s vì lần chạy đầu trên máy lạnh Vite còn tối ưu dependency.
**Phase 2 (2026-12-09, commit `27b508b`):** Supabase phía client.
- `transport/supabase.ts`: nghe kênh private `room:CODE` event `state` (bỏ `postgres_changes` trên `rooms`); host thêm `postgres_changes` trên `commands` (INSERT) và `players`. Mỗi lần `SUBSCRIBED` (lần đầu hoặc nối lại) tải lại phòng, danh sách người chơi và lệnh `pending` để bù phần lỡ. `CHANNEL_ERROR` / `TIMED_OUT` thì đăng ký lại sau 3s. Mời ra thì host tự tải lại danh sách (bảng `players` không gửi DELETE cho subscription có filter).
- `createRoom` trả `displayKey`; host lưu `tqbr_display_CODE`, link Display có `&k=`. Display gọi `join_as_display` trước khi đọc phòng; sai key báo "Link màn chiếu không đúng hoặc đã cũ."
- `useServerClock`: đo lệch với `server_now()` một lần mỗi lần tải trang (lấy giữa round-trip).
- Smoke: `node scripts/smoke-local.mjs --supabase` lấy `VITE_SUPABASE_*` từ `.env.off`, mỗi tab một browser context (như máy riêng); state đọc qua `transport.getRoom` ở cả hai chế độ; cuối ván kiểm Display hiện kết quả. Lần chạy 2026-12-09: Supabase đủ 12/12 (lần 1), lần 2 thiếu "bấm đúp Lượt kế" vì mọi câu đều đúng (ngẫu nhiên); phone bị mời ra vẫn nhận được state và về Join; Display có key nhận state tới `GAME_OVER`. Local: 11/12, thiếu cùng mục vì cùng lý do.
**Sửa sau playtest tay (2026-12-09, commit `85c7d1b`):**
- `Timer` không còn chặn số giây ở độ dài phase: host +10s cho câu Vừa (60s) thành 80s thì hiện `1:20`, trước đây kẹt `1:00` tới khi còn dưới 60s. Thanh đếm vẫn tối đa đủ ô.
- Vòng cuối (GDD 5.5, giữ luật): bấm "Vòng cuối" trong lượt của đoàn cuối thứ tự thì "Lượt kế" ra kết quả ngay, đúng luật nhưng gây bất ngờ. Nay nút ghi "Vòng cuối (thêm N lượt nữa)" / "(kết thúc sau lượt này)"; sau khi bấm, host + Display hiện "Vòng cuối! Còn lượt: …" / "Đây là lượt cuối cùng" (`components/game.ts`: `turnsLeftInRound`, bỏ đoàn mất lượt, tính lượt thêm). Phone chưa hiện.

- **Test:** 72 test đạt (thêm: khiên chỉ chặn hiệu ứng xấu, đổi câu lúc tạm dừng, bộ câu mặc định qua validator, `Timer` vượt độ dài phase, câu chữ vòng cuối, gọi vòng cuối ở đoàn đầu / đoàn cuối), gồm `turn.test.ts` (luật 1.1 và trường hợp không hợp lệ) và `simulation.test.ts` (bot chơi 60 ván trên pack + bộ câu thật, mọi ván kết thúc có người thắng). Build đạt.
- **Nhịp độ (từ simulation, bot đúng 70%, chọn độ khó ngẫu nhiên):** số vòng tới người thắng đầu tiên trung bình 8 / 10 / 14 (board 36 / 48 / 60), thấp hơn ước lượng GDD 4.8 (12–14 / 16–18 / 20–22). Cần playtest thật trước khi chỉnh luật.

## 5. Việc tiếp theo
1. Audit (7) dọn DB (2026-12-10, **xong**: migration đã chạy trên Supabase, `phase0-verify` 40/40, smoke `--supabase` 12/12, có gọi vòng cuối): `rooms.current_turn` → `state`; bỏ bảng `teams`, `answers`, cột `players.team_id`; `create_game_room` bỏ `p_teams`, nhận `p_state`. Quy ước mới: `schema.sql` là ảnh chụp đầy đủ cho DB mới; DB đang chạy nâng cấp bằng file trong `supabase/migrations/` (dán vào SQL Editor, chạy một lần): `20261209000000_rooms_state_drop_teams_answers.sql`. `phase0-verify.mjs` còn 40 mục (bỏ 4 mục liệt kê `teams`/`answers`, thêm kiểm đọc lại `state`). Chưa có migration nền cho schema trước 2026-12-09 (cần tạo nếu sau này dùng Supabase CLI `db push`). Smoke `--supabase` đọc khóa từ `.env`, không có thì `.env.off`.
2. **Phase 2:** phần client đã commit (mục 4); chưa chạy lại smoke test sau sửa vòng cuối. Còn lại: `claim_host` (mở Controller trên máy khác) chưa dùng; chưa thử trên điện thoại thật / mạng thật.
3. Sau đó: UI theo artboard; cập nhật system design mục 4, 5.2, 7.3 (các điểm engine ở mục 4 trên), 8.6 và `HANDOFF.md`.

## 6. Còn treo
- Có chép quy ước code (system design 5.3) sang `AGENTS.md` không.
- Display letterbox 16:9 cả trên phone dọc (đúng handoff); đổi là thay đổi thiết kế.
- Chênh lệch artboard ↔ design system chưa chốt: chia đoàn ngẫu nhiên, Thêm đoàn, Đổi đoàn trên phone, "Chấp nhận đáp án khác", tên buổi chơi, mã phòng 4 ký tự (code sinh 5).
- `settings.showOptionsOnPhone` chưa có chỗ bật trong Setup.
- Shortcut còn trong code: vài trăm ms đầu sau khi tải trang `useServerClock` còn offset 0 (chưa đo xong); player reload trước lần `SYNC_PLAYERS` đầu bị coi là bị kick; key Local (người chơi, lệnh) không bao giờ được dọn; lệnh bị từ chối chưa kịp đánh dấu thì host tải lại sẽ xử lý lại (engine từ chối lại); "Rời phòng" không xóa player khỏi DB; UI trong game là bản tối giản.
- `.mcp.json` có MCP `supabase` (project `rxijoefxabibvqbnrnun`) chưa xác thực; sửa DB thì đưa SQL cho người dùng dán. Migration `choose_difficulty` **không cần** (đã có trong `schema.sql`).

## 7. Môi trường
Windows, PowerShell 5.1 + Git Bash, Node 22, Tailwind 4.3.5; **không có** Docker, Supabase CLI, Vercel CLI, `gh`. Phase 0 (DB) đã xong: `supabase/schema.sql`, `scripts/phase0-verify.mjs` 43/43 đạt. Smoke test trình duyệt: `node scripts/smoke-local.mjs` (Edge có cửa sổ + CDP cổng 9333, Vite cổng 5199; script tự tắt cả hai). Edge phải chạy `--lang=vi` và tắt Translate, nếu không giao diện bị dịch sang tiếng Anh.
