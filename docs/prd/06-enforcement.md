# 6. Making the agent comply

No tool can guarantee that an external agent obeys a system it can work around. That is why Lastro works on three levels, and only the third is a real guarantee.

| Level | Mechanism | What it holds back |
|---|---|---|
| 1. Guidance | Injected context and generated instructions | The agent knows what is at stake and what the gate will require |
| 2. Control | Agent hooks and MCP server | The agent can't stop with the gate red, can't edit a locked test or the `.lastro/` export |
| 3. External blocking | Git hook, required CI check and branch protection | Nothing reaches the main branch without lastro, with or without an agent |

## Level 1: guidance

`lastro setup claude` (or `codex`, `gemini`, `cursor`) generates and maintains a marked section in `CLAUDE.md`, `AGENTS.md` or `GEMINI.md`:

```markdown
<!-- lastro:start -->
This project uses Lastro. Before implementing, call `lastro_context`.
- Write the tests of a requirement's criteria first; its first `lastro verify` links them, records the red, approves it and starts it.
- Don't assume silently: record it with `lastro_record_decision`. Ask the developer (`lastro_ask`) only what falls outside the scope or is ambiguous.
- Tests run in the dev environment. A check that only staging or production can do goes on its criterion with `lastro req elsewhere`.
- Lastro does the verifying: run `lastro_verify`. Don't say you're done while the gate is red.
- Locked criteria and tests are not edited: add tests, or unlock with your reason when the criterion itself is wrong.
<!-- lastro:end -->
```

The text is short on purpose. The real context comes through the MCP and the session start hook.

## Level 2: control in Claude Code

The Claude Code plugin brings the hooks, the MCP server and the skills together, and `lastro setup claude` writes the `CLAUDE.md` section and says how to install it. With `--without-plugin`, the hooks go in the project's `.claude/settings.json` and the MCP server in `.mcp.json`.

| Hook | What Lastro does |
|---|---|
| **Session start** (also after compaction and after `/clear`) | Injects the active package, the requirements to work on, the glossary, the invariants, the layout contract, recent decisions and a short toolbox of how to work with Lastro. Fixes "it forgot what had been agreed" |
| **Before tool: Edit, Write and similar** | Denies an edit that changes the lines of a sealed test or a locked criterion, with the message: "fix the code, not the test; add new tests instead of changing these". When the criterion itself is wrong, the agent runs `lastro unlock` with its reason, and the audit records it |
| **Before tool: Bash** | Lets every `lastro` command through: none is reserved for a person. Optionally denies `git push` to the main branch while the gate is red |
| **End of response** | Runs `lastro gate --session`. If a requirement in `building` has unverified changes, or if the agent called `lastro_submit` and the gate is red, it blocks the stop and returns what is missing. It doesn't block while a verify is running, when the agent opened a question for the developer, or when it recorded a pause with a reason. It has a limit on consecutive blocks, so the agent doesn't get stuck in a loop |
| **After tool** (edits and shell commands) | Records in the history which files the agent touched, to fill in `touches` and to detect changes outside the declared reach |
| **Prompt sent** and **session end** | Say the agent is at work again, on which machine, and when the session closed: the dashboard shows the projects running now from them, with a heartbeat on the tool calls at most once a minute |

The touched files go to the requirement that agent declared (`lastro req work`, `lastro req start` or `lastro_start`). Each subagent has its own, so a subagent's edit in the front does not land in the backend requirement another agent started. A shell command counts only the files it changed and names, not what another agent changed in the same folder while it ran. When nothing tells which requirement a change is for, it goes to none.

### Why the agent can't "say it passed"

- The gate only accepts evidence that Lastro itself generated, by running the command and reading the JUnit or SARIF output.
- `lastro_verify` over MCP runs the commands. The agent receives the result; it doesn't write the result.
- In CI, the gate doesn't trust stored evidence: it runs all the automatic stages again. The server's evidence is for the dashboard, the report and the PR, not final proof.
- Editing the `.lastro/` export by hand doesn't clear anything: the gate checks the hash of each locked criterion, and `lastro import` goes through the same core services, which record who applied each change.

### Human commands

No action of the workflow is reserved for a person. Any token of the project, an agent's or a person's, can:

- approve a spec;
- confirm, merge or overturn a decision;
- unlock a criterion;
- drop an item from scope;
- record the answer to a question;
- triage an incident;
- mark a source as final;
- sign a manual stage;
- record a preview;
- accept a delivery;
- take a test off a criterion;
- loosen the QA configuration.

These actions:

- are done by the agent by itself when the work needs them, with its reason, with no confirmation in the terminal and no mode to switch (the old `--yes` and `--said` options are accepted and ignored);
- are kept in the audit with who did them, agent or person, and show in the dashboard for the developer to review later;
- in the offline CI gate, which reads `.lastro/`, count like any other change to the export: for what the commit brings.

Only the security of the account stays with whoever is signed in to the browser: creating and revoking tokens, managing members and authorizing a `lastro login`. That is about credentials, not the workflow.

The one thing that waits for the developer is a blocking question (`lastro ask`), opened when something falls outside the scope or is ambiguous, such as a product decision. The developer answers in the conversation and the agent records it with `lastro answer`.

## Level 3: external blocking

- **Git `pre-push` hook** (`lastro setup git`): runs `lastro gate --changed` and blocks the push when a touched requirement isn't verified.
- **CI check** (`lastro gate --ci`): runs all the automatic stages again in a clean environment, checks the locks and publishes the "Lastro gate" check with a table per requirement. With a server, it sends the runs to it; without one, it runs offline with the locked criteria from `.lastro/`. Marked as required in the main branch protection, it prevents the merge.
- **Block in the PR**: CI writes or updates a marked block in the PR description with the requirements, the decisions and the evidence. It serves reviewers and the integrations (see [Integrations](08-integrations.md)).

## Other agents

`lastro setup codex`, `lastro setup gemini` and `lastro setup cursor` write each agent's instructions, MCP server, hooks and Lastro's workflows, and running it again updates only Lastro's part. The hooks call `lastro hook <event> --agent <agent>`, which translates each agent's input and answers into Claude Code's rules: the same guard on sealed tests, the same touched files and the same gate at the end.

| Agent | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| Claude Code | Plugin, or `CLAUDE.md` + `.mcp.json` | Full hooks | Git + CI |
| Codex CLI | `AGENTS.md` + MCP (`.codex/config.toml`) | Session start, prompt, before and after shell and `apply_patch` (each file of the patch counts as an edit), end of turn, end of session | Git + CI |
| Gemini CLI | `GEMINI.md` + MCP + `/lastro:*` commands | Session start, prompt, before and after write, replace and shell, end of turn, end of session | Git + CI |
| Cursor | `AGENTS.md` + MCP (`.cursor/mcp.json`) | Session start, prompt, before write, delete and shell, after each edit and shell, end of turn (with a loop limit), end of session | Git + CI |
| Any other | `AGENTS.md` | None | Git + CI |

Level 3 applies to all of them. Levels 1 and 2 reduce rework; level 3 guarantees the outcome.
