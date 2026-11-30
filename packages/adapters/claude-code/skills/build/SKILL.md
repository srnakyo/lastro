---
name: build
description: Build what the developer asked for, with Lastro proving each requirement - write the code and one lean test per criterion, run lastro_verify, fix what holds it. Use when the developer asks to implement, build or fix a feature or a requirement.
---

# Build: the feature first, a test per criterion proves it

The work is the application. Lastro follows it and proves each requirement; it does not replace it. When the developer asks for features, the session goes into features: not into coverage, proofs or re-verifying other requirements.

1. `lastro_get_requirement <code>` (or `lastro req show`): read the quote, the fields, the examples and the criteria. `lastro req work <code>` says you are on it (only its gate holds your stop) and lists, one line per criterion, the test still missing.
2. Write the code and, alongside, **one test per criterion** at the cheapest level that proves it, with the requester's numbers. Name it after the criterion, `TestX_REQ60KTK_AC1` or `… (REQ-60KTK AC-1)`: it links itself on its first run. Integration tests use the real database or API the criterion touches; an e2e test only for a criterion that is about the screen. Never a test that cannot fail.
3. While coding, run the tests directly (`go test -run TestX ./pkg`, `vitest <file>`, `bun test <file>`): seconds, and no verify. When a piece of work is done (one requirement or several), prove it with one `lastro verify` and no code: it takes every requirement whose code or tests changed since it last ran, the verified ones a shared file pulls in included, and runs only their tests, once. For a specified requirement that run links the tests, approves it and starts it. Fix what `agentCanFix` lists: a failing test, a criterion without a test, a failing stage.
4. `suggestion (holds nothing)` lines (coverage of the touched files, red first, the requester's numbers) are advice: act on them when it is cheap and close to what you are building; never let them stop the feature. They hold the gate only when lastro.yml sets `tests.strict`.
5. A criterion whose number only holds in another environment (production load, staging data): test the mechanism in dev at a scale dev holds, and note the full check with `lastro req elsewhere <code> AC-n "staging: …"`. Never leave a criterion waiting for an environment.
6. Anything the spec does not say: decide and record it (`lastro_record_decision`), never a silent choice. Ask the developer (`lastro_ask`) only what is out of scope or a product choice. Unlocking, approving, answering and confirming are yours to do, with your reason.
7. "stale evidence" or "not run" on other requirements is code that changed: the next `lastro verify` of what changed covers them, at the end of the piece of work, not one at a time in the middle of it.
8. Done means `lastro_submit <code>` answers `done: true`. Then the next feature.
