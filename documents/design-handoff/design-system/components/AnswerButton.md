# AnswerButton

One answer option on the phone remote (A/B/C/D), large enough for a thumb.

- States: `idle`, `selected` (sky, before lock-in), `correct` (grass + check), `wrong` (berry + cross), `disabled` (time's up / not your turn).
- Correct and wrong always pair colour with the icon; never colour alone.
- Full width; stack with 12px gaps. Consumer provides `onClick` and the lock-in Button.

## Cập nhật trong code (2026-12-05)

Không truyền `children` thì `src/ui/AnswerButton.tsx` vẽ ô chỉ có chữ cái, khớp artboard PhoneAnswer: cao 150px, chữ 64px đậm, lưới 2 cột. `selected` tô nền sky với khung 4px; `correct`/`wrong` tô nền grass/berry và có icon ✓/✗ ở góc. Có `children` thì giữ dạng hàng (chữ cái + nội dung đáp án), dùng cho biến thể phone hiện chữ đáp án.
