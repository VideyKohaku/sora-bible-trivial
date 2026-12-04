# State of the Union: handoff cho session mới

> Cập nhật: 2026-12-05. Đọc file này trước, rồi `01-game-design.md` (GDD 1.1) và `02-system-design.md` (1.1).
> Trả lời người dùng bằng **tiếng Việt**. Tuân thủ `AGENTS.md`: thay đổi thiết kế sản phẩm/kỹ thuật phải **review và chờ xác nhận** trước khi sửa tài liệu hay code.

## 1. Dự án
Game đố vui theo đội, đua trên board (pack Giáng Sinh "Đường Đến Bết-lê-hem"). Host chiếu board, phone là remote. React 19 + Vite + TS, Supabase (realtime), deploy ưu tiên **Vercel**. Có chế độ **Local** (BroadcastChannel + localStorage, chỉ một trình duyệt nhiều tab) khi không có `.env`.

## 2. Đã xong trong session trước
- **GDD → 1.1** (`01-game-design.md`): bước CHOOSE (Dễ/Vừa/Khó = 30s/60s/120s, đúng thì +0/+1/+2 ô và +1/+2/+3⭐); catch-up: kém đội dẫn đầu ≥ 6 ô thì đúng được +1 ô; **Cổng đích** ô N−1 (tới/vượt bằng xúc xắc → thi chung kết 120s ngay); swap chỉ với đội đứng ngay trên, không với đội ở Cổng đích, shield chặn được, đang dẫn đầu → +2⭐; `timePenalty` = còn nửa thời gian (tối thiểu 15s); `forceDifficulty` không tính là bất lợi; `extraTurn` tối đa 1/vòng; **bỏ `extraRoll`**; hết giờ cả trận → chơi nốt vòng, xếp hạng vị trí → ⭐ → số câu đúng; câu toàn phòng: mọi đội đúng +2⭐; thử thách thưởng tối đa +2 ô, có tiêu chí đạt; thời lượng mục tiêu 60–90 phút, board gợi ý theo số đội (2→60, 3→48, 4→36, 5–6→36 + giới hạn 90 phút).
- **System design → 1.1** (`02-system-design.md`): viết lại theo code thật. Quyết định đã chốt:
  - Realtime: **Broadcast private phát từ database** (`realtime.send` trong RPC `host_commit_state`), RLS trên `realtime.messages`.
  - Host đăng nhập ẩn danh, thêm `host_auth_uid` để siết RLS; `claim_host` để đổi thiết bị.
  - Ân hạn **500ms** cho lệnh sát giờ (theo giờ server) + bù lệch đồng hồ qua `server_now()`.
  - Pack dạng dữ liệu (board khai báo sẵn cho 36/48/60), bản đầu chỉ pack mặc định nhưng code tổng quát để thêm upload pack.
  - `RoomTransport` interface, 2 adapter (`supabase`, `local`); giữ Local chơi được.
  - Cấu trúc `src/apps/{host,player,display}` (main + Context + `hooks/` + `sections/`), **giữ tên `PlayerApp`**, DisplayView tách cùng mẫu. Quy ước: Context cho dữ liệu ván; component không gọi `useEffect` trực tiếp, mỗi effect nằm trong một custom hook (mục 5.3).
  - Lộ trình Phase 0–5 ở mục 19.3.
- Board 24 ô minh họa (pixel art): https://claude.ai/artifact/HKVNuxr8pHY3uFp2eZWA2P (riêng tư).
- `.mcp.json` (project scope) có MCP `supabase` trỏ tới project `rxijoefxabibvqbnrnun`, **chưa xác thực** (`/mcp` → Authenticate). Session trước dùng được connector Supabase của claude.ai thay thế.

## 3. Phase 0: XONG (2026-12-04)
- `supabase/schema.sql` viết lại theo design 10.2 (phần DB của Phase 2), người dùng dán vào SQL Editor; đã bật Anonymous Sign-Ins và Realtime private channels (tắt public access).
- `scripts/phase0-verify.mjs` (`node --env-file=.env scripts/phase0-verify.mjs`): 43/43 đạt, kết quả ở system design 12.4. Dọn phòng thử: `delete from public.rooms where code like 'ZT%';`
- `.env` đã tạo (publishable key), `.gitignore` có `.env`, `dist/`.
- `api.ts` `createRoom` gọi đăng nhập ẩn danh trước `create_game_room`.
- Client **chưa** dùng kênh private: chế độ Supabase hiện phone/Display chưa nhận state, tới Phase 2.
- Lệnh ghi DB qua MCP (`apply_migration`, `execute_sql` ghi) luôn bị "declined" trong phiên này; lệnh đọc chạy được. Sửa DB thì đưa SQL cho người dùng dán.
- Quy tắc mới trong `AGENTS.md`: code/comment/SQL/script viết tiếng Anh.

Phần dưới là kế hoạch cũ của Phase 0, giữ để tham khảo.

### Kế hoạch cũ
Project Supabase: `sora-bible-trivial`, ref `rxijoefxabibvqbnrnun`, region ap-northeast-1, `ACTIVE_HEALTHY`, **schema `public` đang trống**.

Kế hoạch:
1. Áp `supabase/schema.sql` **nguyên trạng** (để kiểm đúng code hiện tại). Lần trước người dùng **từ chối** lệnh `apply_migration`; chưa rõ lý do. **Hỏi lại người dùng chọn cách:** (1) áp nguyên trạng, (2) sửa lỗi `digest` trước, (3) người dùng tự dán vào SQL Editor, (4) dừng.
2. Kiểm tra Anonymous Sign-In đã bật (nếu chưa, nhờ người dùng bật trên dashboard).
3. Lấy URL + publishable/anon key (connector có `get_project_url`, `get_publishable_keys`), tạo `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_URL`).
4. Viết script Node (dùng `@supabase/supabase-js` đã có) đóng 3 vai host / player / người lạ, kiểm:
   - **R1:** player/display có nhận state sau `host_commit_state` không (nghi không, vì policy `rooms ... using(false)` chặn SELECT và Realtime áp RLS cho `postgres_changes`).
   - **Phép thử E:** người lạ liệt kê được `rooms_public`, `players`, `commands`, `answers` không.
   - **Phép thử B:** gọi RPC sai token / update thẳng `rooms` có bị chặn không.
   - Lệnh `commands`: gửi cho chính mình (phải được), giả danh player khác (phải bị chặn).
   - Script tự dọn phòng thử.
5. Ghi kết quả vào `02-system-design.md` (mục 11.2, 19.2) và báo Phase 2 có cần làm gấp không.

Lỗi đã thấy trước khi chạy: `hash_host_token` gọi `digest()` không có schema; trên Supabase pgcrypto nằm ở schema `extensions`, còn RPC đặt `search_path = public` → nhiều khả năng `create_game_room` lỗi "function digest does not exist".

## 4. Việc còn treo / cần người dùng quyết
- **Session tiếp theo bắt đầu bằng UI design** (người dùng chốt 2026-12-05): chơi thử Local sau bước 1 của Phase 1, người dùng thấy UI **khó nhìn, khó thao tác**. Phase 1 tạm dừng. Việc đầu tiên: hỏi người dùng cụ thể màn nào/thao tác nào khó (Host Controller, phone, Display), rồi review theo `AGENTS.md` và đề xuất thiết kế UI trước khi sửa code. Lưu ý: tách `apps/{host,player,display}` (bước 4 Phase 1) nên làm theo thiết kế UI mới để khỏi tách hai lần.
- `tsconfig.tsbuildinfo` đang bị git theo dõi (artifact build): đề xuất thêm vào `.gitignore`, chờ người dùng đồng ý.
- Có chép quy ước code (system design 5.3) sang `AGENTS.md` không.
- Xác nhận các điểm session trước tự quyết: link Display dạng `#display=CODE&k=KEY` (display key); board 24 ô bỏ khỏi settings; deadline cố định CHOOSE 8s / READ 10s / SELECT_TARGET 15s (hết giờ swap → chọn ứng viên đầu theo `turnOrder`).

## 5. Trạng thái repo
- Nhánh `feature/double-check-supabase-schema`. Commit: `21b0d98` (Phase 0: schema + docs), `caf6f87` (bỏ theo dõi `dist/`), `587934c` (Phase 1 bước 1: `src/transport/` thay `lib/api.ts`).
- `.gitignore`: `node_modules/`, `dist/`, `.env`, `.env.*`.
- `.env` có thể đang được đổi tên thành `.env.off` (người dùng chơi thử Local). Có `.env` thì app chạy Supabase, mà chế độ này phone/Display chưa nhận state tới Phase 2; muốn chơi thử thì dùng Local.
- Máy: Windows, PowerShell 5.1, Node 22; **không có** Docker, Supabase CLI, Vercel CLI.
- Code vẫn là luật 1.0 (chưa có CHOOSE, gate, catch-up...); engine ~950 dòng trong `src/game/engine.ts`; `HostApp.tsx` ~970 dòng.

## 6. Bước tiếp theo
1. **UI design** (session tới, xem mục 4).
2. Phase 1 còn lại (system design 19.3): bước 2 `stateVersion` chỉ server tăng → bước 3 hàng đợi dispatch → bước 4 tách `apps/*` theo UI mới → bước 5 `rules.ts`. Mỗi bước một commit, chạy test + chơi thử Local.
3. Phase 2 (phía client, DB đã xong) → Phase 3 (luật 1.1 + tách `engine/*`) → Phase 4 (UI, có thể gộp vào thiết kế ở bước 1) → Phase 5.
