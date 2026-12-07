# Button

The pixel push-button; it sinks 4px into its own shadow when pressed.

- `primary` (grass): the one thing the screen is for — **Bắt đầu**, **Gửi đáp án**. One per screen.
- `lead` (sun): only for **Dẫn lối** — the Người dẫn lối's button that starts the star glow. Never label it *Quay* or *Tung xúc xắc*.
- `danger` (berry): **Khoá phòng**, **Xoá pack**, **Kick**. Pair with a confirm.
- `secondary` (default, paper): everything else.
- `size="lg"` (56px) on the phone remote; `md` (40px) on the host screen.
- Labels: verb first, Vietnamese, sentence case, no exclamation marks. Optional `icon` names a glyph from `Icon`.
- Consumer provides the click handler and any confirm step. Needs 2px clear on all sides and 6px below for the frame and drop.

## Cập nhật trong code (2026-12-05)

`src/ui/Button.tsx` có thêm `size="hero"`: nút vuông 240px, icon 64px nằm trên chữ 32px, drop 10px. Dùng cho nút **Dẫn lối** trên phone (`variant="lead" size="hero" icon="star"`), khớp artboard PhoneLead.
