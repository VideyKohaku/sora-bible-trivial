# Đề xuất: bảng ô board 36 và 60 (kèm 48 để đối chiếu)

> Trạng thái: **đề xuất, đã áp vào `game/content/packs/christmas.ts` theo yêu cầu "làm tiếp" của người dùng (2026-12-07)**. Đổi ý thì chỉ sửa dữ liệu pack, engine không đổi.
> Nguồn: GDD 4.8 (nhịp độ), 5.1 (loại ô), 5.2 (phân bố 48 ô), 8.4 (4 vùng). Vị trí trong code đếm từ 0: ô 0 = Xuất phát, ô N−2 = Cổng đích, ô N−1 = Đích.

## 1. Vấn đề
GDD 5.2 chỉ có phân bố cho 48 ô và ghi "với 36 hoặc 60 ô: co giãn số ô điểm, Cơ hội và Thử thách". Câu đó chưa nói ô Cả phòng và Nghỉ chân xử lý thế nào, cũng chưa có thứ tự ô.

## 2. Phân bố đề xuất

| Loại | 36 ô | 48 ô (GDD 5.2) | 60 ô |
|---|---|---|---|
| Xuất phát | 1 | 1 | 1 |
| Ô điểm | 11 | 16 | 21 |
| Cơ hội | 8 | 11 | 14 |
| Thử thách | 6 | 8 | 10 |
| Cả phòng | 4 | 4 | 4 |
| Nghỉ chân | 4 | 6 | 8 |
| Cổng đích | 1 | 1 | 1 |
| Đích | 1 | 1 | 1 |
| **Tổng** | **36** | **48** | **60** |

Cách tính:
- Giữ cố định Xuất phát, Cổng đích, Đích (GDD) và **Cả phòng = 4, mỗi vùng 1 ô**.
- Các ô còn lại (36 ô: 29; 60 ô: 53) chia theo tỉ lệ của 48 ô, tức điểm : Cơ hội : Thử thách : Nghỉ chân = 16 : 11 : 8 : 6, rồi làm tròn.
- Nghỉ chân cũng co giãn theo (GDD chỉ nhắc điểm, Cơ hội, Thử thách). Giữ 6 ô nghỉ trên board 36 thì gần 1/5 số ô không có gì xảy ra.

## 3. Vùng
4 vùng bằng nhau: **9 ô** (36), **12 ô** (48), **15 ô** (60). Tên vùng theo GDD 8.4: Na-xa-rét & Ga-li-lê, Đường sa mạc, Giê-ru-sa-lem & Giu-đê, Bết-lê-hem. Ô điểm tăng giá trị theo vùng: vùng 1 chủ yếu +1 ⭐, vùng 4 có +3 ⭐.

## 4. Thứ tự ô
Ký hiệu: `S` Xuất phát, `1/2/3` ô điểm (+⭐), `C` Cơ hội, `X` Thử thách, `R` Cả phòng, `N` Nghỉ chân (+1 ⭐), `G` Cổng đích, `F` Đích.

| Board | Vùng 1 | Vùng 2 | Vùng 3 | Vùng 4 |
|---|---|---|---|---|
| 36 | `S 1 C X 1 N R C 2` | `1 C X 2 N R C 2 X` | `2 C X 2 R N C 3 X` | `2 C N R X C 3 G F` |
| 48 | `S 1 C 1 X N 2 C R 1 X C` | `1 C 2 N X 2 C R 1 N X C` | `2 C N X 2 R C 3 N X 2 C` | `2 C X 3 N R 2 C X 3 G F` |
| 60 | `S 1 C 1 X N 1 C R 2 C X 1 N C` | `1 C 2 X N 1 C R 2 X 2 N C X 2` | `C 2 N X 2 C R 3 C X 2 N C X 2` | `2 C X 3 N R 2 C 3 N X C 3 G F` |

Quy tắc khi xếp:
- Không có hai ô Thử thách hay hai ô Cả phòng liền nhau, kể cả chỗ nối hai vùng.
- Ô Cơ hội rải đều, mỗi đoạn 3–4 ô có ít nhất một ô.
- Tên ô lấy từ danh sách tên theo vùng của pack (tên ở sơ đồ 24 ô GDD 8.4 cùng vài tên thêm), dùng xoay vòng nên board 60 có tên lặp lại.

## 5. Đánh giá

**Product Owner**
- Board 36 dành cho 4–6 đội (GDD 4.8). Giữ đủ 4 ô Cả phòng thì đội chờ lượt có việc thường hơn (GDD 9.1, "thời gian chết").
- Board 60 dành cho 2 đội. Có 10 ô Thử thách (mỗi lần 20–60s) nên ván dài thêm một ít, vẫn nằm trong ước lượng ≈ 70 phút.
- Tỉ lệ Cơ hội ≈ 23–24% ở cả ba board, nên may rủi từ thẻ giống nhau dù chọn độ dài nào.

**Engineer**
- Dữ liệu viết thành chuỗi ký hiệu theo vùng: dễ soát bằng mắt, và `buildBoard` chỉ đọc dữ liệu, không sinh ô bằng thuật toán (system design 8.4).
- Validator kiểm tra: ô 0 là `start`, ô N−2 là `gate`, ô N−1 là `finish`, không có `gate`/`finish` ở chỗ khác, độ dài khớp khóa board. Test kiểm thêm số lượng từng loại ô theo bảng trên.

## 6. Cần chốt
1. Nghỉ chân co giãn (4 / 6 / 8 ô) hay giữ 6 ở mọi board?
2. Ô Cả phòng chọn sự kiện **ngẫu nhiên** trong 3 sự kiện của pack (cách đang làm) hay gắn sẵn từng sự kiện vào từng ô?
3. Ô Nghỉ chân cho +1 ⭐ (system design 18) hay chỉ hiện lời chúc?
