# Lastro plugin for Claude Code

Keeps Claude Code on the requirements:

| Hook | What it does |
|---|---|
| `SessionStart` (start, resume, `/clear`, after compaction) | Puts the active requirements, their criteria, the glossary, invariants, layout contract, recent decisions and open questions back in the context |
| `UserPromptSubmit` | Says the agent is at work again, and on which machine: the dashboard shows the project among what runs now |
| `PreToolUse` | Sends a sign of life (a minute at most) with the machine's memory and load. Refuses edits to the `.lastro/` export and edits that change the sealed lines of a locked criterion's tests. Every `lastro` command goes through: none is reserved for a person |
| `PostToolUse` | Records each file the agent changes on the requirements in building, so their evidence goes stale when those files change |
| `Stop` | While building, a red gate is said in one line and the agent goes on; it holds the turn only when `gate.block_agent_stop` is on or the requirement's delivery is in review or merge. Then, while something the agent can fix holds it, it may not end its turn. It stops while a verify runs, after `lastro_pause`, when only a blocking question for the developer holds things, or after `gate.max_stop_blocks` attempts. Its turn done, the agent shows as waiting for you |
| `SessionEnd` | Takes the session out of what runs now |

It also starts the `lastro` MCP server (`lastro mcp`) and adds the skills `/lastro:start`, `/lastro:intake`, `/lastro:spec`, `/lastro:build`, `/lastro:report` and `/lastro:triage`.

In a folder that is not a Lastro project yet, the session starts with a one-line hint. Say "let's use Lastro" and `/lastro:start` does the rest: `lastro init` creates the project on the server (with the strict test rules) and links the folder, `lastro install-hooks` adds the pre-push gate, the agent sets up the QA commands and brings your documents in as sources.

## Install

```sh
npm install -g @nakyo/lastro                       # the hooks and the MCP server call the lastro CLI
lastro login --url https://lastro.example.com      # authorize this machine in the browser, once
```

Then in Claude Code:

```
/plugin marketplace add srnakyo/lastro
/plugin install lastro@lastro
```

`lastro login` gives the machine an **agent** token for every project of the workspace: it proposes, updates, links tests, verifies, and also approves, unlocks, answers and accepts by itself when the work needs it, each action recorded in the audit for you to review in the dashboard. It asks you only what falls outside the scope or is ambiguous. Tokens, members and authorizing a login stay with you, in the browser. In CI, set `LASTRO_URL` and `LASTRO_TOKEN` (a token from Workspace settings › Access tokens) instead of logging in.

The hooks stay out of the way in a repository without `.lastro/lastro.yml`, and never break a session: if the server cannot be reached, the agent goes on.
