# StarPath

Dẫn lối: a row of numbered pixel stars on the big screen; a glow runs across them, slows down and stops on one in about 2.5 seconds, and that number is how many squares the team moves.

- `count` 6 (default) or 4, as the host chose in settings. `result` is the number the engine has already decided; the glow is only the reveal.
- Set `leading` and a new `runId` to play the reveal; `onDone(result)` fires when the glow stops. `duration` defaults to 2500ms. With reduced motion the chosen star shows at once.
- The glow steps star to star (sun-soft), two laps then the landing; the chosen star turns sun, lifts 4px, and the caption reads **Tiến N ô**.
- Show it on the projector only. On the phone, the Người dẫn lối gets one `Button variant="lead"` labelled **Dẫn lối**; everyone else just looks up.
- Words: *dẫn lối*, *Người dẫn lối*, *Tiến N ô*. Never *tung xúc xắc*, *quay*, *bắt thăm*, and never "God chooses". No wheel, dice or slot-machine reel.
- Theme-pack slot: `icon` or `iconSrc` (12×12 pixel image) swaps the star glyph, e.g. a ray of light for Phục Sinh. Keep the numbers.
