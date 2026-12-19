# Team Quiz Board Race: System Design

> Tài liệu giải pháp kỹ thuật: kiến trúc, module, dữ liệu, đồng bộ realtime, bảo mật, lộ trình.
> Mỗi mục tách rõ **Hiện trạng** (đối chiếu trực tiếp với code) và **Mục tiêu** (kiến trúc cần đạt).
>
> **Phiên bản:** 1.2 | **Tài liệu liên quan:** `01-game-design.md` (bản 1.2)
>
> **Thay đổi 1.2:** xúc xắc hiển thị thành **Ngôi sao dẫn lối** (chỉ đổi UI và chữ). Tên nội bộ giữ nguyên: `diceType`, `diceResult`, `ROLL`, `request_roll`, `rollerId` (xem 9.4). Không đổi engine, data model, RPC.
>
> **Thay đổi 1.1:** đối chiếu lại hiện trạng theo code; tách engine theo hệ thống luật; `RoomTransport` với 2 adapter (Supabase, Local); app chia folder `host` / `player` / `display` dùng Context + hook; phát state qua **Broadcast private từ database**; host đăng nhập ẩn danh (`host_auth_uid`); siết RLS; ân hạn 500ms cho lệnh sát giờ; bù lệch đồng hồ; pack dạng dữ liệu (chuẩn bị cho upload pack); ánh xạ luật GDD 1.1; ưu tiên deploy Vercel.

---

## Mục lục

1. [Mục tiêu & phạm vi](#1-mục-tiêu--phạm-vi)
2. [Constraints](#2-constraints)
3. [Kiến trúc tổng quan](#3-kiến-trúc-tổng-quan)
4. [Tech stack](#4-tech-stack)
5. [Cấu trúc project & quy ước code](#5-cấu-trúc-project--quy-ước-code)
6. [Routing & entry points](#6-routing--entry-points)
7. [Game engine](#7-game-engine)
8. [Content layer](#8-content-layer)
9. [State machine](#9-state-machine)
10. [Data model](#10-data-model)
11. [Luồng dữ liệu & realtime](#11-luồng-dữ-liệu--realtime)
12. [Bảo mật](#12-bảo-mật)
13. [Danh tính, rejoin, presence](#13-danh-tính-rejoin-presence)
14. [Timer](#14-timer)
15. [Edge cases & xử lý lỗi](#15-edge-cases--xử-lý-lỗi)
16. [Cấu hình, deploy, vòng đời dữ liệu](#16-cấu-hình-deploy-vòng-đời-dữ-liệu)
17. [Chiến lược test](#17-chiến-lược-test)
18. [Ánh xạ luật chơi → hệ thống](#18-ánh-xạ-luật-chơi--hệ-thống)
19. [Gap analysis & lộ trình](#19-gap-analysis--lộ-trình)
20. [Rủi ro](#20-rủi-ro)
21. [Checklist Supabase](#21-checklist-supabase)

---

## 1. Mục tiêu & phạm vi

### 1.1 Mục tiêu kỹ thuật
- Một **web app** (một codebase, một bundle chia chunk) phục vụ host (laptop), màn chiếu (projector) và player (điện thoại).
- Đồng bộ trạng thái **realtime** giữa host và tối đa ~30 điện thoại trong một phòng.
- **Engine luật chơi độc lập nội dung**: đổi pack và bộ câu hỏi mà không sửa code.
- Chống gian lận ở mức hợp lý: **người chơi không xem được đáp án** trước `REVEAL` và không sửa được trạng thái ván.
- Khôi phục được ván khi host refresh hoặc phone mất mạng.
- Deploy chính trên **Vercel + Supabase**; vẫn chơi được ở **chế độ Local** (một trình duyệt, nhiều tab) khi không cấu hình Supabase.

### 1.2 Ngoài phạm vi
- Tài khoản, đăng nhập, lưu lịch sử dài hạn.
- Ứng dụng native.
- Nhiều phòng đồng thời ở quy mô thương mại.
- Chống gian lận cấp độ thi đấu có giải thưởng.
- Upload pack tùy biến ở bản đầu (code vẫn thiết kế tổng quát để thêm sau, xem 8.4).

---

## 2. Constraints

### 2.1 Sản phẩm

| # | Ràng buộc | Cách kiểm chứng |
|---|---|---|
| PC-1 | 2–6 đội, tối đa 30 phone/phòng, một ván 60–90 phút không crash | Playtest + giả lập nhiều tab |
| PC-2 | Chỉ web, responsive; phone portrait, host landscape | Test iOS Safari + Android Chrome |
| PC-3 | Không tài khoản; vào phòng dưới 15 giây từ lúc quét QR | Bấm giờ |
| PC-4 | Chữ trên Display đọc được từ cuối phòng; hỗ trợ đủ dấu tiếng Việt | Chiếu thật |
| PC-5 | Không mất ván khi host refresh hoặc phone mất mạng | Checklist thiết bị thật |

### 2.2 Bảo mật

| # | Ràng buộc | Cách kiểm chứng |
|---|---|---|
| SC-1 | **Đáp án đúng không rời host trước `REVEAL`**: không có trong bundle phone, trong GameState, hay bảng mà player đọc được | Phép thử A (12.4) |
| SC-2 | Chỉ host (có `host_token`) ghi được GameState | Phép thử B |
| SC-3 | Phone chỉ gửi lệnh cho đúng player của mình; chỉ captain/roller đúng phase mới hợp lệ | Gửi lệnh giả từ console |
| SC-4 | Không liệt kê được phòng, người chơi hay lệnh của phòng khác | Thử `select` toàn bảng / view |
| SC-5 | Chỉ thành viên phòng nhận được state; không ai giả mạo được state phát đi | Phép thử D (12.4) |

### 2.3 Kiến trúc

| # | Ràng buộc |
|---|---|
| AC-1 | **Single writer:** chỉ Host Controller ghi GameState; phone chỉ gửi lệnh |
| AC-2 | GameState là nguồn sự thật duy nhất trong ván; `state_version` do **server** tăng |
| AC-3 | Engine không import pack, câu hỏi, React hay transport; mọi dữ liệu truyền qua tham số |
| AC-4 | Mọi chuyển phase đi qua `reduce(state, action, ctx)`; action sai phase trả lại state cũ (idempotent) |
| AC-5 | Không có luật chơi trong component React; component chỉ render và `dispatch` |
| AC-6 | Mọi chữ liên quan chủ đề lấy từ pack (labels), không viết cứng trong engine |
| AC-7 | Timer dựa trên mốc thời gian (`phaseDeadline`) cộng bù lệch đồng hồ server |
| AC-8 | Host xử lý lệnh **tuần tự** (một hàng đợi); không có hai lần commit chạy song song |
| AC-9 | Hằng số luật nằm ở một chỗ (`game/rules.ts`), không rải trong engine/UI |

### 2.4 Hiệu năng & vận hành

| # | Ràng buộc |
|---|---|
| OC-1 | Thay đổi phase hiện trên mọi phone trong ≤ 2 giây |
| OC-2 | Một lần commit sinh **đúng 1** message state tới mỗi client; client không refetch |
| OC-3 | Phòng tự xóa sau 24 giờ không hoạt động |
| OC-4 | Nằm trong gói miễn phí Supabase (200 connections, 2M message/tháng) |
| OC-5 | Payload state mỗi lần phát < 8 KB (không kèm `pack_snapshot`) |

### 2.5 Quy trình

| # | Ràng buộc |
|---|---|
| DC-1 | Test đơn vị engine xanh trước mỗi lần deploy |
| DC-2 | Không thêm tính năng ngoài danh sách; ý tưởng mới vào backlog |
| DC-3 | Nội dung câu hỏi được người có chuyên môn duyệt trước khi dùng thật |

---

## 3. Kiến trúc tổng quan

### 3.1 Thành phần

| Thành phần | Vai trò |
|---|---|
| **Host Controller** (`#host=CODE`) | Giữ `host_token`, là **người ghi duy nhất**, chạy engine, nhận lệnh từ phone, tự chuyển phase khi hết giờ. Mở trên laptop hoặc tablet riêng |
| **Display** (`#display=CODE&k=KEY`) | Chỉ đọc. Chiếu board, câu hỏi, timer; nút bật âm thanh; Screen Wake Lock |
| **Player app** (`#player=CODE`) | Hiển thị theo phase, gửi lệnh (chọn độ khó, đáp án, dẫn lối, chọn mục tiêu) |
| **Supabase** | Postgres (snapshot, lệnh, người chơi), RPC `SECURITY DEFINER`, Realtime (Broadcast private + Presence), Anonymous Auth, `pg_cron` |
| **Local adapter** | Thay Supabase khi không có cấu hình: localStorage + BroadcastChannel, **chỉ trong một trình duyệt** (nhiều tab) |
| **Content** | Pack (dữ liệu theo schema `GamePack`, bundle cùng app) và Question Bank (chỉ host nạp) |

### 3.2 Phân lớp (mục tiêu)

```
┌──────────────── apps/ (React) ────────────────┐
│  host/          player/          display/      │  Context + hooks + sections
└──────┬──────────────┬───────────────┬──────────┘
       │ dispatch     │ sendCommand   │ read-only
┌──────▼──────────────▼───────────────▼──────────┐
│  hooks/ dùng chung: useRoomSnapshot,            │
│  useCountdown, useServerClock, useLatest        │
└──────┬─────────────────────────────┬────────────┘
┌──────▼──────────────┐   ┌──────────▼────────────┐
│ game/  (pure TS)     │   │ transport/            │
│  engine/*  rules.ts  │   │  RoomTransport (iface)│
│  content/  types.ts  │   │  ├ supabase.ts        │
└──────────────────────┘   │  └ local.ts           │
                           └───────────────────────┘
```

Phụ thuộc **một chiều**: `apps → hooks → (game, transport)`. `game/` không import gì ngoài chính nó. `transport/` chỉ import `game/types`.

### 3.3 Luồng dữ liệu (mục tiêu)

```
 Phone ──insert command──▶ commands (RLS: chỉ lệnh của chính mình)
                               │ postgres_changes (RLS: chỉ host của phòng đọc được)
                               ▼
                       Host Controller
          hàng đợi tuần tự → validate → engine.reduce → state mới
                               │ RPC host_commit_state (token + CAS)
                               ▼
              rooms (snapshot, state_version+1) + đánh dấu lệnh
                               │ realtime.send(..., private) ngay trong RPC
                               ▼
               Broadcast private "room:CODE" (RLS: chỉ thành viên)
                ┌──────────────┴──────────────┐
                ▼                             ▼
             Display                    Phone (tất cả)
```

- Phone **không ghi** GameState, chỉ **gửi lệnh**.
- State chỉ được phát **từ database** (trong RPC), nên client không giả mạo được.
- Mọi client bỏ qua bản có `stateVersion` ≤ bản đang có.

---

## 4. Tech stack

| Lớp | Lựa chọn | Ghi chú |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | Một SPA; mỗi app (host/player/display) là một lazy chunk |
| Styling | Tailwind 4 + CSS variables + `[data-style="pixel"]` | Theme lấy từ `pack_snapshot.theme` |
| Backend | **Supabase**: Postgres + RLS + RPC + Realtime (Broadcast private, Presence) + Anonymous Auth + `pg_cron` | Không có server riêng |
| Hosting | **Vercel** (ưu tiên) | Static build; hash routing nên không cần rewrite |
| Test | Vitest | Ưu tiên test engine |
| Thư viện khác | `qrcode` | Không thêm thư viện state management; dùng React Context |

---

## 5. Cấu trúc project & quy ước code

### 5.1 Hiện trạng

```
src/
├── App.tsx              Router theo hash, lazy load 3 app
├── components/
│   ├── Background.tsx   Nền + useCountdown + âm thanh (lẫn lộn)
│   ├── Board.tsx        Board serpentine + token SVG
│   ├── HostApp.tsx      ~970 dòng, ~20 useState, 4 effect, ref thủ công
│   ├── PlayerApp.tsx    ~550 dòng, 4 effect
│   └── DisplayView.tsx  ~460 dòng, 2 effect
├── game/
│   ├── engine.ts        ~950 dòng: reduce + mọi luật
│   ├── engine.test.ts
│   ├── pack.ts          createChristmasPack(length) dựng pack bằng code
│   ├── questions.ts     Bộ câu hỏi mặc định
│   ├── questionValidator.ts
│   ├── themeAssets.tsx  SVG nhân vật
│   └── types.ts
└── lib/
    ├── supabase.ts      Client + getPublicBaseUrl
    └── api.ts           ~480 dòng: mỗi hàm có 2 nhánh (Supabase / Local)
```

### 5.2 Mục tiêu

```
src/
├── App.tsx                         Router theo hash (giữ nguyên)
├── apps/
│   ├── host/
│   │   ├── HostApp.tsx             Main: chọn section theo session/phase
│   │   ├── HostContext.tsx         Provider + useHost()
│   │   ├── hooks/                  useHostSession, useQuestionBank, useHostController,
│   │   │                           useCommandInbox, useAutoAdvance, useJoinLinks
│   │   └── sections/               Setup, Lobby, TurnControl, RefereePanel, Scoreboard, GameOver
│   ├── player/
│   │   ├── PlayerApp.tsx, PlayerContext.tsx
│   │   ├── hooks/                  usePlayerSession, useSendCommand
│   │   └── sections/               Join, Lobby, Choose, Answer, Roll, Resolve, Result
│   └── display/
│       ├── DisplayView.tsx, DisplayContext.tsx
│       ├── hooks/                  useWakeLock, useAudioUnlock
│       └── sections/               Lobby, Board, Choose, Question, Reveal, Card, Result
├── components/                     UI dùng chung: Board, Background, Countdown, TokenSprite
├── hooks/                          useRoomSnapshot, useCountdown, useServerClock, useLatest
├── game/
│   ├── types.ts
│   ├── rules.ts                    Hằng số luật (7.3)
│   ├── engine/                     reduce.ts + module theo hệ thống luật (7.3)
│   └── content/                    schema, validators, buildBoard, packs/christmas/, questions/
└── transport/
    ├── types.ts                    RoomTransport interface
    ├── supabase.ts
    ├── local.ts
    └── index.ts                    Chọn adapter theo cấu hình
```

### 5.3 Quy ước code

- **Main component chỉ ghép section.** Mỗi section một file, nhận dữ liệu qua Context, không truyền `state`/`pack`/`dispatch` qua nhiều tầng props.
- **Context cho dữ liệu trung tâm của ván:** `state`, `pack`, `session`/`me`, `dispatch` hoặc `sendCommand`, `countdown`. **Không** đưa state của form (tạo phòng, ô nhập của trọng tài) vào Context; để local trong section.
- **Component không gọi `useEffect` trực tiếp.** Mỗi effect nằm trong một custom hook đặt tên theo mục đích (`useAutoAdvance`, `useWakeLock`...). Giá trị suy ra được từ state thì tính khi render (hoặc `useMemo`), không đồng bộ bằng effect.
- **Callback realtime** đọc state mới nhất qua `useLatest(value)` (ref), không dựa vào closure.
- **Không có luật chơi trong hook/component**; hook chỉ gọi `reduce` và transport.
- Hằng số luật chỉ đọc từ `game/rules.ts`.

---

## 6. Routing & entry points

Một SPA, định tuyến bằng **hash** (không cần rewrite trên Vercel).

| Hash | Màn hình | Quyền |
|---|---|---|
| `/` *(không hash)* | Tạo phòng / khôi phục phòng gần nhất nếu còn `host_token` | Tạo phòng mới |
| `#host=CODE` | Host Controller | Có `host_token` (localStorage), ghi GameState |
| `#display=CODE&k=KEY` | Display, chỉ đọc | `KEY` (display key) cấp quyền nhận state (13.3) |
| `#player=CODE` | Player app, tự điền mã phòng | Gửi lệnh cho player của mình |

- QR trong lobby mã hóa `{PUBLIC_URL}/#player={CODE}`. Host Controller hiện thêm link Display (có `KEY`) để mở trên máy chiếu.
- `PUBLIC_URL` lấy từ `VITE_PUBLIC_URL`; nếu trống thì dùng `window.location.origin` (đúng cho Vercel, kể cả preview).
- Chỉ **một Host Controller** ghi được tại một thời điểm (CAS `state_version`).
- Chế độ một màn hình (mirror): Controller có tùy chọn **ẩn đáp án** trước `REVEAL`.

---

## 7. Game engine

### 7.1 Nguyên tắc
- **Pure functions:** nhận state và dữ liệu vào, trả state mới. Không React, không DB, không `Date.now()`/random ẩn (nhận qua `ctx`).
- **Không import nội dung:** pack và Question Bank truyền qua `ctx`.
- Mọi chuyển phase là một **action** đi qua `reduce(state, action, ctx)`.
- Engine **không** tăng `stateVersion` (server làm, AC-2).

### 7.2 Hiện trạng
- `reduce` đã tồn tại với guard theo phase, hỗ trợ `isFinal`, `isBonus`, `ROOM_EVENT`, pause, chỉnh tay của host; có `engine.test.ts`.
- Toàn bộ luật nằm trong một file ~950 dòng. Luật vẫn là bản 1.0: chưa có `CHOOSE_DIFFICULTY`, ô `gate`, thưởng ô theo độ khó, catch-up theo khoảng cách, swap tự động, `correctCount`, vòng cuối; còn `extraRoll`; thời gian 20/30/45s.
- Engine tự tăng `stateVersion` trong mỗi nhánh, server cũng tăng: hai bộ đếm.
- Undo stack nằm trong `HostApp` (bộ nhớ, tối đa 3 bước).

### 7.3 Mục tiêu

**Signature:** `reduce(state, action, ctx) → state mới`. `ctx = { pack, questionBank, now, rng }`.

**Module:**

| File | Trách nhiệm |
|---|---|
| `rules.ts` | `DIFFICULTY = { easy: {sec:30, stars:1, bonusSteps:0}, medium: {60,2,1}, hard: {120,3,2} }`, `FINAL_SEC=120`, `CHOOSE_SEC=20`, `READ_SEC=20`, `SELECT_TARGET_SEC=15`, `MIN_ANSWER_SEC=15`, `CATCH_UP_GAP=6`, `EVENT_MOVE_CAP=6`, `CHALLENGE_MAX_STEPS=2`, `SUBMIT_GRACE_MS=500` |
| `engine/reduce.ts` | Router theo `action.type` + guard phase; gọi các module bên dưới |
| `engine/turn.ts` | `beginTurn`, `nextTurn` (skip, lượt thêm), `roundNumber`, vòng cuối |
| `engine/timing.ts` | Tính `answerDurationSec` và `phaseDeadline` |
| `engine/questions.ts` | `pickQuestion(used, {difficulty, isFinal})`, `toPublicQuestion`, chấm |
| `engine/movement.ts` | Sinh số bước dẫn lối (`diceResult`), `stepsFor(turn)`, Cổng đích, `clampEventMove` |
| `engine/tiles.ts` | Chia nhánh theo loại ô |
| `engine/effects.ts` | Áp dụng hiệu ứng thẻ, shield, swap |
| `engine/events.ts` | Thử thách, sự kiện cả phòng |
| `engine/roles.ts` | Xoay captain/roller theo online |
| `engine/scoring.ts` | ⭐, `correctCount`, `computeRankings` |
| `engine/referee.ts` | Chỉnh tay của host |

**Action:**
- Luồng lượt: `START_GAME`, `BEGIN_TURN`, `CHOOSE_DIFFICULTY`, `BEGIN_ANSWER`, `SUBMIT_ANSWER`, `TIME_EXPIRED`, `REVEAL`, `ROLL`, `FINISH_MOVE`, `RESOLVE_TILE`.
- Ô đặc biệt: `APPLY_CHANCE`, `SELECT_TARGET`, `JUDGE_CHALLENGE`, `RESOLVE_ROOM_EVENT`, `NEXT_TURN`.
- Host: `TOGGLE_PAUSE`, `ADJUST_POINTS`, `MOVE_TEAM`, `SET_TURN_MODIFIER`, `ADJUST_TIMER`, `SKIP_QUESTION`, `SET_CAPTAIN`, `TOGGLE_LOCK`, `SET_TEAM_PROFILE` (chỉ ở `LOBBY`: tên 1–24 ký tự, avatar thuộc `pack.avatarLibrary`, không trùng đoàn khác), `SYNC_PLAYERS`, `END_BY_TIME_LIMIT`, `RESTORE_SNAPSHOT` (undo).

**Quy tắc luật (GDD 1.1):**
- **Chọn độ khó:** `BEGIN_TURN` → nếu `position === N-2` thì `READ` với `isFinal`; nếu có `forcedDifficulty` thì `READ` với độ khó đó; còn lại `CHOOSE_DIFFICULTY` (deadline `CHOOSE_SEC`). `TIME_EXPIRED` ở phase này → `medium`.
- **Thời gian trả lời:** `base = question.timeLimitSec ?? DIFFICULTY[d].sec` (chung kết `FINAL_SEC`); nếu `halveAnswerTime` thì `max(MIN_ANSWER_SEC, round(base/2))`; `answerTimeOverrideSec` (host chỉnh tay) đè lên tất cả. Modifier dùng một lần rồi xóa.
- **Đúng câu thường:** `stars += question.points ?? DIFFICULTY[d].stars`, `correctCount++`, ghi `turn.difficultyBonus` và `turn.catchUpBonus` (= 1 nếu `max(position các đội) − position ≥ CATCH_UP_GAP`, tính tại `REVEAL`).
- **Di chuyển bằng dẫn lối:** `steps = diceResult + difficultyBonus + catchUpBonus`; `to = min(from + steps, N-2)`. Nếu `to === N-2` → `READ` với `isFinal` ngay, **không** resolve ô.
- **Di chuyển do sự kiện** (`move`, `moveTo`, câu thưởng, thử thách): giới hạn ±`EVENT_MOVE_CAP` (trừ `moveTo`), chặn trong `[0, N-2]`, **không** resolve ô mới; đến `N-2` thì thi chung kết ở lượt sau.
- **`swapPosition`:** ứng viên = các đội có `position` lớn nhất trong số `from < position < N-2`. 0 ứng viên → +2⭐. 1 → đổi ngay. Nhiều → `SELECT_TARGET` (deadline `SELECT_TARGET_SEC`, hết giờ chọn ứng viên đầu tiên theo `turnOrder`). Mục tiêu có `shield` → tiêu hao shield, không đổi.
- **`shield`** chặn 1 hiệu ứng bất lợi của chính đội (`move<0`, `addPoints<0`, `skipTurn`, `timePenalty`) hoặc việc bị chọn để đổi chỗ. `forceDifficulty` không phải bất lợi.
- **`timePenalty`** → `halveAnswerTime = true`. **`forceDifficulty`** → `forcedDifficulty`.
- **`extraTurn`:** nếu `team.extraTurnRound === roundNumber` → +1⭐ thay thế; ngược lại ghi `extraTurnRound = roundNumber` và lượt kế là của đội này (`turn.isExtraTurn = true`).
- **`extraRoll`:** bỏ khỏi `Effect`.
- **Câu toàn phòng:** mở `SUBMIT_ANSWER` cho mọi captain online, 1 đáp án/đội; khi đủ hoặc hết giờ → mọi đội đúng +`roomEvent.rewardCorrectPoints` (mặc định 2⭐).
- **Vòng:** `roundNumber` tăng khi lượt (không phải lượt thêm) quay lại đội có `turnOrder` nhỏ nhất.
- **Hết giờ cả trận:** `END_BY_TIME_LIMIT` đặt `finalRound = true`; khi vòng hiện tại kết thúc mà chưa ai thắng → `GAME_OVER`. Xếp hạng: vị trí → ⭐ → `correctCount` → đồng hạng.
- **Undo:** host giữ tối đa 3 snapshot trong bộ nhớ; `RESTORE_SNAPSHOT` ghi lại snapshot cũ như một commit mới (server vẫn tăng `state_version`).
- Mọi luật có test đơn vị, gồm trường hợp không hợp lệ.

---

## 8. Content layer

### 8.1 Ba lớp

| Lớp | Nội dung | Nằm ở đâu |
|---|---|---|
| **Schema** | Type `GamePack`, `Question` + validator | `game/types.ts`, `game/content/validators/` |
| **Pack** | Board theo từng độ dài, 14 thẻ Cơ hội, 10 thử thách, 3 sự kiện cả phòng, team preset, theme, nhãn | `game/content/packs/christmas/` (dữ liệu, bundle cùng app) |
| **Question Bank** | Câu hỏi kèm đáp án | **Chỉ host** nạp (8.2) |

### 8.2 Question Bank: chỉ ở phía host (SC-1)
- Phone và Display **không import** chunk câu hỏi.
- Hai cách nạp: (1) host upload JSON/CSV, giữ trong bộ nhớ host, không lưu server; (2) bộ mặc định là chunk dynamic import, chỉ Host Controller nạp. *(Giới hạn: ai tự mở route host vẫn tải được chunk mặc định; chấp nhận cho bản đầu.)*
- GameState chỉ chứa `PublicQuestion` (không có `answer`). `correctAnswerIndex` chỉ được ghi vào state **tại `REVEAL`**.
- Chấm đúng/sai do host.
- Khuyến nghị số câu (board 48): 30 dễ, 30 vừa, 25 khó, 10 chung kết. Validator cảnh báo nếu một nhóm ít hơn 5 câu.

### 8.3 Validation
- Question Bank và Pack kiểm tra bằng validator khi nạp: thiếu trường, đáp án ngoài phạm vi, hiệu ứng không hợp lệ → báo lỗi theo vị trí. Có file mẫu để tải.
- `schemaVersion` cho cả hai để nâng cấp định dạng.
- Ràng buộc pack: mỗi board có ô đầu `start`, ô `N-2` là `gate`, ô `N-1` là `finish`, không có `gate`/`finish` ở chỗ khác; thưởng di chuyển của thử thách ≤ `CHALLENGE_MAX_STEPS`; hiệu ứng `move` trong khoảng ±6.
- Pack được **chụp lại lúc tạo phòng** vào `pack_snapshot` (bất biến trong ván); state phát đi không kèm pack.

### 8.4 Pack dạng dữ liệu (chuẩn bị cho upload pack)
- **Hiện trạng:** `createChristmasPack(length)` dựng board bằng code.
- **Mục tiêu:** pack là **dữ liệu thuần** theo schema `GamePack`. Board khai báo sẵn cho từng độ dài hỗ trợ:
  ```ts
  boards: Partial<Record<36 | 48 | 60, TileDef[]>>   // TileDef = { type, name, value?, zone }
  zones: { id, name, color }[]
  teamPresets: { name, tokenKey, slogan? }[]          // tokenKey là key trong avatarLibrary
  avatarLibrary: { key, name, src }[]                  // kho nhân vật để host chọn (GDD 8.3)
  ```
  `buildBoard(pack, length)` chỉ đọc dữ liệu và gắn `index`, không sinh ô bằng thuật toán. Lý do: dễ kiểm tra bằng mắt, dễ validate, và một file JSON upload sau này đi qua đúng đường nạp/validate giống pack mặc định.
- **Bản đầu:** chỉ dùng pack Giáng Sinh mặc định. Thêm upload pack = thêm 1 input file + gọi validator, không sửa engine.
- Board 24 ô chỉ dùng cho tài liệu/minh họa, không có trong `BoardLength` của settings.

### 8.5 Quy tắc để engine giữ độc lập
- Engine không chứa chữ về chủ đề; tên gọi lấy từ `pack.labels`.
- Hiệu ứng là dữ liệu thuộc tập hiệu ứng lõi (GDD 6.3).
- State chỉ lưu **ID** của thẻ/thử thách/sự kiện và `tokenKey`; nội dung và hình lấy từ pack/registry.

### 8.6 Theme & bộ SVG nhân vật
1. **Design tokens qua CSS variables:** `ThemeConfig` trong `pack_snapshot.theme` (`styleVariant`, `colors`, `effectsEnabled`, `soundEnabled`). Root của mỗi app gắn `data-style` và inject màu thành CSS custom properties. Host chỉnh màu nhấn/hiệu ứng lúc tạo phòng.
2. **Style variant qua CSS** (`[data-style="pixel"]`): viền bậc thang, bóng đổ cứng, nút lún, `image-rendering: pixelated`.
3. **SVG registry** (`themeAssets`): `getTokenAsset(styleVariant, tokenKey)`; ưu tiên nhân vật Kinh Thánh (`shepherd`, `magi`, `angel`, `travelers`, `simeon`, `anna`).

---

## 9. State machine

### 9.1 Các phase
`LOBBY`, `TURN_START`, `CHOOSE_DIFFICULTY`, `READ`, `ANSWER`, `REVEAL`, `ROLL`, `MOVE`, `RESOLVE_TILE`, `CHANCE_CARD`, `CHALLENGE`, `ROOM_EVENT`, `GAME_OVER`.

`paused` là cờ phủ (kèm `pausedRemainingMs`) bật được ở mọi phase; resume tính lại `phaseDeadline = now + pausedRemainingMs`. `turn.awaitingSwapTarget` (còn ứng viên trong `turn.swapCandidates`) là trạng thái con của `CHANCE_CARD`.

### 9.2 Chuyển phase

`TurnState` dùng cờ `isFinal` và `isBonus` để tái sử dụng luồng `READ → ANSWER → REVEAL`.

| Từ | Điều kiện | Đến | Deadline |
|---|---|---|---|
| `LOBBY` | Host bắt đầu | `TURN_START` | — |
| `TURN_START` | Đội có `skipNext` | `TURN_START` (đội kế; xóa cờ) | — |
| `TURN_START` | Đội ở Cổng đích (`pos === N-2`) | `READ` (`isFinal`) | `READ_SEC` |
| `TURN_START` | Có `forcedDifficulty` | `READ` (độ khó bị khóa) | `READ_SEC` |
| `TURN_START` | Còn lại | `CHOOSE_DIFFICULTY` | `CHOOSE_SEC` |
| `CHOOSE_DIFFICULTY` | Captain chọn / hết giờ (→ `medium`) | `READ` | `READ_SEC` |
| `READ` | Host mở hoặc hết giờ | `ANSWER` | thời gian trả lời (7.3) |
| `ANSWER` | Captain khóa (hoặc đủ captain ở câu toàn phòng) / hết giờ + ân hạn | `REVEAL` | — (host bấm) |
| `REVEAL` | `isFinal` + Đúng | `GAME_OVER` | — |
| `REVEAL` | `isFinal` + Sai | `TURN_START` (đội kế) | — |
| `REVEAL` | `isBonus` | áp thưởng nếu đúng → `TURN_START` | — |
| `REVEAL` | Câu thường + Đúng | `ROLL` | — |
| `REVEAL` | Câu thường + Sai | `TURN_START` (đội kế) | — |
| `ROLL` | Người dẫn lối bấm "Dẫn lối" | `MOVE` | — |
| `MOVE` | Tới hoặc vượt `N-2` | `READ` (`isFinal`, không resolve ô) | `READ_SEC` |
| `MOVE` | Dừng ở ô thường | `RESOLVE_TILE` | — |
| `RESOLVE_TILE` | Ô Cơ hội | `CHANCE_CARD` → (câu thưởng: `READ` + `isBonus`; swap nhiều ứng viên: chờ `SELECT_TARGET`) → `TURN_START` | `SELECT_TARGET_SEC` |
| `RESOLVE_TILE` | Ô Thử thách | `CHALLENGE` → `TURN_START` | thời gian thử thách |
| `RESOLVE_TILE` | Ô Cả phòng | `ROOM_EVENT` (câu toàn phòng dùng `READ/ANSWER/REVEAL`) → `TURN_START` | — |
| `RESOLVE_TILE` | Ô điểm / nghỉ chân | `TURN_START` | — |
| bất kỳ | `finalRound` và vòng vừa kết thúc | `GAME_OVER` | — |

`nextTurn` quyết định đội kế tiếp: ưu tiên lượt thêm, bỏ qua `skipNext`, cập nhật `roundNumber`, xoay role.

### 9.3 Điều khiển
- **Hiện trạng:** host bấm chuyển phần lớn phase; có `phaseDeadline` và auto `TIME_EXPIRED` ở Host Controller.
- **Mục tiêu:** phase có deadline tự chuyển (`useAutoAdvance`), host vẫn bấm chuyển sớm được. `REVEAL`, `CHALLENGE` và sự kiện cả phòng luôn chờ host (MC dẫn).

### 9.4 Ngôi sao dẫn lối (hiển thị của `ROLL`)
- **Tên nội bộ giữ nguyên** để tránh đổi engine, RPC và test: `settings.diceType` (`d6` = 6 sao, `d4` = 4 sao), `turn.diceResult` (số bước dẫn lối), phase/action `ROLL`, lệnh `request_roll`, `rollerId` (Người dẫn lối). Chỉ chữ trên UI đổi.
- **Số do host sinh** như cũ (single writer, AC-1). Hiệu ứng chỉ chạy ở Display và Player, đọc `diceResult` từ GameState; **luôn dừng ở đúng `diceResult`**, không random riêng trên từng máy.
- **Hiệu ứng:** vệt sáng chạy qua `diceType` sao, chậm dần, dừng ở sao `diceResult` trong ~2.5s (trong khung ~5s của `ROLL`/`MOVE`).
- **Vào lại giữa chừng:** máy nhận state khi đã có `diceResult` (reconnect, mở Display muộn) hiện ngay sao kết quả, không chạy lại hiệu ứng.
- **`prefers-reduced-motion`:** bỏ hiệu ứng, hiện ngay sao kết quả.

---

## 10. Data model

### 10.1 Hiện trạng (`supabase/schema.sql`, đã áp 2026-12-04)

Phần database của 10.2 đã áp lên Supabase và qua kiểm chứng Phase 0 (12.4). Client chưa dùng các phần mới (xem 11.1).

| Bảng / đối tượng | Cột chính | Quyền |
|---|---|---|
| `rooms` | `code` (unique), `host_token_hash`, `host_auth_uid`, `display_key_hash`, `phase`, `state_version`, `is_locked`, `settings`, `pack_snapshot`, `state` (GameState), `last_activity` | Không policy: chỉ truy cập qua RPC |
| `room_displays` | `room_id`, `auth_uid` | Không policy: chỉ ghi qua `join_as_display` |
| `players` | `room_id`, `team_key`, `auth_uid` (not null), `name`, `role` | `select`: chính mình hoặc thành viên phòng; `insert`: `auth_uid = auth.uid()` |
| `commands` | `room_id`, `player_id`, `auth_uid`, `turn_number`, `kind` (CHECK 4 loại, có `choose_difficulty`), `payload`, `status`, `client_request_id` (unique theo phòng) | `insert`: chính mình, đúng phòng; `select`: host của phòng hoặc người gửi |
| `realtime.messages` | | `select`: thành viên phòng theo topic `room:CODE`; `insert`: chỉ `presence` |
| Helper | `hash_host_token`, `is_room_host`, `is_room_member`, `is_room_member_by_topic` | `SECURITY DEFINER`, `search_path = ''` |
| RPC | `create_game_room` (cần đăng nhập, trả `display_key`), `get_room_by_code`, `host_commit_state` (token + CAS + đánh dấu lệnh + `realtime.send`), `host_kick_player`, `join_as_display`, `claim_host`, `server_now` | `SECURITY DEFINER` |
| Publication | `commands`, `players` | Bỏ `rooms` |

Migration chạy lại được (`drop policy if exists`, kiểm publication trước khi thêm/bớt). `schema.sql` là ảnh chụp cho DB mới; DB đang chạy nâng cấp bằng file trong `supabase/migrations/`. Migration 2026-12-09: đổi `rooms.current_turn` → `state` (cột luôn chứa cả GameState); bỏ bảng `teams`, `answers` và cột `players.team_id` (đoàn và lịch sử trả lời nằm trong GameState, không ai đọc các bảng này); `create_game_room(p_code, p_host_token, p_settings, p_pack_snapshot, p_state)` bỏ `p_teams`. Policy `select` của `players` phải có `auth_uid = auth.uid()` vì `insert ... returning` cần đọc dòng vừa tạo, mà `is_room_member` chưa thấy dòng đó.

### 10.2 Mục tiêu

| Bảng | Thay đổi |
|---|---|
| `rooms` | Thêm `host_auth_uid uuid` (13.3), `display_key_hash text` |
| `room_displays` *(mới)* | `room_id`, `auth_uid`, `created_at`: thiết bị Display đã xác thực bằng display key |
| `players` | Bỏ `select using(true)`; chỉ thành viên cùng phòng đọc được. Phone **không** cần đọc bảng này (lấy players từ GameState) |
| `commands` | CHECK `kind` thêm `choose_difficulty`. `select`: chỉ host của phòng hoặc chính người gửi |
| `teams`, `answers` | **Bỏ** (2026-12-09); dữ liệu nằm trong GameState |
| `rooms_public` | **Bỏ**; đọc phòng chỉ qua RPC `get_room_by_code` |
| RPC mới | `server_now()`, `join_as_display(code, key)`, `host_commit_state` gọi `realtime.send` (11.3) |
| Hàm helper | `is_room_member(room_id)` `SECURITY DEFINER`: host (`host_auth_uid`), player (`players.auth_uid`) hoặc display (`room_displays`) |

### 10.3 GameState (`rooms.state`, mục tiêu)

```ts
interface GameState {
  roomId; code; stateVersion;              // stateVersion do server gán
  phase; paused; pausedRemainingMs; phaseDeadline; isLocked;
  settings: { boardLength: 36|48|60; diceType; timeLimitMin: number|null; showOptionsOnPhone; difficultyTimes };
  teams: TeamState[]; players: PlayerState[];
  activeTeamIndex; roundNumber; finalRound; turn: TurnState|null;
  usedQuestionIds; usedFinalIds; winnerTeamId; lastEventLog;
  gameStartedAt: number|null;              // để tính giới hạn giờ cả trận
}
interface TeamState {
  id; name; color; tokenKey; slogan; turnOrder;
  position; stars; correctCount;
  skipNext; shield; extraTurnRound: number|null;
  nextTurnModifiers: { halveAnswerTime?; forcedDifficulty?; answerTimeOverrideSec? };
  captainId; rollerId;
}
interface TurnState {
  turnNumber; teamId; isExtraTurn;
  difficulty: Difficulty|null; question: PublicQuestion|null;
  isFinal; isBonus; bonusRewardSteps; answerDurationSec;
  selectedAnswer; selectedByPlayerId; isCorrect; correctAnswerIndex /* chỉ sau REVEAL */;
  explanation; source;
  diceResult; difficultyBonus: 0|1|2; catchUpBonus: 0|1; fromPosition; toPosition;
  chanceCardId; awaitingSwapTarget; swapCandidates: string[];
  challengeId; roomEventId; roomEventAnswers; eventMessage;
}
```
Kích thước ước tính: 30 player + 6 đội + turn ≈ 5–6 KB (OC-5).

### 10.4 Quyền truy cập (mục tiêu)

| Đối tượng | Quyền |
|---|---|
| Host Controller | Ghi `rooms`/`players`/`commands.status` chỉ qua RPC kiểm `hash(host_token)` + CAS. Đọc `commands`, `players` của phòng mình (RLS theo `host_auth_uid`) |
| Player | Đọc phòng qua RPC; insert `players` (chính mình) và `commands` (chính mình, đúng phòng); nhận Broadcast của phòng mình |
| Display | Đọc phòng qua RPC; nhận Broadcast sau khi `join_as_display` |
| Anon bất kỳ | Không `select` được bảng hay view nào để liệt kê phòng |

---

## 11. Luồng dữ liệu & realtime

### 11.1 Hiện trạng
- Đã có: bảng `commands`, RPC `host_commit_state` (token + CAS), `pack_snapshot` tách riêng, Presence, Local adapter.
- Phone và Display nghe **`postgres_changes` UPDATE trên `rooms`** để nhận state.
- Host nghe `postgres_changes` INSERT trên `commands` và thay đổi trên `players`.
- **Mọi client** nghe thay đổi `players`; mỗi event mỗi client query lại bảng `players`.
- `api.ts` gộp hai chế độ bằng nhánh `if (!sb)` trong từng hàm.

### 11.2 Vấn đề

| # | Vấn đề | Hậu quả |
|---|---|---|
| R1 | Policy `rooms ... using(false)` chặn cả SELECT; Realtime áp RLS cho `postgres_changes` | Phone/Display ở chế độ Supabase không nhận được state. **DB đã sửa** (Broadcast private, Phase 0 xác nhận player/display nhận state); client vẫn nghe `postgres_changes` nên cần Phase 2 |
| R2 | Hai lệnh đến gần nhau: hai `dispatch` cùng đọc một `stateRef` | Commit sau bị CAS từ chối hoặc lệnh bị mất |
| R8 | Mỗi lần có người join, mọi phone query lại `players` | ~900 query trong lobby 30 người |
| — | `postgres_changes` trên `rooms` gửi cả dòng (kèm `pack_snapshot`) | Vượt OC-5, tốn quota |

### 11.3 Mục tiêu

1. **`RoomTransport` interface**, hai adapter:
   ```ts
   interface RoomTransport {
     createRoom(input): Promise<{ room, hostToken, displayKey }>;
     getRoom(code): Promise<RoomBundle | null>;
     serverNow(): Promise<number>;
     commitState(args: { roomId; hostToken; expectedVersion; next; processed; rejected }): Promise<GameState>;
     joinAsPlayer(args): Promise<PlayerState>;
     joinAsDisplay(code, key): Promise<void>;
     sendCommand(args): Promise<void>;
     fetchPendingCommands(roomId): Promise<RoomCommand[]>;
     kickPlayer(args): Promise<void>;
     subscribe(args: { code; role: 'host'|'player'|'display'; playerId?;
                       onState; onCommand?; onPlayers?; onPresence? }): () => void;
   }
   ```
   `transport/index.ts` chọn `supabase` nếu có `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`, ngược lại `local`.
2. **Phát state từ database qua Broadcast private:** trong `host_commit_state`, sau khi update thành công:
   ```sql
   perform realtime.send(
     jsonb_build_object('stateVersion', v_updated.state_version, 'state', v_updated.state),
     'state', 'room:' || v_updated.code, true);
   ```
   Client subscribe `channel('room:CODE', { config: { private: true } })`, nghe event `state`.
3. **RLS trên `realtime.messages`:** `select` (nhận) khi `is_room_member(room theo realtime.topic())`; `insert` chỉ cho `extension = 'presence'` và là thành viên. Không client nào gửi được event `state`.
4. **Host nhận lệnh** qua `postgres_changes` INSERT `commands` (RLS select theo `host_auth_uid`); khi khởi động/refresh đọc lại lệnh `pending` của `turn_number` hiện tại.
5. **Host nhận danh sách người chơi** qua `postgres_changes` trên `players` (chỉ host), đưa vào GameState bằng `SYNC_PLAYERS`. Phone/Display lấy players từ GameState.
6. **Hàng đợi dispatch tuần tự** trong `useHostController` (AC-8): action mới chờ commit trước xong; CAS lỗi thì tải lại snapshot rồi xử lý tiếp.
7. **Idempotent:** `client_request_id` chống gửi đúp; host bỏ qua lệnh đã xử lý (theo `id`).
8. **Local adapter:** giữ hành vi hiện tại (localStorage + BroadcastChannel); chỉ hoạt động trong một trình duyệt, dùng cho demo và dev.

### 11.4 Một lượt đi qua hệ thống

1. Host `BEGIN_TURN` → `CHOOSE_DIFFICULTY` → commit → Broadcast → Captain thấy 3 nút Dễ/Vừa/Khó.
2. Captain bấm → lệnh `choose_difficulty` → host validate (phase, `turn_number`, đúng captain) → `CHOOSE_DIFFICULTY` → `READ` → commit.
3. Host mở trả lời (hoặc hết `READ_SEC`) → `ANSWER` → commit.
4. Captain bấm đáp án → lệnh `submit_answer` → host validate (+ `created_at ≤ phaseDeadline + 500ms`) → `SUBMIT_ANSWER` → commit, đánh dấu lệnh `processed`.
5. Host bấm công bố → `REVEAL`: host chấm, ghi `correctAnswerIndex`, `difficultyBonus`, `catchUpBonus`.
6. Đúng: Người dẫn lối bấm "Dẫn lối" → `request_roll` → `ROLL` (host sinh số; Display/Player chạy hiệu ứng sao, xem 9.4) → `MOVE` → `RESOLVE_TILE` hoặc chung kết nếu tới `N-2`.
7. Hết lượt: `NEXT_TURN` → xoay role, chuyển đội, cập nhật vòng.

---

## 12. Bảo mật

### 12.1 Mô hình mối đe dọa
Mức mục tiêu: **người chơi tò mò hoặc nghịch** (mở DevTools, thử sửa state), không phải kẻ tấn công có chủ đích.

### 12.2 Đe dọa và biện pháp

| Đe dọa | Hiện trạng | Biện pháp mục tiêu |
|---|---|---|
| Xem đáp án qua bundle | Chunk câu hỏi chỉ host nạp | Giữ nguyên; upload JSON cho nội dung quan trọng |
| Xem đáp án qua state | `correctAnswerIndex` chỉ ghi ở `REVEAL` | Giữ nguyên; test engine khẳng định null trước `REVEAL` |
| Ghi đè GameState | Chỉ qua RPC kiểm token + CAS | Giữ nguyên |
| Giả danh player khác | RLS `commands` theo `auth_uid` | Giữ nguyên |
| Liệt kê phòng / người chơi / lệnh | `rooms_public` không RLS; `players`, `commands`, `answers` select `true` | Bỏ view; RLS theo thành viên phòng |
| Giả mạo state phát đi | (chưa áp dụng) | State chỉ phát từ RPC; client không có quyền `insert` event `state` |
| Nghe lén phòng khác | (chưa áp dụng) | Kênh private + RLS `realtime.messages` |
| Đoán mã phòng | Mã 5 ký tự | Bỏ ký tự dễ nhầm; khóa phòng khi đủ người |

### 12.3 `host_token` và `host_auth_uid`
- `host_token` sinh ngẫu nhiên khi tạo phòng, lưu localStorage của host; server chỉ lưu hash. Dùng để **ghi** (RPC) và để mở Controller trên thiết bị khác.
- `host_auth_uid` = `auth.uid()` ẩn danh của trình duyệt tạo phòng. Dùng để **đọc** qua RLS (`commands`, `players`, Broadcast). Mở Controller trên thiết bị khác: RPC `claim_host(code, host_token)` cập nhật `host_auth_uid` sang thiết bị mới.

### 12.4 Phép thử kiểm chứng

| Phép thử | Cách làm | Nếu thất bại |
|---|---|---|
| **A: Lộ đáp án** | Mở `#player=CODE`, DevTools → Network/Sources, tìm đáp án trong bundle và message realtime trước `REVEAL` | Vi phạm SC-1 |
| **B: Ghi trái phép** | Từ console tab player, thử update `rooms` hoặc gọi RPC thiếu token | Vi phạm SC-2 |
| **C: Race** | Hai captain bấm đồng thời với lúc host công bố; hai tab Host ghi cùng lúc | Lost update (AC-8) |
| **D: Nghe lén / giả mạo** | Client không thuộc phòng subscribe `room:CODE`; client thuộc phòng thử `send` event `state` | Vi phạm SC-5 |
| **E: Liệt kê** | `select` trên `rooms`, `players`, `commands`, `answers` không filter | Vi phạm SC-4 |

**Kết quả Phase 0 (2026-12-04, `scripts/phase0-verify.mjs`, 43/43 đạt):** B, D, E đạt ở tầng database; Player/Display nhận state qua Broadcast private, người lạ không subscribe được, player gửi event `state` giả thì không ai nhận. Lần chạy đầu host gặp `MissingPartition` khi subscribe (project mới, tự hết ở lần sau): client cần subscribe lại khi `CHANNEL_ERROR`. Chưa kiểm: A, C, presence trên kênh private, player bị kick có mất quyền nhận broadcast không.

---

## 13. Danh tính, rejoin, presence

### 13.1 Danh tính
- Mọi client (host, display, player) gọi **Supabase Anonymous Sign-In** khi mở app; `auth.uid()` là danh tính dùng cho RLS.
- Player lưu `playerId` + mã phòng trong localStorage để rejoin.

### 13.2 Rejoin
- Player: `rejoin()` đọc localStorage, gọi `get_room_by_code`, kiểm player còn tồn tại, khôi phục màn hình theo phase. Bị kick (không còn trong DB) → xóa localStorage, về màn Join.
- Host: mở lại `#host=CODE` với `host_token` → nạp snapshot → xử lý lệnh `pending`.

### 13.3 Display
- Khi tạo phòng, server sinh `display_key` (trả về một lần, lưu hash). Host Controller hiện link `#display=CODE&k=KEY`.
- Display gọi `join_as_display(code, key)` → thêm `auth.uid()` vào `room_displays` → được nhận Broadcast.
- Mở Display trên cùng trình duyệt với host không cần key (đã là `host_auth_uid`).

### 13.4 Presence
- Dùng **Realtime Presence** trên kênh phòng (0 lần ghi DB). Host gộp presence vào `players[].isOnline` qua `SYNC_PLAYERS`.
- `rotateRoles` chỉ chọn người online; đội 1 người online kiêm Captain + Roller; cả đội offline → giữ lượt và báo host.
- Host luôn có nút **Đổi captain**.

---

## 14. Timer

### 14.1 Hiện trạng
`phaseDeadline` trong state; `useCountdown` tính từ `Date.now()` của từng máy (tick 250ms); Host Controller dispatch `TIME_EXPIRED` khi về 0.

### 14.2 Mục tiêu
- **Thời lượng `ANSWER`:** theo 7.3 (gốc 30/60/120s, chung kết 120s, giảm nửa tối thiểu 15s, host chỉnh tay đè lên). `CHOOSE_DIFFICULTY` 20s, `READ` 20s, `SELECT_TARGET` 15s (người dùng chốt 2026-12-06).
- **Bù lệch đồng hồ:** khi vào phòng, client gọi `server_now()` (đo round-trip, lấy giữa) → `serverOffset`. `useServerClock` cung cấp `now() = Date.now() + serverOffset`; host dùng cùng nguồn khi đặt `phaseDeadline`.
- **Ân hạn lệnh sát giờ:** lệnh có `commands.created_at ≤ phaseDeadline + 500ms` vẫn hợp lệ. Host chờ thêm 500ms sau deadline rồi mới dispatch `TIME_EXPIRED`.
- **Pause/resume:** lưu `pausedRemainingMs`, resume đặt lại `phaseDeadline`.
- **Mọi client** tự tính đếm ngược từ `phaseDeadline`; không client nào là "đồng hồ gốc".
- **Thiết bị host bị ngủ / tab chạy nền:** Controller bật Wake Lock; Display hiện "Đang chờ host" nếu đã quá deadline 3 giây mà phase chưa đổi.
- **Giới hạn giờ cả trận:** host dispatch `END_BY_TIME_LIMIT` khi `now ≥ gameStartedAt + timeLimitMin` (cộng thời gian pause).

---

## 15. Edge cases & xử lý lỗi

| Tình huống | Xử lý mục tiêu |
|---|---|
| Captain không chọn độ khó kịp | Hết 20s tự chọn Vừa |
| Captain không trả lời kịp | Hết giờ (+500ms) tính là sai |
| Lệnh tới sát giờ | Hợp lệ nếu `created_at ≤ deadline + 500ms` |
| Swap có nhiều ứng viên, captain không chọn | Hết 15s chọn ứng viên đầu theo `turnOrder` |
| Câu toàn phòng: đội không có captain online | Đội đó không tham gia; không chặn phase |
| Captain mất kết nối | Host đổi captain; role kế tiếp tự bỏ qua người offline |
| Đội chỉ có 1 người online | Kiêm Captain + Roller |
| Cả đội offline | Giữ lượt, báo host để bỏ qua |
| Phone refresh giữa ván | Rejoin đúng đội và role; bị kick thì về Join |
| Người vào muộn | Nếu phòng chưa khóa: chọn đội, làm Advisor, xoay vòng từ lượt sau |
| Host refresh / đóng tab | Mở lại `#host=CODE`, nạp snapshot, xử lý lệnh `pending` |
| Hai lệnh đến gần nhau | Hàng đợi tuần tự (AC-8) |
| Hai người cùng gửi đáp án | Chỉ captain; lệnh hợp lệ đầu tiên được tính |
| Lệnh đến sau khi phase đổi | Bỏ qua, đánh dấu `rejected` |
| Message đến lệch thứ tự | Client bỏ qua bản có `stateVersion` thấp hơn |
| Hai Host Controller cùng mở | Controller sau bị CAS từ chối, gợi ý mở Display |
| Host mất mạng | Phone/Display hiện "chờ host"; tiếp tục từ snapshot |
| Đội ở Cổng đích bị skip lượt | Mất lượt thi chung kết đó; lượt sau thi tiếp |
| Lượt thêm rơi vào thẻ lượt thêm | +1⭐ thay thế |
| Hết giờ cả trận khi đang lượt thêm | Lượt thêm vẫn chơi; kết thúc khi vòng hiện tại xong |
| Hết câu ở một nhóm độ khó | Xáo lại phần đã dùng của nhóm đó |
| Mã phòng trùng | Unique + thử lại |
| File câu hỏi lỗi | Báo lỗi theo vị trí lúc upload |
| Display không phát được tiếng | Nút "Bật âm thanh" một chạm |

---

## 16. Cấu hình, deploy, vòng đời dữ liệu

### 16.1 Cấu hình

| Biến | Mục đích |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Có → adapter Supabase; trống → adapter Local |
| `VITE_PUBLIC_URL` | Gốc URL cho QR; trống → `window.location.origin` |

### 16.2 Deploy (Vercel, ưu tiên)
- Kết nối repo với Vercel; build `npm run build`, output `dist`. Hash routing nên không cần cấu hình rewrite.
- Đặt 3 biến môi trường cho Production (và Preview nếu muốn test với Supabase).
- `npm test` chạy trong bước build hoặc CI trước deploy (DC-1).
- Supabase: chạy `supabase/schema.sql` (bản mục tiêu), bật Anonymous Sign-In, bật Realtime Authorization (21).
- Trước buổi chơi thật: mở thử trên điện thoại thật qua đúng URL production.

### 16.3 Chế độ Local
- Không cần cấu hình; host, display và player chạy như các tab **trong cùng một trình duyệt**.
- Dùng để demo, dev và test thủ công. Phone thật không vào được ở chế độ này.

### 16.4 Vòng đời dữ liệu
- `last_activity` cập nhật mỗi lần commit.
- `pg_cron` xóa phòng (cascade đội, người chơi, lệnh, câu trả lời, display) sau 24 giờ không hoạt động.
- Mã phòng: 5 ký tự, bỏ 0/O, 1/I/L, unique.

---

## 17. Chiến lược test

| Lớp | Cách làm | Khi nào |
|---|---|---|
| **Engine** | Test đơn vị từng luật 1.1: CHOOSE (chọn, hết giờ, forced, bỏ qua ở Cổng đích); thời gian (gốc, giảm nửa, tối thiểu 15s, chỉnh tay); thưởng ô; catch-up (2 đội và 6 đội, mốc 6); Cổng đích (trúng chính xác, vượt, đến bằng thẻ); swap (0/1/nhiều ứng viên, shield, timeout); shield; extraTurn mỗi vòng; vòng cuối; xếp hạng; câu toàn phòng; `correctAnswerIndex` null trước REVEAL; mọi chuyển phase hợp lệ và không hợp lệ | Mỗi lần sửa; xanh trước deploy |
| **Content** | Validator pack (gate/finish, giới hạn thưởng) và Question Bank | Khi nạp/upload; test với pack mặc định |
| **Transport** | Test thủ công trên adapter Local (nhiều tab); checklist Supabase | Sau mỗi thay đổi transport |
| **Bảo mật** | Phép thử A–E (12.4) | Sau Phase 2 và trước dùng thật |
| **Thiết bị thật** | Checklist bên dưới | Trước playtest lớn |
| **Playtest** | Một buổi 6–8 người trở lên | Trước khi dùng thật |

**Checklist thiết bị thật**
- [ ] Vào phòng bằng QR trên iPhone và Android (URL Vercel).
- [ ] Phone và Display nhận đổi phase ≤ 2 giây (kiểm R1).
- [ ] Wi-Fi yếu: ngắt/bật mạng, phone tự vào lại đúng đội.
- [ ] Refresh Host Controller giữa ván: tiếp tục đúng phase, không sót lệnh `pending`.
- [ ] 12+ điện thoại cùng phòng, không chậm rõ rệt, quota message hợp lý.
- [ ] Timer trên phone lệch Display không quá 1 giây.
- [ ] Chữ trên projector đọc được từ cuối phòng; âm thanh chạy sau 1 click; máy chiếu và Controller không tự tắt màn hình.
- [ ] Hai captain bấm cùng lúc; hai tab Host cùng mở: chỉ lệnh hợp lệ/CAS được áp dụng.

---

## 18. Ánh xạ luật chơi → hệ thống

| Luật GDD 1.1 | Hệ thống | Dữ liệu | Xử lý | State cập nhật |
|---|---|---|---|---|
| Chọn độ khó | turn, timing | `position`, `forcedDifficulty` | 9.2; timeout → Vừa | `turn.difficulty`, `phase` |
| Thời gian 30/60/120s, chung kết 120s | timing | rules, `question.timeLimitSec`, modifiers | 7.3 | `answerDurationSec`, `phaseDeadline` |
| ⭐ theo độ khó | scoring | `question.points` | Đúng → cộng | `stars`, `correctCount` |
| +0/+1/+2 ô theo độ khó | movement | `turn.difficulty` | Ghi ở REVEAL, cộng khi MOVE | `difficultyBonus` |
| Catch-up ≥ 6 ô → +1 | movement | vị trí các đội | Tính ở REVEAL | `catchUpBonus` |
| Cổng đích | movement, turn | `board.length` | Dẫn lối tới/vượt `N-2` → chung kết ngay | `position`, `isFinal` |
| Câu chung kết | questions, scoring | `usedFinalIds` | Đúng thắng; sai thi lại lượt sau | `winnerTeamId` |
| Ô điểm / nghỉ chân | tiles | `tile.value` | Cộng ⭐ | `stars` |
| Cơ hội: move/moveTo | effects | — | Giới hạn ±6, chặn `[0, N-2]`, không resolve | `position` |
| Cơ hội: swap | effects | vị trí, shield | 7.3 | 2 đội |
| Cơ hội: shield / skipTurn / timePenalty / forceDifficulty | effects | — | 7.3 | `shield`, `skipNext`, modifiers |
| Cơ hội: extraTurn | effects, turn | `extraTurnRound` | Tối đa 1/vòng | `isExtraTurn` |
| Cơ hội: câu thưởng | questions, movement | `bonusRewardSteps` | READ `isBonus`; đúng tiến (không resolve) | `position` |
| Thử thách | events | `challenge` | Host chấm; validator giới hạn +2 ô | `position`/`stars` |
| Sự kiện cả phòng | events | `roomEvent` | Coop: host xác nhận; quiz: mọi đội đúng +2⭐ | `stars` |
| Role xoay vòng | roles | presence | Người online kế tiếp | `captainId`, `rollerId` |
| Giới hạn giờ + vòng cuối | turn, scoring | `timeLimitMin`, `roundNumber` | 7.3 | `finalRound`, `phase` |
| Xếp hạng | scoring | — | vị trí → ⭐ → `correctCount` | derived |
| Host làm trọng tài, undo | referee | — | Action host; undo 3 bước | tùy action |
| Khóa phòng, kick | transport, referee | — | RPC + `TOGGLE_LOCK` | `isLocked`, players |
| Board gợi ý theo số đội | apps/host (Setup) | số đội | Gợi ý theo GDD 4.8; host đổi được | `settings.boardLength` |
| Steal | — | — | Bản mở rộng, chưa làm | — |

---

## 19. Gap analysis & lộ trình

### 19.1 Những điểm đã đạt
- Engine `reduce` thuần, có guard phase và test.
- Bảng `commands`, RPC `host_commit_state` với token + CAS, `pack_snapshot` tách riêng, Presence.
- Question Bank chỉ host nạp; `correctAnswerIndex` chỉ ghi ở REVEAL.
- Hash routing `#host` / `#display` / `#player`; Local adapter chạy không cần cấu hình.

### 19.2 Khoảng cách

| ID | Mức | Vấn đề | Hướng sửa | Ràng buộc |
|---|---|---|---|---|
| G1 | P0 | R1: phone/display không nhận state ở chế độ Supabase | Broadcast private từ RPC (11.3). **DB xong**, còn client | OC-1, SC-5 |
| G2 | P0 | R2: dispatch song song | Hàng đợi tuần tự | AC-8 |
| G3 | P0 | Liệt kê dữ liệu (view không RLS, select `true`) | Bỏ view, RLS theo thành viên, `host_auth_uid`. **Xong** (Phase 0) | SC-4 |
| G4 | P1 | Luật GDD 1.1 chưa có trong type/engine/pack | 7.3, 8.4 | — |
| G5 | P1 | `commands.kind` thiếu `choose_difficulty` | Migration. **Xong** | — |
| G6 | P1 | Component lớn, effect rải trong component | Cấu trúc 5.2, quy ước 5.3 | AC-5 |
| G7 | P1 | `api.ts` rẽ nhánh trong mọi hàm | `RoomTransport` + 2 adapter | — |
| G8 | P1 | Lệch đồng hồ, lệnh sát giờ, Controller bị ngủ | 14.2 | AC-7 |
| G9 | P2 | Mọi phone query `players` | Players lấy từ GameState | OC-2 |
| G10 | P2 | `stateVersion` có hai bộ đếm | Chỉ server tăng | AC-2 |
| G11 | P2 | Pack dựng bằng code | Pack dạng dữ liệu (8.4) | — |
| G12 | P2 | Display chưa có xác thực riêng | `display_key` (13.3). **DB xong**, còn client | SC-5 |

### 19.3 Lộ trình

| Phase | Việc | Phụ thuộc | Ước tính |
|---|---|---|---|
| **0. Kiểm chứng** ✅ | Chạy Supabase thật: xác nhận R1, phép thử E. Đã làm luôn phần DB của Phase 2 và kiểm B, D, E (12.4) | — | Xong 2026-12-04 |
| **1. Nền móng** (không đổi hành vi) | Thứ tự: `transport/` + 2 adapter; `stateVersion` chỉ server tăng; hàng đợi dispatch; `apps/{host,player,display}` + Context + hook; `rules.ts` (chỉ hằng số, giữ `engine.ts`) (G2, G6, G7, G10). Mỗi bước một commit, chạy test + chơi thử Local | 0 | 1 ngày |
| **2. Đồng bộ & bảo mật** | ~~Phần DB: Broadcast private, RLS `realtime.messages`, siết RLS bảng, bỏ view, `host_auth_uid`, `display_key`, `server_now`~~ (xong ở Phase 0). Còn phía client: adapter `supabase` nghe kênh private + subscribe lại, `join_as_display` + link Display, `claim_host`, `useServerClock`, ân hạn 500ms, Wake Lock Controller, players từ GameState (G1, G8, G9, G12) | 1 | 0.5–1 ngày |
| **3. Luật 1.1** | Tách `engine.ts` thành `engine/*` (7.3) cùng lúc viết luật mới (dời từ Phase 1 để không sửa luật 1.0 hai lần); type + engine + test từng luật; pack dạng dữ liệu (ô gate, 14 thẻ, thử thách ≤ +2 ô, board 36/48/60); validator; migration `choose_difficulty` (G4, G5, G11) | 1 (song song với 2 được) | 1.5 ngày |
| **4. UI** | Section CHOOSE (host/phone/display), hiển thị thưởng và catch-up, vòng cuối, gợi ý board theo số đội | 3 | 1 ngày |
| **5. Kiểm thử & deploy** | Phép thử A–E, checklist thiết bị, playtest; deploy Vercel production | 2, 4 | 0.5 ngày + buổi chơi |

Nếu cần chơi thật trên Supabase sớm: làm Phase 2 trước Phase 3.

### 19.4 Tiêu chí hoàn thành
- Phép thử A–E đều đạt.
- Toàn bộ luật GDD 1.1 có test đơn vị, gồm trường hợp không hợp lệ.
- Một ván 60–90 phút với 4 đội, 12+ phone trên Vercel + Supabase, không phải khởi động lại; host refresh và phone mất mạng không làm hỏng ván.
- Đổi pack hoặc Question Bank không cần sửa engine.

---

## 20. Rủi ro

| Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu |
|---|---|---|---|
| Cấu hình RLS/Realtime Authorization sai (quên bật private channel, policy `realtime.messages` sai) | Trung bình | Cao | Checklist 21; phép thử D/E trước mỗi buổi dùng thật |
| Realtime chập chờn khi Wi-Fi yếu | Cao | Cao | Chỉ báo kết nối, rejoin tự động, snapshot, `client_request_id` |
| Refactor Phase 1 làm hỏng luồng chơi | Trung bình | Trung bình | Không đổi hành vi; chạy test engine + checklist Local trước khi sang Phase 2 |
| Lộ đáp án do mở route host | Thấp | Trung bình | Upload JSON cho nội dung quan trọng |
| Thiết bị Controller ngủ giữa ván | Trung bình | Trung bình | Wake Lock, cảnh báo trên Display |
| Vượt quota gói miễn phí | Thấp | Trung bình | 1 message/commit, không gửi pack, Presence thay heartbeat |
| Code do AI sinh có lỗi ngầm | Trung bình | Trung bình | Test engine, review, test thiết bị thật |
| Phạm vi phình to | Cao | Cao | DC-2 |
| Nội dung câu hỏi sai | Trung bình | Cao | DC-3 |

---

## 21. Checklist Supabase

| # | Mục | Mục đích |
|---|---|---|
| 1 | Bật **Anonymous Sign-Ins** | `auth.uid()` cho host, display, player |
| 2 | Bật **Realtime Authorization** (private channels); tắt "Allow public access" cho kênh | Chỉ thành viên nhận state (SC-5) |
| 3 | Policy trên `realtime.messages`: select theo `is_room_member`; insert chỉ `presence` | Không ai giả mạo event `state` |
| 4 | RPC `host_commit_state` gọi `realtime.send(..., private => true)` | Phát state từ server (11.3) |
| 5 | RPC `server_now`, `join_as_display`, `claim_host`; cột `host_auth_uid`, `display_key_hash`; bảng `room_displays` | 10.2, 13 |
| 6 | Bỏ view `rooms_public`; siết select `players`, `commands`, `answers` | SC-4 |
| 7 | CHECK `commands.kind` có `choose_difficulty` | Luật 1.1 |
| 8 | Realtime publication chỉ còn `commands`, `players` (cho host) | Bỏ `postgres_changes` trên `rooms` |
| 9 | `pg_cron` dọn phòng 24 giờ | OC-3 |
| 10 | Kiểm quota (Free: 200 connections, 2M messages/tháng) | ~32 connections/phòng |
| 11 | Migration chạy lại được (`drop policy if exists`, kiểm publication) | Sửa schema nhiều lần không lỗi |
| 12 | Client subscribe lại khi `CHANNEL_ERROR` | Lỗi tạm thời như `MissingPartition` |

Trạng thái 2026-12-04: mục 1–8 và 11 đã làm; 9 (pg_cron) chưa bật; 12 thuộc Phase 2.
