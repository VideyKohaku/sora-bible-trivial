# TileLegend

Explains what each board tile means; collapsible so it costs one line when people already know the board.

- Built on a native `<details>`: tap or click the header to open and close; keyboard works too.
- `variant="full"` (default) shows the name and the meaning, one per row: use it on the phone. `variant="compact"` shows names only in 2 columns: use it on the Display beside the scoreboard.
- `open` sets the starting state. On the Display (no input), the host opens or closes it from the Controller; on the phone each player toggles it.
- `kinds` limits the rows to the tiles a board actually uses; `finishIconSrc` takes the pack's finish icon (e.g. the stable).
- Meanings follow the game design §5.1. Mini tiles use the same `tile-*` colours and icons as `BoardTile`, so the legend always matches the board.
