# Rule: code style

## Let the code explain itself

- Make the code readable through clear names, small functions and simple control flow, not through comments.
- Do not add a comment that repeats what the code already says.
- Write a comment only for what the code cannot show: why a choice was made, a non-obvious constraint, a workaround or a known limit (`shortcut:` comments). Keep it to one line where possible.
- When a block seems to need a comment to be understood, first try to rename or extract it into a well-named function.

## Use meaningful names

- Every variable, parameter, function and type name says what it holds or does: `team`, `playerId`, `nextState`, `pendingCommands`, not `t`, `p`, `x`, `tmp`, `data2`.
- No single-letter or meaningless names, except:
  - loop indexes (`i`, `j`) in a short loop;
  - well-known conventions within a few lines, such as `e` for an event or error in a one-line handler.
- Do not abbreviate unless the short form is standard in the codebase (`id`, `ctx`, `rng`).
- Booleans read as a yes/no question: `isOnline`, `hasAnswered`, `canRoll`.
