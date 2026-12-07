# Workspace Rules

## Language

Everything that belongs to code (variable names, comments, logs, internal error messages, SQL, scripts) is written in **English**. Files about configuration, agents, skills or rules (`AGENTS.md`, `.claude/**/*.md` and similar) are also written in **English**. Design documents (`documents/*.md`) and text shown to players stay in Vietnamese.

**Replies to the user are always in Vietnamese**, even when the user writes in English.

## Code style

Let the code explain itself: comment only the why the code cannot show, never what it already says. Use meaningful names, no single letters or meaningless names. Details: [.claude/rules/code-style.md](.claude/rules/code-style.md).

## Review before every commit

Before each commit: summarize the change and ask the user to review it; commit only after they approve. Details: [.claude/rules/commit-review.md](.claude/rules/commit-review.md).

## Testing

Smoke tests log progress as they go; if one stalls for more than 1 minute, stop it and report where it got to. Details: [.claude/rules/testing.md](.claude/rules/testing.md).

## Review design (Product & Tech) before editing

For any request about **product design** (game design, rules, balance, UX/UI) or **technical design** (system design, architecture, tech stack, data model, state machine, security, infrastructure), the agent **must review and assess the request before editing any document or code**:

1. **Do not edit right away:** Hold off on editing files (`documents/*.md`, architectural source code) until you have replied to the user with your assessment.
2. **Assess from two viewpoints:**
   - **Product Owner:** Fit with the design pillars, impact on the Host/Player experience, pacing and game balance, simplicity of the rules, and conflicts with the current design.
   - **Engineer:** Feasibility, impact on `GameState` / `reduce` / the state machine, realtime flow, security, quota/performance, and new edge cases.
3. **Challenge and propose clearly:** Point out what makes sense, what is risky or missing (if anything), with a proposed option or the questions that need a decision.
4. **Confirm before applying:** Update documents or implement only after the user confirms the direction, unless the user explicitly asks for the change to be made immediately.
