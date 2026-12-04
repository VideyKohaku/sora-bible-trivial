# Workspace Rules

## Ngôn ngữ trong code

Mọi thứ thuộc về code (tên biến, comment, log, thông báo lỗi nội bộ, SQL, script) viết bằng **tiếng Anh**. Tài liệu thiết kế (`documents/*.md`) và chữ hiển thị cho người chơi giữ tiếng Việt.

## Review thiết kế (Product & Tech) trước khi chỉnh sửa

Với mọi yêu cầu liên quan đến **thiết kế sản phẩm** (game design, luật chơi, cân bằng, UX/UI) hoặc **thiết kế kỹ thuật** (system design, kiến trúc, tech stack, data model, state machine, bảo mật, hạ tầng), agent **bắt buộc phải review và đánh giá yêu cầu trước khi chỉnh sửa bất kỳ tài liệu hay code nào**:

1. **Không sửa ngay lập tức:** Tạm dừng việc chỉnh sửa file (`documents/*.md`, mã nguồn kiến trúc) cho đến khi đã phản hồi đánh giá cho người dùng.
2. **Đánh giá theo hai góc nhìn:**
   - **Product Owner:** Kiểm tra mức độ phù hợp với design pillars, tác động lên trải nghiệm Host/Player, nhịp độ và cân bằng game, độ đơn giản của luật chơi, và phát hiện mâu thuẫn với thiết kế hiện tại.
   - **Engineer:** Kiểm tra tính khả thi, tác động lên `GameState` / `reduce` / state machine, luồng realtime, bảo mật, quota/hiệu năng, và các edge cases phát sinh.
3. **Phản biện & đề xuất rõ ràng:** Chỉ ra điểm hợp lý, điểm rủi ro hoặc thiếu sót (nếu có), kèm phương án đề xuất hoặc câu hỏi cần chốt.
4. **Xác nhận trước khi áp dụng:** Chỉ tiến hành cập nhật tài liệu hoặc triển khai sau khi người dùng xác nhận hướng đi — trừ trường hợp người dùng yêu cầu rõ ràng phải sửa ngay lập tức.
