# AnswerButton

One answer option on the phone remote (A/B/C/D), large enough for a thumb.

- States: `idle`, `selected` (sky, before lock-in), `correct` (grass + check), `wrong` (berry + cross), `disabled` (time's up / not your turn).
- Correct and wrong always pair colour with the icon; never colour alone.
- Full width; stack with 12px gaps. Consumer provides `onClick` and the lock-in Button.
