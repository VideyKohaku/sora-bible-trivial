# Danh sách màn hình (Design canvas)

Canvas: https://claude.ai/artifact/AF6rF3aGLERgS2ZFfFMZ6B — mở từng màn bằng `#artboard-<tên>` (vd. `#artboard-DisplayLobby`). Dữ liệu trên màn là ví dụ của một lượt: Đoàn Chăn Chiên, captain Minh Thư, người dẫn lối Bảo, câu "Các thầy bác sĩ ở đông phương dâng cho Con Trẻ những lễ vật nào?", đáp án A.

## Display: máy chiếu, chỉ đọc (1920×1080, logic 1280×720, theme christmas)

| Artboard | Phase / thời điểm | Component chính |
|---|---|---|
| DisplayLobby | `LOBBY` | hero-dark.png, RoomCode, QR (placeholder), TeamChip × 4 |
| Main (Board 36 ô) | Giữa các bước, `TURN_START`, `MOVE` | BoardTile × 36 trên background.png phủ tối, TeamChip (bảng điểm), TileLegend compact (mở), banner lượt |
| Board48, Board60 | Như trên với board 48/60 ô | BoardTile `pawns="inside"`, TileLegend (thu gọn) |
| DisplayChoose | `CHOOSE_DIFFICULTY` | 3 thẻ Dễ/Vừa/Khó, Timer 20s, dòng catch-up |
| DisplayQuestion | `READ` / `ANSWER` | Câu hỏi (style `question`), 4 đáp án, Timer theo độ khó |
| DisplayReveal | `REVEAL` | Đáp án đúng, nguồn + trích bản 1925 |
| DisplayLead | `ROLL` → `MOVE` | StarPath (6 sao), phép cộng: số sao + thưởng độ khó + catch-up |
| DisplayChance | `CHANCE_CARD` | BoardTile chance, Panel tone sun (thẻ "Kẻ chăn chiên vội vàng") |
| DisplayChallenge | `CHALLENGE` | Panel tone berry, gợi ý mở dần, Timer |
| DisplayFinal | `READ`/`ANSWER` với `isFinal` (Cổng đích ô N−1) | BoardTile gate, Timer 120s |
| DisplayResults | `GAME_OVER` | Bảng xếp hạng: vị trí → ngôi sao → câu đúng; danh hiệu Đoàn Ngôi Sao |

## Host Controller: laptop (trang co giãn, theme light)

| Artboard | Route | Nội dung |
|---|---|---|
| HostCreate | `/` | Tên buổi, bộ câu hỏi (mặc định / upload JSON-CSV + file mẫu), pack, board 36/48/60, 6/4 sao, thời gian theo độ khó, giới hạn trận, chia đoàn |
| HostLobby | `#host=CODE` khi `LOBBY` | Link Display (`#display=CODE&k=KEY`), chế độ một màn hình, link người chơi, danh sách đoàn + mời ra, Khóa phòng, Bắt đầu |
| HostControl | `#host=CODE` khi đang chơi | Thanh 7 bước của lượt, câu hỏi + đáp án đúng, Công bố / Thêm 30 giây / Bỏ qua, chỉnh ô và ngôi sao, gắn hiệu ứng lượt sau, đổi captain, hiện/ẩn chú thích ô trên màn chiếu, Hoàn tác |

## Player: điện thoại (390×844, theme christmas)

| Artboard | Phase | Ai thấy |
|---|---|---|
| PhoneJoin | Vào phòng | Mọi người |
| PhoneLobby | `LOBBY` (TileLegend thu gọn) | Mọi người |
| PhoneChoose | `CHOOSE_DIFFICULTY` | Captain đội đang chơi |
| PhoneRead | `READ` (TileLegend thu gọn) | Mọi người |
| PhoneAnswer | `ANSWER` | Captain (chỉ A/B/C/D) |
| PhoneAdvisor | `ANSWER` | Thành viên khác của đội đang chơi (TileLegend mở) |
| PhoneLocked | Sau khi captain chốt | Captain |
| PhoneReveal | `REVEAL` | Mọi người |
| PhoneLead | `ROLL` | Người dẫn lối |
| PhoneSwap | `CHANCE_CARD` + `awaitingSwapTarget` | Captain |
| PhoneResults | `GAME_OVER` | Mọi người |

Chưa có thiết kế: màn mất kết nối trên phone, sự kiện cả phòng (`ROOM_EVENT`), "Vòng cuối!", biến thể phone hiện chữ đáp án.
