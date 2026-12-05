# 5. Lifecycle, gate and QA flows

## Requirement states

```mermaid
stateDiagram-v2
  [*] --> captured
  captured --> specified: required fields + quote + no blocking question
  specified --> approved: every criterion has its tests (first verify)
  approved --> building: same verify, or lastro start
  building --> verified: gate passes on the current commit
  verified --> building: touched file changed (stale evidence)
  verified --> previewed: preview approved (only types that require it)
  verified --> delivered: merged into the main branch
  previewed --> delivered: merged into the main branch
  delivered --> accepted: requester's acceptance
  delivered --> reopened: incident
  accepted --> reopened: incident
  reopened --> building: triage done
  captured --> dropped
  specified --> dropped
  approved --> dropped
```

| State | Meaning | Who moves it |
|---|---|---|
| `captured` | Item extracted from the source, still incomplete | Agent or person |
| `specified` | The type's required fields are filled in, the quote is anchored, no blocking question is open | Lastro, when the conditions are met |
| `approved` | Spec accepted for implementation | Lastro, on the first verify once every criterion has its tests; or `lastro approve`, by the agent or a person |
| `building` | Being implemented, with a registered branch | Lastro, on that same verify; or `lastro start` |
| `verified` | Gate green on the current commit | Lastro |
| `previewed` | Visual preview approved by whoever has to approve it | Whoever records the approval, agent or person, with its reference |
| `delivered` | The verified commit is on the main branch (or in the release tag) | Lastro, reading git |
| `accepted` | The requester accepted it | Whoever records the acceptance, agent or person, with its reference |
| `reopened` | An incident reopened the item | Lastro, when the incident is recorded |
| `dropped` | Out of scope, with a reason | Agent or person, with the reason |

**Pending is only what hasn't reached `verified`.** The dashboard and the `lastro pending` command never list a verified item as pending, nor as "still needs to go to production".

## What unlocks each transition

### `captured` → `specified`

- All the type's required fields are filled in.
- Every `quote` exists literally in the source's extracted text, at the given anchor. Lastro checks. An invented quote is rejected.
- No question with `blocks: true` is open.
- If the source is `machine_transcript: true`, the quote was confirmed against the recording, by the agent or a person.

### `specified` → `approved`

- Lastro approves by itself, on the requirement's first `lastro verify`, once nothing holds it and every criterion has its tests (at the levels its type asks, when `tests.strict` is on). The same run links the tests by their names, records their red and starts the requirement.
- `lastro approve REQ-K7Q2M`, or the whole package (`lastro approve PKG-2R8XW`), does it by hand: the agent or a person, recorded in the audit (see [Making the agent comply](06-enforcement.md)).
- The latest version of each cited source counts: a source doesn't have to be marked final.
- Approving locks nothing. It records when each criterion was approved: red first counts from that date.

### Criteria as a script

Each criterion is written as a script: what the person or the system does, what must show, and where it shows: on a screen, in a rule or in the data. The place says the test: a screen is proven by a browser test, a rule by a unit test, data by an integration test (`tests.by_check` in `lastro.yml` changes the mapping).

```yaml
acceptance:
  - id: AC-1
    does: "Issue the invoice of an annual plan with 60 seats"
    shows: "The line 'Volume discount 8%' of R$ 960.00 and a total of R$ 11,040.00"
    checks: screen
```

`text` stays for criteria written before. Without `does` and `shows` the criterion is not a script yet, and the criteria stage of its delivery says so. `lastro req work REQ-K7Q2M` says, for each criterion without a test, which test to write, in which folder and with which name.

So that a criterion's test runs whatever the requirement's type, the test commands go in `global_flow` and name their tests (`{files}`, `{names}`) with their `level`: for each requirement a command runs only the tests it has at its level, and is skipped when it has none. A behaviour that shows on a screen gets its browser test run, and a rule costs no browser.

### Changing a requirement: revisions

Changing an approved requirement is a revision: the change is kept with its reason and the work goes on, with no new approval. `lastro req update REQ-K7Q2M <patch> --reason "…"` (or `lastro_update_requirement` with `reason`) records revision N+1 with the fields it changed and what they were. An approved or building requirement stays where it is; a verified one goes back to building, because its evidence no longer covers the new spec.

### Locks, at delivery

Criteria and their tests lock only when their delivery is merged. From then on the gate holds a criterion or a test that changed, and a delivered test is sealed on its own lines: the agent adds tests, it does not rewrite them. Changing a delivered requirement unlocks it with the reason (`lastro unlock REQ-K7Q2M --reason "…"`): a revision, and the requirement goes back to building.

### `building` → `verified` (the gate)

A requirement's gate passes when, **on the current commit**:

1. Each acceptance criterion has at least one linked test, and all linked tests passed in a run performed by Lastro.
2. Each stage of the type's QA flow passed, under each condition the stage requires.
3. The project's global commands passed (typecheck, lint, unit tests), as set in `lastro.yml`.
4. No criterion or test locked at its delivery changed since the merge.
5. The regression tests from incidents linked to the requirement passed.
6. The invariants whose tests touch the same files passed.
7. No linked decision is `overturned`.

The evidence applies to the tree of the files in `touches`. If any of them changes afterwards, the requirement goes back to `building` with the reason "stale evidence".

### Tests in the dev environment

The gate judges tests that run in the dev environment: the developer's machine or CI. A criterion whose number only holds in another environment (production load, staging data, a real device) is tested in dev at the scale dev can hold, proving the mechanism: a thousand requests instead of a million, the same query on a smaller table. The full check in staging or production is the developer's, with their own expertise. The agent writes it on the criterion in one line:

```bash
lastro req elsewhere REQ-K7Q2M AC-2 "staging: 10-minute burst, p95 under 50 ms"
```

It goes into the criterion's `elsewhere:` key in the YAML and shows in the dashboard. It holds nothing and doesn't change the criterion's lock.

Lastro suggests the tests, briefly: `lastro req work REQ-K7Q2M` lists, one line per criterion without a test, the level, the folder and the name with the `REQ-K7Q2M AC-1` tag, which links the test by itself on its first run.

The work is the application: what holds a requirement is a passing test per criterion. Red first, the coverage of the touched files, the requester's numbers and the test levels of each type are suggestions, listed for the agent and the dev, unless lastro.yml sets `tests.strict`; then they hold the gate. The stop hook holds the agent only for the requirement it is working on.

A batch verify that leaves requirements red verifies those again, one at a time: tests that share data (a dev database) can fail together and pass alone, and the agent does not chase that failure. The verify shows each failing test with its message, and `lastro run <id>` (or `lastro run latest`) shows the failures of any stored run.

A verify has to be fast, or the process loses its point, so it runs as little as proves the requirements asked:

- **What changed, as a block.** While coding, the agent runs the tests directly. When a piece of work is done, one `lastro verify` with no code proves the block of what changed: every requirement in progress or verified whose code, tests or flow changed since it last ran, the verified ones a shared file pulls in included. Nothing changed, nothing runs. Past 30 requirements, the verify says which shared files pulled most of them in. `--all` runs them all, before a delivery.
- **Only their tests.** Each test command gets the requirements' tests (`{files}`, `{names}`, `{dirs}`); a test command that names none runs the whole suite, and the verify says so. A command that names only folders runs every test in them, and the verify says that too.
- **Not the slow ones.** A test whose last pass took `tests.slow_seconds` or more (30 by default: load and soak tests) is left out and reported skipped, so its last pass stands. `lastro verify --slow`, `slow: true` on lastro_verify, and CI run them.
- **Not again what did not change.** A verified requirement whose code, test files, tests and flow are the same as when it last passed on this machine is not run again (`--force` runs it). Passing again on changed code renews its evidence, so the next gate does not call it stale.
- **Coverage only when it counts.** Commands get `LASTRO_COVERAGE=1` with `tests.strict`, in CI or with `--coverage`, and `0` otherwise; with `0` they skip instrumenting the code, and the quality stage leaves coverage out.
- **One run at a time.** Calls of lastro_verify from an agent and its subagents that arrive together, or while one runs, go in one run: each stage once for all their requirements.

A verify runs only the tests of its requirements. The coverage of the touched files counts what earlier runs on the same machine measured on each file whose content did not change since: a file shared with other requirements keeps what their tests ran on it, so nobody runs the whole suite to keep it covered. A file that changed is measured again. The memory is local (`.lastro/.out/coverage-memory.json`); CI, from a fresh checkout, measures everything again.

### Fast while building

While building, the typecheck and the lint run only on the files the agent touched; the full run is the review's. A command says which files it checks (`match`, globs) and receives the touched ones in `{touched}`; a command marked `when: review` waits for the review. `lastro verify --review DLV-…` runs everything once: every test of the delivery's requirements, the slow ones and the coverage.

A red gate warns while building and holds only the review, the merge and a push to the main branch. The end-of-response hook says what is still red and lets the agent go on (`gate.block_agent_stop: true` holds it, as before); the pre-push hook holds only a push to a branch in `gate.merge_branches`.

### What the agent does not work around

- A test named after its criterion links itself and runs by its name, with no list to keep: `… (REQ-K7Q2M AC-1)` in the name of a test links it on the first verify, and the verify runs it by that name.
- `lastro export` keeps a lastro.yml changed in the repository, and says so; `lastro export --config` writes the server's.
- When the server is down, the CLI keeps working from its last plan and keeps the runs to send them later. A local server is started again by itself (`lastro autostart "<command>"`); `lastro sync` sends what was kept.

### `verified` → `previewed`

- Only for types whose flow has the `preview` stage (by default, `visual`).
- Lastro generates the artifact (screenshots of the required screens and conditions) and whoever got the approval records who approved it and where (the agent, when the approval came in the conversation): `lastro check REQ-K7Q2M preview --pass --by client --ref "whatsapp @msg:3EB0..."`.

### `delivered` → `accepted`

- Explicit acceptance, with a reference.
- Or tacit acceptance after N days with no incident, if the project configures it (`acceptance.tacit_after_days`).

## Configurable QA flows

The QA flow for each requirement type lives in `lastro.yml`. It can be edited by hand, through the CLI (`lastro flow ...`) or through the dashboard.

```yaml
version: 1
project: "my-app"
language: pt-BR

approval:
  spec: [dev]              # roles that approve the spec: dev, client or both

commands:                  # the project's own commands; Lastro runs them and reads the result
  typecheck: { run: "npm run typecheck" }
  lint:      { run: "npx eslint . -f @microsoft/eslint-formatter-sarif -o .lastro/.out/eslint.sarif", report: { sarif: ".lastro/.out/eslint.sarif" } }
  unit:      { run: "npx vitest run --reporter=junit --outputFile=.lastro/.out/unit.xml", report: { junit: ".lastro/.out/unit.xml" } }
  e2e:       { run: "npx playwright test --reporter=junit", env: { PLAYWRIGHT_JUNIT_OUTPUT_NAME: ".lastro/.out/e2e.xml" }, report: { junit: ".lastro/.out/e2e.xml" } }

conditions:                # real usage conditions, reused by the flows
  member-profile:       { env: { E2E_PROFILE: "member" }, note: "regular user, no management role" }
  multi-tenant:         { env: { E2E_PROFILE: "member-2-tenants" }, note: "person with access to two accounts" }
  real-volume:          { setup: "npm run db:seed:volume", note: "anonymized database at production size" }
  dark-theme:           { env: { E2E_THEME: "dark" } }
  zoom-125:             { env: { E2E_ZOOM: "1.25" } }
  empty-tenant:         { setup: "npm run db:seed:empty-tenant", note: "new account, nothing configured" }

types:
  calculation:
    required: [data_source, period, examples, reach, when_missing]
    flow:
      - typecheck
      - unit
      - { check: examples, note: "each numeric example becomes a test and passes" }
      - { check: source_reconciliation, manual: true, by: dev, note: "one real case checked against the original source (spreadsheet, BI, document)" }
  permission:
    required: [who, reach]
    flow:
      - unit
      - { run: e2e, conditions: [member-profile, multi-tenant] }
  visual:
    required: [where, visual_ref, who]
    flow:
      - typecheck
      - { run: e2e, conditions: [dark-theme, zoom-125] }
      - { check: design_contract }
      - { check: preview, manual: true, by: client }
  import:
    required: [data_source, examples, when_missing]
    flow:
      - unit
      - { run: e2e, conditions: [real-volume, empty-tenant] }
  behavior:
    required: [where, who]
    flow: [typecheck, unit, e2e]

global_flow: [typecheck, lint]   # runs in the gate of every requirement

gate:
  block_agent_stop: false        # true: the end-of-response hook holds the agent while the gate is red
  merge_branches: [main, master] # a push to these needs the gate green
  stale_on_change: true          # evidence goes stale when a touched file changes
  ci: required                   # the CI check is required on the main branch

acceptance:
  tacit_after_days: null
```

### Stage types

| Stage | What it does |
|---|---|
| `<command>` | Runs a command from `commands`. Passes with exit code 0 and, if there is a JUnit or SARIF report, with no failures in the linked tests or no errors above the threshold |
| `{ run: <command>, conditions: [...] }` | Runs the command once per condition, with that condition's `env` and `setup`. Evidence is kept separately per condition |
| `{ check: examples }` | Checks that each item in `examples` has a linked test and that it passed |
| `{ check: design_contract }` | Searches the diff for what `design.yml` forbids (classes, colors, components outside the list). Simple rules, no LLM |
| `{ check: <name>, manual: true, by: <role> }` | A check outside the automated run (one real case against the original source), signed with `lastro check` and a reference: by the agent once it checked, or by a person |
| `{ check: preview, manual: true, by: client }` | Generates the stage's screenshots and waits for the recorded approval |

### CLI commands for flows

```bash
lastro flow list
lastro flow show calculation
lastro flow add-stage visual --check preview --manual --by client
lastro condition add zoom-150 --env E2E_ZOOM=1.5
```

## Deliveries

A delivery follows a piece of work asked for through its stages: scope, criteria, plan in waves, build, local test, review, merge and production. Whoever works on it sees where it is and what is still missing; the agent moves it along (`lastro dlv`, the `lastro_delivery_*` tools) and the dashboard follows it live.

### Stages and loops

| Stage | Done when | When |
|---|---|---|
| Scope | The five questions are answered: the problem, what is in and out, the rules, how we will know it works, the size | Once |
| Criteria | The delivery has requirements, each approved, each criterion a script | Once |
| Plan in waves | Every requirement is in a wave; wave 1 is built first | Each loop |
| Build | Every requirement is verified | Each loop |
| Local test | Every step of the script passed on the local build | Each loop |
| Review | The review run (`lastro verify --review DLV-…`) passes for every requirement, and the review approves | Each loop |
| Merge | Still verified and approved; with a pull request, also at the commit reviewed, clean, CI green or none, and a person's OK for that head. Moving on delivers the requirements and locks their criteria with their tests | Each loop |
| Production | Every step of the script passed in production | Each loop |

A failed step or a review that asks for changes opens the next loop, from the plan: the requirements involved go back to building and the loop number goes up. `lastro dlv back DLV-… --reason "…"` goes back by hand; from the build on, that is a new loop too. When every step passes in production, the delivery is done.

The test script is the criteria of the delivery's requirements, in order: for each, what to do and what must show. A person follows it and marks each step (`lastro dlv check DLV-… REQ-… AC-1 --pass`, or `--fail --note "…"`); the agent does the same when an automated test checked it (`--via`).

### Critics

A critic is an agent with a clean context, or a person, that reads a stage and says what it finds: still reading, ok, or changes with what to change (`lastro dlv critic DLV-… <critic> --ok`, the tool `lastro_delivery_critique`). Each critic who read a stage holds it until its latest verdict is ok. The line shows how many critics said ok on each stage, and the delivery page lists them with their notes; one that asked for changes and then said ok reads as "came back · ok".

### The pull request and the OK to merge

The agent records the loop's pull request (`lastro dlv pr DLV-… <url> --head <sha>`, the tool `lastro_delivery_pull_request`): its number, its head, whether it merges clean, its CI and how to roll it back, again whenever any of it changes. With a pull request, the merge also needs its head to be the commit the review read, no conflict, CI not red or running, and a person's OK for that head. The OK is given in the dashboard, never by an agent, and holds for that SHA only: a new commit on the pull request needs a new OK.

The merge card shows CAN MERGE when every condition holds, the pull request with its head and the commit reviewed, the conditions one by one, the command that merges it at that head (`gh pr merge … --match-head-commit <sha>`), the one that records the merge, and how to roll it back.

### The check in production, live

The agent starts the automated check in production (`lastro dlv prod start DLV-… --account <test account>`, the tool `lastro_delivery_production`), records each step as its test runs (`lastro dlv check … --via <test>`) and ends it. The delivery page shows where it runs, with ENTER, the test account, the commit, each automated step passed, failed, running or pending, what is left by how long those tests took the last time, and the steps a person walks by hand.

```yaml
app:
  local_url: http://localhost:5173          # OPEN, on the test script, opens the requirement's screen here
  production_url: https://app.example.com   # where the check in production runs, unless the agent names another
```

A path in the requirement's `where` ("Invoices (/invoices)") opens that page; without one, OPEN opens the app's home.

## Packages and the item-by-item report

A package closes when all of its items are in `verified` or beyond, or in `dropped` with a reason. The package report (`lastro report PKG-2R8XW`) shows, for each item, in the requester's order and numbering:

| Column | Content |
|---|---|
| Request | The literal text from the source, with the anchor |
| Status | Current state, in plain terms for the client |
| What was done | The `statement` and a summary of the changes |
| We decided | The decisions with `show_to_client: true`, as statements |
| Where to see it | The `where` field |
| Evidence | Link to the screenshots and the delivery results |

Questions that are still open don't show up as a done item with a caveat: the item stays out of the delivered report and goes into the "awaiting answer" list.
