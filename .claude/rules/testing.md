# Rule: testing and smoke tests

## Smoke tests must not hang

A smoke test (for example a browser run that drives host, phone and display tabs) must report progress, and must never sit silent:

1. **Log progress as it goes.** Print one line per step reached (room created, player joined, game started, each phase seen, each action taken) straight to the output, not through `tail` or another buffer that only prints at the end.
2. **Watch for a stall.** If no step has advanced for **more than 1 minute** (same phase, same log line, nothing new), treat the test as stalled.
3. **On a stall, stop the process.** Kill the test script and anything it started for the run (dev server, headless browser) unless the user wants them kept.
4. **Announce the current progress** to the user:
   - the last step reached and how long it has been stuck there,
   - what passed before the stall,
   - the page text, screenshot or error captured at the stall, if any,
   - the likely cause (test script vs. app bug) and the proposed next step.
5. Do not restart the same run silently; tell the user first.

## Report results honestly

- State what was actually run and checked; name what was not.
- A test that did not reach the flow it was meant to check counts as **not verified**, not as passed.
