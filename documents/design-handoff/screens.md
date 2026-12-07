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

## Spacing spec: Controller Lobby (HostLobby, bản 2026-12-08)

Lưới 4px. Hai cột: trái `flex: 2 1 560px` (Các đoàn), phải `flex: 1 1 340px`; khoảng cách cột 24px; trang `max-width: 1240px`, padding 32/24/48.

| Chỗ | Giá trị |
|---|---|
| Header → nội dung | 24px |
| Panel: padding thân | 16px |
| Mỗi đoàn | padding 16px trên/dưới, ngăn bằng 1 đường 2px (`--line`); đoàn cuối không có đường |
| Dòng đoàn | avatar 40px, gap 16px, tên 18/24 đậm + "N người" 14/20; nút **Sửa** căn giữa theo chiều dọc ở cuối dòng |
| Danh sách thành viên | thụt trái 56px (= avatar 40 + gap 16) để thẳng hàng với tên đoàn; mỗi dòng cao tối thiểu 44px, ngăn bằng đường 2px `--paper-050`; nút **Mời ra** nằm cùng dòng, bên phải, nhỏ (cao 32px, chữ đỏ `--berry-ink`, viền 2px), không phải nút đỏ đặc |
| Đoàn chưa có ai | dòng chữ mờ "Chưa có ai. Người chơi chọn đoàn trên điện thoại.", cùng thụt 56px |
| Cuối panel Các đoàn | đường 2px rồi hàng nút Thêm đoàn / Chia lại ngẫu nhiên, gap 12px |
| Cột phải | các khối cách nhau 16px: Mã phòng (rộng hết cột) → Liên kết → nhóm nút |
| Liên kết | label → ô link 8px; ô link + nút Chép cùng hàng, gap 8px; hai link cách nhau 16px; checkbox "Một màn hình" ở cuối |
| Nhóm nút | cách khối trên thêm 8px; Khóa phòng (secondary, icon cảnh báo) và Bắt đầu (primary, lg) đều rộng hết cột, cách nhau 12px |
