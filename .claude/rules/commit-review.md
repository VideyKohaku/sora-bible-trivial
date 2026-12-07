# Rule: review before every commit

Before **every** `git commit` (including when working through several steps in a row), the agent must:

1. **Stop; do not commit yet.**
2. **Send the user a summary** with:
   - What this step does and why (linked to the GDD / system design / handoff where relevant).
   - The files changed (added / modified / deleted), one line each on the main change.
   - Design decisions or assumptions the agent made on its own, and open points.
   - Check results: build, tests (passed / failed counts), and what was **not** checked.
   - The proposed commit message.
3. **Ask the user to review** and wait for their answer.
4. Commit only after the user approves. If the user asks for changes: make them, send the summary again and ask again.

This rule applies even when the user says "continue" across several steps: each step still stops at its commit point and waits for review.
