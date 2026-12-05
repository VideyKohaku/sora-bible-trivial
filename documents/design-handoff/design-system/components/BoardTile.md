# BoardTile

One square of the race track (36 / 48 / 60 tiles), with the teams standing on it shown as pawns: the team's apostle avatar straddling the tile's bottom edge, its name just under it.

- Looks like a physical game piece: parchment face, ink outline, hard drop and an 8-bit bevel. Its colours are the `tile-*` tokens, the same in every theme, so tiles pop on dark Display backgrounds.
- `kind`: `normal`, `point` (star), `chance` (yellow, gift), `challenge` (red, alert), `room` (blue, users), `rest` (light green, check), `start` (green, flag), `gate` (purple, question — Cổng đích), `finish` (light green with a green halo — the only tile with a halo — star or the pack's icon). Leave 8px clear around it.
- `teams`: `{ team, name, avatar }` for each team on the tile. One team → a full pawn (avatar + name tag in the team colour). Several → avatars only, overlapping, except `activeTeam`, which keeps its name. The tile's tooltip/label lists every name.
- Theme-pack slots: `label` puts a name flag just above the tile (leave 24px above it) (the Finish tile's "Bết-lê-hem"); `icon` swaps the built-in glyph, `iconSrc` uses the pack's own 12×12 pixel image. See Theme packs.
- `highlight` marks the tile the active team is moving to.
- Layout: the avatar straddles the bottom edge and the name hangs under it, 32px below the tile in all, so leave a **40px lane under every row of tiles** and 12px between tiles. Names truncate at 80px — keep team names short (one apostle name).
- `pawns`: `edge` (default) hangs avatar + name below the tile — for boards up to 36 tiles. `inside` puts up to 3 avatars inside the tile's bottom edge (2 and +N when 4 or more) with no names — for 48 and 60 tiles, where rows sit close; names and the active team live in the scoreboard and turn banner, and the active team's tile keeps the sky outline.
- `labelPosition`: `top` (default) or `bottom`. Labels must point AWAY from the board: lay out the track so Start is in the bottom row (label `bottom`) and the Cổng đích / Đích are in the top row (label `top`); then no label sits under another row's pawns.
- Board sizes (Display at 1280×720 logical): 36 tiles = 4 rows × 9, pawns `edge`; 48 = 6 rows × 8, pawns `inside`; 60 = 6 rows × 10, pawns `inside`. Serpentine order from the bottom-right, alternate rows offset ±8px so the track doesn't read as a grid.
