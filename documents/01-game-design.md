# Team Quiz Board Race: Game Design

> Game thi đố theo đội, đua đến đích trên board. Host chiếu board trên laptop/projector, người chơi dùng điện thoại làm remote.
> Game được thiết kế **tổng quát**: luật chơi cố định, nội dung (câu hỏi, thẻ, thử thách, theme) thay được theo từng dịp.
> Phần 8 là ví dụ cụ thể: **pack Giáng Sinh "Đường Đến Bết-lê-hem"** với bộ câu hỏi Kinh Thánh.
>
> **Phiên bản:** 1.2 | **Tài liệu liên quan:** `02-system-design.md`
>
> **Thay đổi 1.2:** thay **xúc xắc** bằng **Ngôi sao dẫn lối** (hàng sao sáng dần rồi dừng ở một sao) để hợp không khí thánh thiện, tránh cảm giác cờ bạc. Role `Roller` hiển thị là **Người dẫn lối**. Xác suất giữ nguyên (đều 1–6 hoặc 1–4), không đổi cân bằng.
>
> **Thay đổi 1.1:** thêm bước chọn độ khó (CHOOSE), thưởng ô theo độ khó, catch-up theo khoảng cách, "Cổng đích" ở ô N−1, giới hạn đổi chỗ, chơi nốt vòng khi hết giờ, chỉnh thời gian theo độ khó (30s / 60s / 120s), bỏ `extraRoll`.

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Design pillars](#2-design-pillars)
3. [Vai trò & thiết bị](#3-vai-trò--thiết-bị)
4. [Cách chơi](#4-cách-chơi)
5. [Board & các loại ô](#5-board--các-loại-ô)
6. [Hệ thống nội dung](#6-hệ-thống-nội-dung)
7. [Trải nghiệm màn hình](#7-trải-nghiệm-màn-hình)
8. [Ví dụ pack: Giáng Sinh](#8-ví-dụ-pack-giáng-sinh)
9. [Cân bằng & biến thể](#9-cân-bằng--biến-thể)
10. [Quyết định còn mở](#10-quyết-định-còn-mở)

---

## 1. Tổng quan

### 1.1 Mô tả
Nhiều đội (tối thiểu 2) cùng đua đến đích trên một bàn đua. Mỗi đội lần lượt trả lời **một câu hỏi**. Trả lời đúng thì **Ngôi sao dẫn lối** cho biết đội được tiến bao nhiêu ô. Mỗi ô trên board có điểm hoặc event (Cơ hội, Thử thách, sự kiện cả phòng).

Giống Monopoly ở chỗ có board, bước đi ngẫu nhiên, thẻ cơ hội. Khác ở chỗ **không mua bán, không xây nhà**: tiến độ phụ thuộc vào kiến thức và sự phối hợp của đội.

### 1.2 Thông số

| Mục | Giá trị |
|---|---|
| Số đội | 2–6 |
| Số người mỗi đội | 3–8 (khuyến nghị 4–6) |
| Tổng người chơi | 6–30 |
| Thời lượng | 60–90 phút (chỉnh qua độ dài board, xem 4.8) |
| Nền tảng | Web app (không làm mobile app) |
| Thiết bị | Host: laptop + projector/TV. Player: điện thoại |

### 1.3 Tình huống sử dụng
Mọi người **ngồi chung một phòng**, nhìn chung một màn hình lớn: sinh hoạt nhóm, chương trình lễ, retreat, team building, lớp học, họp mặt gia đình.

### 1.4 Mục tiêu và không phải mục tiêu

**Mục tiêu**
- Vui, cạnh tranh nhẹ nhàng, **kết nối mọi người trong phòng**.
- Host dễ tạo và điều khiển, không cần kỹ năng kỹ thuật.
- Dùng lại cho dịp khác bằng cách thay nội dung, không sửa luật.

**Không phải mục tiêu**
- Chơi từ xa (mỗi người một nơi).
- Tài khoản, lịch sử dài hạn, xếp hạng toàn cầu.
- Ứng dụng native.

---

## 2. Design pillars

1. **Phone là remote, không phải màn hình.** Câu hỏi và board chỉ hiện trên màn hình lớn. Phone chỉ có nút bấm, timer, thông báo ngắn.
2. **Đội là đơn vị chơi.** Quyết định quan trọng cần cả đội bàn bạc. Role xoay vòng để ai cũng có việc.
3. **Có những khoảnh khắc không cần phone.** Diễn, vẽ, tạo dáng, hát, hô khẩu hiệu. Host làm MC, tạo không khí chung.
4. **Dễ chơi, khó bỏ cuộc.** Luật học trong 2 phút. Không loại đội nào. Có cơ chế giúp đội đứng cuối bắt kịp.

---

## 3. Vai trò & thiết bị

### 3.1 Host (laptop / máy tính bảng)
- **Display view:** toàn màn hình cho projector/TV. Hiện board, câu hỏi, timer, bảng điểm, mã phòng/QR. Không có nút điều khiển. Lần đầu mở cần 1 cú click để trình duyệt cho phép phát âm thanh; giữ màn hình luôn sáng (Wake Lock).
- **Control panel:** start, pause/resume, skip câu, chỉnh điểm/vị trí, chấm thử thách, kick người chơi, khóa phòng, đổi captain, hoàn tác.
- **Hai cách bố trí thực tế:**
  - *Hai màn hình / hai thiết bị (khuyến nghị):* mở Display trên projector (link `#display=CODE&k=KEY` lấy từ Control panel) và mở Control panel trên màn hình laptop mở rộng hoặc điện thoại/tablet riêng của Host (`#host=CODE`).
  - *Một màn hình (nhân bản / mirror):* dùng chế độ điều khiển gọn ngay trên màn hình chính; đáp án đúng **không hiển thị** trên giao diện điều khiển trước bước `REVEAL` để tránh lộ lên projector.
- Host đồng thời là **MC**: đọc câu hỏi, dẫn thử thách, khuấy động không khí.

### 3.2 Player (điện thoại)
Vào phòng bằng QR hoặc mã phòng, nhập tên, chọn đội. Ở mỗi thời điểm chỉ thấy thứ liên quan đến mình (xem mục 7.2).

### 3.3 Role trong đội (xoay vòng mỗi lượt)

| Role | Việc | Dùng phone? |
|---|---|---|
| **Captain** | Chọn độ khó, chọn đáp án cuối cùng (và chọn mục tiêu khi thẻ yêu cầu) | Có (Dễ/Vừa/Khó, A/B/C/D) |
| **Người dẫn lối** (`roller`) | Bấm "Dẫn lối" để Ngôi sao dẫn lối chọn số bước | Có (1 nút) |
| **Advisor** | Bàn bạc, thuyết phục captain | Không cần |

Role xoay tự động sang người kế tiếp đang online trong đội mỗi lượt, bỏ qua người offline. Nếu đội chỉ có 1 người online, người đó kiêm cả Captain và Người dẫn lối. Nếu cả đội offline, host có thể chuyển lượt hoặc nhập thay. Host có thể đổi captain thủ công bất kỳ lúc nào.

---

## 4. Cách chơi

### 4.1 Chuẩn bị
1. Host tạo phòng, chọn bộ câu hỏi (dùng bộ mặc định hoặc upload file JSON/CSV theo mẫu tải sẵn) và pack (mặc định hoặc pack khác).
2. Host chọn cài đặt: độ dài board (**36 / 48 / 60 ô**; mặc định gợi ý theo số đội, xem 4.8), số sao dẫn lối (**6 sao** mặc định hoặc **4 sao** để giảm may rủi, ván sẽ dài hơn), thời gian mặc định theo độ khó (có sẵn mặc định của hệ thống, host có thể chỉnh lại), giới hạn thời gian cả trận (tùy chọn), cách chia đội (tự chọn hoặc ngẫu nhiên).
3. Người chơi vào phòng, chọn đội. Mỗi đội có tên, màu, token, khẩu hiệu.
4. Host bấm **Bắt đầu**. Thứ tự đội bốc ngẫu nhiên. Host có thể bật **Khóa phòng** nếu không muốn người ngoài vào thêm.

### 4.2 Vòng một lượt

| Bước | Phase | Mô tả | Thời gian mặc định |
|---|---|---|---|
| 1 | **CHOOSE** | Captain chọn độ khó **Dễ / Vừa / Khó** (xem 4.3). Màn hình lớn hiện 3 lựa chọn kèm phần thưởng. Hết giờ thì tự chọn **Vừa**; nếu đội dính `forceDifficulty` thì bỏ qua bước này | 20s |
| 2 | **READ** | Host/MC đọc câu hỏi trên màn hình lớn. Phone khóa nút và hiện "Nhìn lên màn hình" để cả đội cùng nghe hết câu | 20s (hoặc host mở ngay) |
| 3 | **ANSWER** *(Thảo luận & Trả lời)* | Đội bàn bạc và Captain bấm A/B/C/D trên phone; chọn xong là khóa ngay | Theo độ khó (`easy`: 30s, `medium`: 60s, `hard`: 120s, `final`: 120s), hoặc theo event phạt/thưởng |
| 4 | **REVEAL** | Công bố đáp án đúng, nguồn tham chiếu, giải thích ngắn | ~6s |
| 5 | **ROLL** *(Dẫn lối)* | Nếu đúng: Người dẫn lối bấm "Dẫn lối", Ngôi sao dẫn lối chọn số bước (xem 4.3). Cả đội đếm to | ~5s |
| 6 | **MOVE** | Token di chuyển: số bước dẫn lối + thưởng độ khó + catch-up (nếu có) | ~3s |
| 7 | **RESOLVE** | Xử lý ô đáp xuống (điểm / Cơ hội / Thử thách / sự kiện cả phòng) | 10–60s |
| 8 | **END TURN** | Chuyển lượt, role xoay | tức thì |

**Trả lời sai hoặc hết giờ:** không dẫn lối, kết thúc lượt.

**Đội đang đứng ở Cổng đích (ô N−1):** bỏ qua CHOOSE, vào thẳng READ → ANSWER → REVEAL với **Câu chung kết** (xem 4.4).

### 4.3 Điểm, tiến độ và luật di chuyển
- **Vị trí trên board** là tiêu chí thắng chính.
- **Sao ⭐ (điểm)** kiếm từ trả lời đúng câu hỏi (theo mức điểm của câu), ô điểm, thẻ Cơ hội, thử thách, sự kiện cả phòng. Dùng để **phá hòa**, xếp hạng khi hết giờ, và trao **danh hiệu phụ** cuối trận (vd: "Đoàn Ngôi Sao").
- **Chọn độ khó (bước CHOOSE):** mỗi lượt Captain chọn mức câu hỏi; đây là quyết định chiến thuật chính của đội (liều để tiến nhanh hay chắc ăn).

  | Mức | Thời gian trả lời | Đúng thì |
  |---|---|---|
  | **Dễ** (`easy`) | 30s | Dẫn lối, **+1 ⭐** |
  | **Vừa** (`medium`) | 60s | Dẫn lối **+1 ô**, **+2 ⭐** |
  | **Khó** (`hard`) | 120s | Dẫn lối **+2 ô**, **+3 ⭐** |

  - Câu hỏi có thể khai báo riêng `points` và `timeLimitSec` trong Question Bank; nếu đang dính **event phạt/thưởng** hoặc được **host chỉnh tay**, thời gian lượt đó sẽ áp dụng theo mức phạt/chỉnh. Thưởng ô theo độ khó **không** override được theo từng câu.
  - Thời gian là **tối đa**: Captain khóa đáp án sớm thì lượt đi tiếp ngay.
- **Catch-up:** đội trả lời đúng mà đang **kém đội dẫn đầu từ 6 ô trở lên** (tính lúc vừa trả lời xong, trước khi dẫn lối) được **+1 ô**. Đội đứng ở Cổng đích vẫn được tính là đội dẫn đầu. Áp dụng với mọi số đội; nhiều đội có thể cùng được hưởng.
- **Số ô tiến khi đúng** = số bước dẫn lối + thưởng độ khó (0 / 1 / 2) + catch-up (0 / 1).
- **Ngôi sao dẫn lối** (thay cho xúc xắc, giữ không khí thánh thiện, không gợi cờ bạc):
  - Màn hình lớn hiện một hàng **6 ngôi sao** đánh số 1–6 (hoặc **4 sao** nếu host chọn), gợi hình ngôi sao dẫn đường các thầy bác sĩ ở đông phương đến Bết-lê-hem.
  - Một vệt sáng chạy qua các sao, chậm dần rồi dừng ở một sao (~2.5s). Sao đó bừng sáng; con số trên sao là **số bước dẫn lối**.
  - Xác suất **đều** như xúc xắc (mặc định 6 sao: 1–6, trung bình 3.5), nên cân bằng và nhịp độ không đổi.
  - Không dùng vòng quay, cuộn kiểu máy đánh bạc, hay lời dẫn kiểu "Chúa chọn / bốc thăm" để tránh liên tưởng cờ bạc hoặc bói toán.
- **Quy tắc di chuyển phụ (event):** mọi dịch chuyển tiến/lùi do **thẻ Cơ hội**, **event phạt/thưởng** (lùi tối đa 6 ô, không thấp hơn ô xuất phát), **hoán đổi vị trí**, hoặc **thưởng Thử thách** chỉ di chuyển token đến ô mới và **không kích hoạt lại** hiệu ứng của ô đáp xuống (tránh vòng lặp hoặc kéo dài lượt).

### 4.4 Điều kiện thắng
Ô liền trước đích (ô N−1) là **Cổng đích**: không có hiệu ứng riêng, token không bao giờ vượt qua ô này trừ khi thắng.

1. Khi lượt di chuyển bằng **dẫn lối** đưa token **đến hoặc vượt** Cổng đích (trúng chính xác hay vượt đều như nhau), token dừng ở Cổng đích và đội bước ngay vào **Câu chung kết** (bộ câu khó riêng, 120s) trong cùng lượt.
2. Đúng: **thắng ngay**.
3. Sai: ở lại Cổng đích, kết thúc lượt. Ở các lượt kế tiếp khi đang đứng sẵn tại Cổng đích, đội **bỏ qua CHOOSE, câu thường và không dẫn lối**, vào thẳng một **Câu chung kết** mới.
4. Nếu đến Cổng đích nhờ **thẻ Cơ hội / Thử thách / câu thưởng** (không phải dẫn lối), token dừng ở Cổng đích và chờ **lượt kế tiếp** để thi Câu chung kết.
5. Nếu host đặt **giới hạn thời gian** và hết giờ chưa ai thắng: màn hình báo **"Vòng cuối!"**, chơi nốt đến hết lượt của đội cuối cùng trong thứ tự lượt (để mọi đội có số lượt bằng nhau; ai trả lời đúng chung kết trong vòng này vẫn thắng). Sau đó xếp hạng theo **vị trí**, rồi **số ⭐**, rồi **số câu trả lời đúng**; vẫn hòa thì đồng hạng.

### 4.5 Steal (cơ chế giữ cả phòng chú ý, bản mở rộng)
Khi đội đang chơi trả lời sai, đội kế tiếp có **10 giây** để cướp câu (captain bấm đáp án). Đúng thì được dẫn lối nhưng chỉ tiến **một nửa số ô** (làm tròn xuống, tối thiểu 1), **không** kích hoạt ô đáp xuống. Sai thì không mất gì.

### 4.6 Catch-up (bản đầu)
Luật catch-up nằm ở 4.3: đội kém đội dẫn đầu **≥ 6 ô** trả lời đúng được **+1 ô**. Không cần token hay nút bấm thêm. Không có loại đội, ai cũng chơi đến hết.

### 4.7 Quy tắc phụ
- **Câu hỏi không lặp** trong một ván (tính riêng cho câu thường và câu chung kết). Hết câu thì xáo lại phần đã dùng.
- **Host là trọng tài:** chỉnh điểm, di chuyển token, gắn/sửa hiệu ứng phạt hoặc thưởng (thời gian trả lời, ép câu hỏi khó) cho lượt kế tiếp, bỏ qua câu, chấp nhận đáp án khác, hoàn tác 1 bước.
- **Mất kết nối / vào muộn:** host đổi captain tạm thời; người chơi đến muộn (nếu phòng chưa khóa) có thể quét QR chọn đội làm `Advisor` và tham gia xoay vòng từ lượt sau.
- **Hai người cùng đòi trả lời:** chỉ captain được tính.
- **Kick người chơi:** host có thể xóa người chơi quấy rối khỏi phòng; thiết bị bị kick quay về màn hình tham gia và không tự rejoin lại đội cũ.

### 4.8 Nhịp độ (ước lượng)
Giả định dẫn lối 6 sao (trung bình 3.5), thưởng độ khó trung bình ≈ +1 ô, tỉ lệ đúng khoảng 70%, có xen kẽ thẻ lùi/mất lượt: trung bình tiến ≈ **3 ô/lượt**. Thời gian trả lời là tối đa, đội thường khóa sớm hơn: mỗi lượt ≈ **1.5–1.7 phút** (chọn độ khó và đọc câu mỗi bước tối đa 20s; nếu đội thường dùng hết thì cộng thêm tới ~20s/lượt, bảng dưới chưa tính phần này). Mỗi đội cần thêm ~1–2 lượt ở Cổng đích để trả lời đúng Câu chung kết.

| Độ dài board | Số vòng (6 sao) | 2 đội | 3 đội | 4 đội | 5–6 đội |
|---|---|---|---|---|---|
| 36 ô *(ngắn)* | ≈ 12–14 | ≈ 40p | ≈ 60p | ≈ 80p | ≈ 100–130p |
| 48 ô *(chuẩn)* | ≈ 16–18 | ≈ 55p | ≈ 80p | ≈ 105p | — |
| 60 ô *(dài)* | ≈ 20–22 | ≈ 70p | ≈ 100p | — | — |

**Board mặc định gợi ý theo số đội** (để nằm trong 60–90 phút):

| Số đội | Board gợi ý |
|---|---|
| 2 | 60 ô (hoặc 48 ô cho ván ngắn) |
| 3 | 48 ô |
| 4 | 36 ô |
| 5–6 | 36 ô **và** bật giới hạn thời gian 90 phút (kết thúc bằng xếp hạng nếu chưa ai thắng) |

*(Lưu ý cân bằng: với 6 sao + thưởng Khó + catch-up, một lượt tiến tối đa 9 ô, tức ~25% board 36 ô; chấp nhận được vì chỉ đạt được khi chọn Khó và trả lời đúng. 4 sao làm ván **dài hơn**, chỉ dùng khi muốn giảm độ may rủi, không dùng để rút ngắn thời gian.)*

---

## 5. Board & các loại ô

### 5.1 Các loại ô

| Loại | Hiệu ứng | Dùng phone? |
|---|---|---|
| **Xuất phát** | Điểm bắt đầu | Không |
| **Ô điểm** | +1, +2 hoặc +3 ⭐ | Không |
| **Cơ hội (Chance)** | Rút một thẻ Cơ hội | Không (trừ thẻ chọn mục tiêu/câu thưởng) |
| **Thử thách (Challenge)** | Thử thách offline, host chấm | Hầu như không |
| **Cả phòng (Room event)** | Mọi đội cùng tham gia | Tùy sự kiện (câu nhanh dùng phone) |
| **Nghỉ chân / Ban phước** | +1 ⭐ hoặc lời chúc ngắn, không rủi ro | Không |
| **Cổng đích** (ô N−1) | Không có hiệu ứng; đội đứng đây thi Câu chung kết (xem 4.4) | Có |
| **Đích** | Đích đến, chỉ vào được khi trả lời đúng Câu chung kết | Không |

### 5.2 Phân bố tham khảo (board chuẩn 48 ô)

| Loại | Số ô |
|---|---|
| Xuất phát | 1 |
| Ô điểm | 16 |
| Cơ hội | 11 |
| Thử thách | 8 |
| Cả phòng | 4 |
| Nghỉ chân | 6 |
| Cổng đích | 1 |
| Đích | 1 |

Với board 36 hoặc 60 ô: co giãn số ô điểm, Cơ hội và Thử thách, giữ nguyên ô Xuất phát, Cổng đích và Đích. Board chia thành **4 vùng** (mỗi vùng 12 ô với board 48 ô) để tạo cảm giác hành trình; mỗi vùng có tên và màu riêng do pack quy định.

---

## 6. Hệ thống nội dung

Luật chơi (mục 4) không đổi. Mọi thứ mang "hương vị" nằm trong hai loại dữ liệu.

### 6.1 Question Bank (bộ câu hỏi)

| Trường | Bắt buộc | Mô tả |
|---|---|---|
| id | Có | Mã duy nhất |
| type | Có | Trắc nghiệm 4 đáp án (bản đầu) |
| prompt | Có | Nội dung câu hỏi |
| options | Có | 4 đáp án |
| answer | Có | Vị trí đáp án đúng |
| difficulty | Có | `easy` / `medium` / `hard` |
| points | Không | Điểm ⭐ thưởng khi đúng (mặc định theo `difficulty`: 1 / 2 / 3 ⭐) |
| timeLimitSec | Không | Thời gian trả lời riêng cho câu này tính bằng giây (mặc định theo `difficulty`: 30s / 60s / 120s; câu chung kết 120s) |
| source | Có | Nguồn tham chiếu (sách, đoạn Kinh Thánh, trang tài liệu) |
| explanation | Không | Giải thích hiện ở bước REVEAL |
| tags | Không | Dùng để lọc theo chủ đề |
| isFinal | Không | Đánh dấu câu chung kết |

**Quy tắc soạn câu hỏi**
- Mỗi câu có đúng **một** đáp án đúng rõ ràng, đọc to được trong 10 giây.
- Đáp án sai hợp lý, không gây cười hay xúc phạm.
- Luôn ghi nguồn để giải quyết tranh cãi.
- Một người có chuyên môn của chủ đề **duyệt toàn bộ** trước khi dùng.

**Số lượng khuyến nghị cho một bộ (board 48 ô):** khoảng 30 câu dễ, 30 trung bình, 25 khó (đội được tự chọn Khó và có thẻ bắt buộc Khó), 10 câu chung kết.

### 6.2 Game Pack (gói nội dung)

| Mục | Mô tả |
|---|---|
| Thông tin | Tên, mô tả |
| Theme | Style mặc định (`pixel` — có thể mở rộng `cozy`/`classic`), bảng màu (tokens), font, bộ SVG nhân vật, hiệu ứng, âm thanh. Host có thể tùy chỉnh nhanh màu nhấn, bật/tắt hiệu ứng hoặc chọn token từ bộ SVG có sẵn lúc tạo phòng |
| Nhãn hiển thị | Cách gọi "đội", "Cơ hội", "Thử thách", "sao"... |
| Board | Danh sách ô theo thứ tự (loại, tên, giá trị), vùng, màu |
| Thẻ Cơ hội | Tiêu đề, mô tả, danh sách hiệu ứng |
| Thử thách | Tên, kiểu, hướng dẫn, thời gian, thưởng |
| Sự kiện cả phòng | Tên, mô tả, thưởng |
| Team preset | Tên, màu, token (ưu tiên nhân vật Kinh Thánh), khẩu hiệu mẫu |

### 6.3 Hiệu ứng (effect) lõi của engine

Thẻ Cơ hội và thử thách dùng một **tập hiệu ứng có sẵn**; thêm hiệu ứng mới là sửa engine một lần, mọi pack dùng được.

| Hiệu ứng | Ý nghĩa | Quy tắc áp dụng |
|---|---|---|
| move | Tiến hoặc lùi N ô (tối đa ±6 ô cho thẻ sự kiện) | Chặn từ ô 1 đến ô liền trước đích; **không kích hoạt ô đáp xuống** |
| addPoints | Cộng hoặc trừ ⭐ | Tối thiểu 0 ⭐ (không âm) |
| skipTurn | Mất lượt kế tiếp | Có thể bị chặn bởi `shield` |
| extraTurn | Thêm một lượt | Đội giữ lượt sang câu hỏi mới. **Tối đa 1 lượt thêm mỗi vòng**: lượt thêm sinh ra từ một lượt thêm khác đổi thành +1 ⭐ |
| swapPosition | Đổi vị trí với đội **đứng ngay trên mình** | Mục tiêu tự động là đội có vị trí cao hơn gần nhất, **không tính đội ở Cổng đích**; nhiều đội cùng ô thì Captain chọn một. Đội rút thẻ đang dẫn đầu hoặc không có mục tiêu hợp lệ: nhận +2 ⭐ thay thế. `shield` của đội mục tiêu chặn được (và bị tiêu hao). Không kích hoạt ô mới |
| moveTo | Chuyển thẳng đến một ô | Không kích hoạt ô đáp xuống |
| timePenalty | Câu tiếp theo chỉ còn **một nửa** thời gian gốc (tối thiểu 15s) | Lưu vào state của đội cho lượt kế tiếp, tự xóa sau khi dùng; host có thể chỉnh tay |
| forceDifficulty | Lượt tiếp theo **bắt buộc chọn** mức chỉ định (vd: Khó) ở bước CHOOSE | Lưu vào state của đội cho lượt kế tiếp; tự xóa sau khi dùng. Là canh bạc (thưởng Khó vẫn áp dụng), **không** tính là hiệu ứng bất lợi |
| shield | Chặn hiệu ứng xấu tiếp theo | Chặn 1 hiệu ứng bất lợi: từ thẻ Cơ hội của chính đội (`move` lùi, trừ ⭐, `skipTurn`, `timePenalty`) hoặc khi bị đội khác `swapPosition` |
| askBonusQuestion | Trả lời thêm một câu để nhận thưởng | Mở câu hỏi nhanh cho đội; đúng nhận thưởng kèm theo, sai không mất gì |

*(`extraRoll` đã bỏ khỏi bản đầu.)*

Một thẻ có thể gộp nhiều hiệu ứng.

### 6.4 Các kiểu thử thách

Phần lớn thử thách chỉ là **chữ + timer + host chấm**.

| Kiểu | Cách chơi |
|---|---|
| Diễn (act out) | Một người diễn, đội đoán |
| Vẽ đoán | Một người vẽ trên giấy/bảng, đội đoán |
| Tạo dáng | Cả đội tạo dáng một cảnh như bức tượng; host hỏi cả phòng giơ tay rồi chấm |
| Khẩu hiệu | Cả đội hô khẩu hiệu, host chấm độ to và đồng đều |
| Hát | Cả đội hát một câu |
| Đọc nối tiếp | Mỗi người đọc một từ lần lượt; đứt thì làm lại |
| Trí nhớ | Sắp xếp sự kiện, kể tên nhanh |
| Đoán | Đoán nhân vật/vật qua gợi ý |
| Kể chuyện | Kể lại một câu chuyện trong thời gian giới hạn |

Mỗi thử thách có **một dòng tiêu chí đạt**, hiện trên màn hình và host đọc trước khi bắt đầu. Kết thúc bằng việc **host bấm Đạt / Không đạt** (hoặc chọn nhanh mức thưởng đối với thử thách tính điểm theo số lượng): đạt thì nhận thưởng, không đạt thì không bị phạt. Thưởng di chuyển của thử thách **tối đa +2 ô** (để thử thách không lời hơn trả lời câu hỏi).

### 6.5 Sự kiện cả phòng
Mọi đội cùng tham gia một hoạt động chung (đồng thanh đếm ngược, cùng hát, câu hỏi nhanh toàn phòng). Với sự kiện câu hỏi nhanh toàn phòng, **tất cả Captain của mọi đội** đều được mở khóa nút A/B/C/D cùng lúc; **mọi đội trả lời đúng đều nhận thưởng như nhau**, không xét tốc độ (tránh thiệt thòi do mạng lag). Mục đích là tạo khoảnh khắc **cả phòng cùng làm một việc**.

---

## 7. Trải nghiệm màn hình

### 7.1 Host

| Màn hình | Nội dung chính |
|---|---|
| Tạo phòng | Tên buổi chơi, chọn câu hỏi (mặc định hoặc upload JSON/CSV kèm file mẫu)/pack, cài đặt |
| Lobby | Mã phòng và QR rất lớn, danh sách đội, nút Khóa phòng và Bắt đầu |
| Board | Bản đồ, token các đội, bảng ⭐, đội đang đến lượt được nhấn mạnh |
| Chọn độ khó | 3 thẻ lớn Dễ / Vừa / Khó kèm thời gian và phần thưởng, đánh dấu nếu đội được catch-up; timer 20s |
| Câu hỏi | Chữ lớn, 4 đáp án A/B/C/D, timer |
| Reveal | Đáp án đúng, nguồn, giải thích |
| Dẫn lối & di chuyển | Hàng 6 (hoặc 4) ngôi sao lớn, vệt sáng chạy chậm dần rồi dừng, sao trúng bừng sáng hiện số bước; token nhảy từng ô |
| Thẻ Cơ hội / Thử thách | Thẻ lật, nội dung lớn, timer nếu có; ô chọn đội mục tiêu nếu `swapPosition` |
| Control panel | Điều khiển và override (ẩn đáp án nếu bật chế độ 1 màn hình) |
| Kết quả | Bảng xếp hạng, danh hiệu phụ, nút Chơi lại |

### 7.2 Player (điện thoại)

| Phase | Màn hình trên phone | Ai thấy |
|---|---|---|
| Join / chọn đội | Nhập mã, tên, chọn đội | Mọi người |
| Lobby | "Đang chờ host bắt đầu" | Mọi người |
| CHOOSE | 3 nút lớn Dễ / Vừa / Khó + timer | **Chỉ captain** đội đang chơi; người khác thấy "Đội X đang chọn độ khó" |
| READ | "Nhìn lên màn hình" (nút khóa để nghe hết câu hỏi) | Mọi người |
| ANSWER | 4 nút lớn A/B/C/D + timer + nhắc bàn bạc cùng đội | **Chỉ captain** đội đang chơi (hoặc **mọi captain** ở sự kiện cả phòng); người khác thấy "Đội X đang suy nghĩ" |
| Đã khóa | "Đã gửi đáp án, chờ kết quả" | Captain đã bấm |
| REVEAL | Đúng/sai ngắn gọn | Mọi người |
| ROLL | Nút "Dẫn lối" ⭐ | **Chỉ Người dẫn lối** của đội đang chơi |
| RESOLVE | Thông báo ngắn, nhìn lên màn hình (hoặc chọn đội nếu `swapPosition`) | Mọi người (Captain nếu cần chọn mục tiêu) |
| Kết quả | Thứ hạng của đội | Mọi người |

**Nguyên tắc UI phone**
- Nút lớn, bấm một tay được.
- Ít chữ nhất có thể, **không bao giờ hiển thị nội dung câu hỏi**.
- Rung nhẹ khi đến lượt hoặc hết giờ; có chỉ báo mất kết nối.
- Tùy chọn (host bật) hiện chữ đáp án trên phone cho người ngồi xa màn hình.

---

## 8. Ví dụ pack: Giáng Sinh

> Đây là **một** pack mẫu. Đổi dịp (Phục Sinh, team building, ôn thi) chỉ cần thay pack và bộ câu hỏi, luật chơi giữ nguyên.

### 8.1 Thông tin pack

| Mục | Giá trị |
|---|---|
| Tên | Đường Đến Bết-lê-hem |
| Câu chuyện khung | Mỗi đội là một **đoàn lữ hành** cùng hướng về Bết-lê-hem để tìm thấy con trẻ nằm trong máng cỏ |
| Nhãn | "Đoàn" (đội), "Cơ hội", "Thử thách", "Ngôi sao" (điểm) |
| Style mặc định | **Pixel** (Giáng Sinh 8-bit/16-bit) |
| Board mặc định | Theo số đội (xem 4.8); 4 vùng, chuẩn 48 ô = 4 × 12 ô; có sơ đồ rút gọn 24 ô |

### 8.2 Theme

| Hạng mục | Định hướng |
|---|---|
| Style mặc định | **Christmas Pixel:** viền bậc thang 8-bit, bóng đổ cứng, nút bấm retro lún khi chạm, sprite `image-rendering: pixelated` |
| Không khí | Đêm Giáng Sinh ấm áp kiểu RPG cổ điển: bầu trời đêm pixel, sao lấp lánh, tuyết vuông rơi nhẹ, ánh đèn vàng |
| Bảng màu | Xanh đêm `#0F1B33` (nền), xanh thông `#0B3D2E`, đỏ `#B3202A`, vàng sao `#E8B73A`, trắng tuyết `#F7F5EE` (host có thể chỉnh màu nhấn khi tạo phòng) |
| Hiệu ứng | Tuyết pixel rơi nhẹ, sao nhấp nháy, token nhân vật nhảy từng ô, confetti pixel khi thắng (có nút tắt nếu máy yếu) |
| Âm thanh | Hiệu ứng ngắn kiểu chiptune/retro (chuông khi đúng, âm trầm khi sai, fanfare khi thắng), nhạc nền tùy chọn; dùng nguồn royalty-free |
| Font | Font pixel hỗ trợ đầy đủ dấu tiếng Việt cho tiêu đề/số/nút lớn; nội dung câu hỏi trên projector ưu tiên độ rõ nét để đọc được từ cuối phòng |

### 8.3 Team preset & Bộ SVG nhân vật Kinh Thánh

Ưu tiên dùng **bộ SVG pixel nhân vật Kinh Thánh** dựng sẵn làm token cho các đội thay cho biểu tượng vô tri; host vẫn có thể đổi tên đoàn và chọn nhân vật khác trong kho có sẵn của pack (lúc tạo phòng và ở lobby trước khi bắt đầu). Hai đoàn không được trùng nhân vật. Màu đội cố định theo thứ tự (team-1 … team-6), không tùy biến, để giữ tương phản trên máy chiếu. Ảnh tự tải lên chưa hỗ trợ.

| Tên đoàn | TokenKey | Nhân vật Kinh Thánh (SVG Pixel) |
|---|---|---|
| Đoàn Chăn Chiên | `shepherd` | Kẻ chăn chiên (cầm gậy chăn chiên) |
| Đoàn Bác Sĩ | `magi` | Thầy bác sĩ ở đông phương (đội mũ/cầm hộp lễ vật) |
| Đoàn Thiên Sứ | `angel` | Thiên sứ Gáp-ri-ên |
| Đoàn Lữ Hành | `travelers` | Giô-sép & Ma-ri trên đường đến Bết-lê-hem |
| Đoàn Si-mê-ôn | `simeon` | Cụ Si-mê-ôn trong đền thờ |
| Đoàn An-ne | `anna` | Nữ tiên tri An-ne |

Host có thể đặt tên riêng; mỗi đoàn có một khẩu hiệu dùng ở thử thách "Hô khẩu hiệu".

### 8.4 Board minh họa (bản rút gọn 24 ô / bản chuẩn 48 ô)

> Dưới đây là sơ đồ rút gọn 24 ô để minh họa cấu trúc 4 vùng. Khi chơi bản chuẩn **48 ô**, mỗi vùng mở rộng từ 6 ô lên 12 ô (nhân đôi các ô Điểm, Cơ hội, Thử thách, Nghỉ chân; giữ 1 ô Xuất phát, 1 Cổng đích và 1 ô Đích).

| Vùng | Ô (bản 24 ô) | Bối cảnh |
|---|---|---|
| Na-xa-rét & Ga-li-lê | 1–6 | Điểm xuất phát, làng quê |
| Đường sa mạc | 7–12 | Hành trình dài |
| Giê-ru-sa-lem & Giu-đê | 13–18 | Thành phố lớn |
| Bết-lê-hem | 19–24 | Đồng cỏ chăn chiên và đích đến: Máng cỏ |

| Ô | Loại | Tên | Ghi chú |
|---|---|---|---|
| 1 | Xuất phát | Na-xa-rét | |
| 2 | Điểm | Làng Na-xa-rét | +1 ⭐ |
| 3 | Cơ hội | Tin từ thiên sứ | |
| 4 | Điểm | Cánh đồng lúa | +2 ⭐ |
| 5 | Thử thách | Chuẩn bị lên đường | |
| 6 | Nghỉ chân | Giếng nước | |
| 7 | Điểm | Bước chân đầu tiên | +1 ⭐ |
| 8 | Cơ hội | Giữa sa mạc | |
| 9 | Điểm | Ốc đảo | +2 ⭐ |
| 10 | Cả phòng | Đếm ngược đêm thánh | |
| 11 | Thử thách | Đêm trên đường | |
| 12 | Cơ hội | Ngã ba | |
| 13 | Điểm | Cổng thành | +2 ⭐ |
| 14 | Nghỉ chân | Nghỉ chân đêm | |
| 15 | Cơ hội | Giê-ru-sa-lem | |
| 16 | Thử thách | Đền thờ | |
| 17 | Điểm | Chợ đông đúc | +3 ⭐ |
| 18 | Cả phòng | Hợp xướng thiên sứ | |
| 19 | Cơ hội | Ngoại ô Bết-lê-hem | |
| 20 | Điểm | Con đường đá | +2 ⭐ |
| 21 | Nghỉ chân | Đồng cỏ chăn chiên | |
| 22 | Thử thách | Tin lành cho kẻ chăn chiên | |
| 23 | Cổng đích | Ngôi sao dừng lại | Thi Câu chung kết |
| 24 | Đích | Máng cỏ | Thắng |

### 8.5 Thẻ Cơ hội (14 thẻ mẫu)

| # | Tiêu đề | Mô tả | Hiệu ứng |
|---|---|---|---|
| 1 | Ánh sao chỉ lối | Ánh sao soi đường cho đoàn | Tiến 3 ô |
| 2 | Gió ngược sa mạc | Cát bay mù mịt, đoàn đi chậm lại | Lùi 3 ô (không kích hoạt ô đáp xuống) |
| 3 | Nhà trọ hết chỗ | Phải nghỉ ngoài trời một đêm | Mất lượt kế tiếp |
| 4 | Thiên sứ báo tin | Tin lành đến bất ngờ | Thêm 1 lượt |
| 5 | Lễ vật của thầy bác sĩ | Đoàn nhận được món quà quý | +3 ⭐ |
| 6 | Kẻ chăn chiên vội vàng | Họ vội vàng đi tìm con trẻ | Tiến 2 ô và +1 ⭐ |
| 7 | Hê-rốt gây rối | Con đường trở nên nguy hiểm | Lùi 2 ô (không kích hoạt ô đáp xuống) |
| 8 | Si-mê-ôn kiên nhẫn chờ đợi | Chờ đợi không uổng phí | +2 ⭐ |
| 9 | Đoàn người đông đúc | Chen chúc giữa đám đông | Đổi chỗ với đoàn đứng ngay phía trước (đang dẫn đầu thì +2 ⭐) |
| 10 | Giấc mơ của Giô-sép | Được báo trước để tránh nguy hiểm | Chặn hiệu ứng xấu kế tiếp (một lần) |
| 11 | Đường tắt qua đồng cỏ | Một lối đi gần hơn | Tiến 2 ô |
| 12 | Cơ hội thứ hai | Thêm một câu hỏi thử vận may | Trả lời câu thưởng: đúng thì tiến 2 ô |
| 13 | Đêm tối gấp rút | Thời gian không còn nhiều cho chặng tới | Câu tiếp theo chỉ còn **một nửa** thời gian (tối thiểu 15s) |
| 14 | Chất vấn từ thầy thông giáo | Gặp câu hỏi hóc búa trên đường | Lượt tiếp theo bắt buộc chọn **Khó** (đúng vẫn được thưởng Khó) |

### 8.6 Thử thách (10 thử thách)

| # | Tên | Kiểu | Cách chơi | Thời gian | Tiêu chí đạt | Thưởng |
|---|---|---|---|---|---|---|
| 1 | Diễn không lời | Diễn | Một người diễn một cảnh (thiên sứ báo tin cho kẻ chăn chiên), đoàn đoán | 60s | Đoàn nói đúng tên cảnh trước khi hết giờ | Tiến 2 ô |
| 2 | Vẽ đoán | Vẽ | Vẽ ngôi sao, máng cỏ, lạc đà..., đoàn đoán | 60s | Đoàn đoán đúng vật trước khi hết giờ | Tiến 2 ô |
| 3 | Tạo hình máng cỏ | Tạo dáng | Cả đoàn tạo dáng một cảnh Giáng Sinh; host hỏi cả phòng giơ tay | 30s chuẩn bị | Quá nửa phòng giơ tay | +3 ⭐ |
| 4 | Hô khẩu hiệu | Khẩu hiệu | Cả đoàn hô khẩu hiệu của mình | 20s | Cả đoàn hô đồng thanh, đủ to, không vấp | +2 ⭐ |
| 5 | Hát một câu | Hát | Cả đoàn hát một câu thánh ca Giáng Sinh | 30s | Hát trọn một câu, cả đoàn cùng hát | +2 ⭐ |
| 6 | Đọc nối tiếp | Đọc | Mỗi người đọc một từ để hoàn thành một câu Kinh Thánh hiện trên màn hình | 30s | Đọc hết câu không đứt trong thời gian | Tiến 2 ô |
| 7 | Sắp xếp sự kiện | Trí nhớ | Host đọc 4 sự kiện, đoàn xếp đúng thứ tự | 40s | Đúng cả 4 vị trí | Tiến 2 ô |
| 8 | Đoán nhân vật | Đoán | Host đọc 3 gợi ý, càng ít gợi ý càng nhiều thưởng | 45s | Đoán đúng sau gợi ý 1 / 2 / 3 | +3 / +2 / +1 ⭐ |
| 9 | Kể tên nhanh | Trí nhớ | Kể tên nhân vật trong tích Giáng Sinh | 30s | Mỗi 2 tên đúng, không trùng | Tiến 1 ô mỗi 2 tên (tối đa 2 ô) |
| 10 | Kể chuyện 30 giây | Kể | Một người kể lại câu chuyện, đội khác ra một từ cấm | 30s | Kể đủ 30s, không nói từ cấm | +3 ⭐ |

### 8.7 Sự kiện cả phòng (3 sự kiện)

| # | Tên | Mô tả | Thưởng |
|---|---|---|---|
| 1 | Đếm ngược đêm thánh | Cả phòng đứng dậy, đếm ngược từ 10 đồng thanh; host bấm khi đồng đều | Mọi đoàn +1 ⭐; đoàn kích hoạt +2 ⭐ |
| 2 | Hợp xướng thiên sứ | Cả phòng cùng hát một câu thánh ca quen thuộc | Mọi đoàn +1 ⭐ |
| 3 | Câu hỏi toàn phòng | Mọi đoàn trả lời cùng một câu nhanh bằng phone | Mọi đoàn đúng +2 ⭐ (không xét tốc độ) |

### 8.8 Bộ câu hỏi Giáng Sinh

**Chủ đề (tag)**

| Tag | Ví dụ nội dung |
|---|---|
| Lời hứa & tiên tri | Các lời tiên tri về Đấng Mê-si-a (Ê-sai, Mi-chê) |
| Tin mừng cho Ma-ri và Giô-sép | Thiên sứ Gáp-ri-ên, giấc mơ của Giô-sép |
| Đêm Chúa giáng sinh | Kiểm tra dân số, nhà trọ, máng cỏ |
| Kẻ chăn chiên & thiên sứ | Tin lành cho kẻ chăn chiên |
| Thầy bác sĩ & Hê-rốt | Ngôi sao, lễ vật, Giê-ru-sa-lem |
| Nhân vật phụ | Si-mê-ôn, An-ne, Xa-cha-ri, Ê-li-sa-bét |
| Ý nghĩa Giáng Sinh | Em-ma-nu-ên, bình an, ân điển |

**Câu hỏi mẫu**

| # | Câu hỏi | Đáp án đúng | Nguồn | Độ khó |
|---|---|---|---|---|
| 1 | Thiên sứ nào báo tin cho Ma-ri rằng cô sẽ sinh Con? | Gáp-ri-ên | Lu-ca 1 | Dễ |
| 2 | Chúa Giê-xu giáng sinh tại thành nào? | Bết-lê-hem | Ma-thi-ơ 2, Lu-ca 2 | Dễ |
| 3 | Vì sao Giô-sép và Ma-ri đi đến Bết-lê-hem? | Vì lệnh kiểm tra dân số | Lu-ca 2 | Dễ |
| 4 | Những người đầu tiên được thiên sứ báo tin Chúa giáng sinh là ai? | Những người chăn chiên | Lu-ca 2 | Dễ |
| 5 | Các thầy bác sĩ ở đông phương dâng những lễ vật nào? | Vàng, nhũ hương, một dược | Ma-thi-ơ 2 | Trung bình |
| 6 | Vua nào tìm cách giết con trẻ Giê-xu? | Hê-rốt | Ma-thi-ơ 2 | Trung bình |
| 7 | Tên "Em-ma-nu-ên" có nghĩa là gì? | Đức Chúa Trời ở cùng chúng ta | Ma-thi-ơ 1 | Trung bình |
| 8 | Tiên tri nào đã nói trước Đấng cai trị sẽ ra từ Bết-lê-hem? | Mi-chê | Mi-chê 5 | Khó |

**Quy tắc riêng cho bộ này**
- Thống nhất **một bản dịch Kinh Thánh** làm chuẩn và ghi trong mọi `source`.
- Người có hiểu biết thần học/mục vụ trong nhóm duyệt lại toàn bộ câu hỏi và đáp án trước khi dùng.
- Host có thể tắt từng thử thách không phù hợp văn hóa của nhóm (ví dụ hát, đọc to).

---

## 9. Cân bằng & biến thể

### 9.1 Cân bằng
- **Nhóm hỗn hợp tuổi:** gắn `difficulty` (`easy` / `medium` / `hard`) cho từng câu; đội tự chọn mức ở bước CHOOSE nên đội nhỏ tuổi chọn Dễ vẫn tiến được, đội mạnh chọn Khó để bứt lên.
- **Đội yếu hơn:** catch-up theo khoảng cách (≥ 6 ô sau đội dẫn đầu → +1 ô khi đúng), không loại đội.
- **Kết thúc kịch tính:** phải trả lời đúng Câu chung kết, không chỉ "chạm là thắng".
- **Thời gian chết:** với nhiều đội, bật Steal (4.5) và các sự kiện cả phòng để đội chờ vẫn có việc.
- **Giá trị của Sao ⭐:** dùng để phá hòa, xếp hạng khi hết giờ và trao danh hiệu phụ. Quyết định chiến thuật chính nằm ở bước chọn độ khó, không ở ⭐.

### 9.2 Dùng lại cho dịp khác
Chỉ cần một pack và một bộ câu hỏi mới. Ví dụ hướng đi:

| Dịp | Thay đổi chính |
|---|---|
| Phục Sinh, các dịp lễ khác | Theme, tên ô, thẻ, câu hỏi theo chủ đề |
| Team building công ty | Thử thách về đồng nghiệp/văn hóa công ty, câu hỏi kiến thức nội bộ |
| Lớp học / ôn thi | Ít thử thách vận động, nhiều ô thưởng câu hỏi |
| Party / ice-breaker | Thẻ hài hước, thử thách vui |

---

## 10. Quyết định còn mở

| # | Quyết định | Đề xuất hiện tại |
|---|---|---|
| 1 | Cách đội trả lời: captain hay ai bấm trước | **Captain** mặc định, first-tap để sau |
| 2 | Bản dịch Kinh Thánh làm chuẩn (pack Giáng Sinh) | Chọn một bản, ghi trong mọi `source` |
| 3 | Nhóm chơi: số người, độ tuổi | Giả định 12–30 người, thanh thiếu niên trở lên |
| 4 | Giới hạn thời gian cả trận | Tùy chọn, mặc định tắt (khuyến nghị bật 90 phút khi 5–6 đội) |
| 5 | Steal có vào bản đầu không | Để bản mở rộng *(catch-up đã chốt vào bản đầu, xem 4.3)* |
| 6 | Vai trò của Sao ⭐ ngoài phá hòa | Danh hiệu phụ; chiến thuật nằm ở chọn độ khó *(đã chốt 1.1)* |
| 7 | Tên game chính thức | "Đường Đến Bết-lê-hem" cho pack Giáng Sinh; tên chung của game chưa chốt |
