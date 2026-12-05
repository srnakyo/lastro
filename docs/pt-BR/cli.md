<!-- Gerado por `bun scripts/reference.ts`: não editar à mão. -->

# Referência da CLI

Todos os comandos do `lastro`, como `lastro <comando> --help` mostra. Instale com `npm install -g @nakyo/lastro` (Node.js 20 ou mais novo). As descrições vêm da própria CLI, em inglês.

## Opções globais

- `-V, --version`: output the version number
- `--json`: answer with one JSON value on stdout, for scripts and agents; an error is {"error": {message, code, exit}}

## Códigos de saída

Todo comando termina com um destes, para um script ou um agente saber o que aconteceu sem ler o texto.

| Código | Nome | Significado |
|---|---|---|
| 0 | `OK` | feito: o comando fez o que diz, e um verify ou um gate passou |
| 1 | `FAILED` | a resposta é não ou o trabalho falhou: verify ou gate vermelho, problemas que o doctor achou, aprovação recusada, testes que passam no código antigo |
| 2 | `USAGE` | o comando foi usado errado: comando ou opção desconhecida, argumento faltando |
| 3 | `REFUSED` | o servidor recusou o pedido ou falhou; o code do erro diz por quê (NOT_FOUND, CONFLICT, VALIDATION, FORBIDDEN...) |
| 4 | `OFFLINE` | o servidor não respondeu: está fora do ar ou inalcançável |
| 5 | `NOT_SET_UP` | falta configurar aqui: sem login (lastro login), sem .lastro/ (lastro init) ou sem vínculo (lastro link) |

## Comandos

### `lastro login`

connect this machine to a Lastro server: authorize it in the browser, once for every project

Uso: `lastro login [options]`

Opções:

- `--url <url>`: Lastro server (default: the last one, or http://localhost:4317)
- `--token <token>`: a token created by hand in Settings, for CI or a machine without a browser
- `--no-browser`: print the authorization link without opening the browser

### `lastro link`

link this repository to a project on the server

Uso: `lastro link [options] <key>`

Argumentos:

- `<key>`: project key

### `lastro init`

create the project on the server and write the first .lastro/ export at the repository root (a repository that has its .lastro/ already: create its project here from it)

Uso: `lastro init [options] [key]`

Argumentos:

- `[key]`: project key: lowercase letters, digits and hyphens (default: the folder name)

Opções:

- `--name <name>`: project name

### `lastro import`

load this repository's .lastro/ into the server: it shows what changes, then applies it

Uso: `lastro import [options]`

Opções:

- `--dry-run`: only show what would change

### `lastro export`

write the project as it is on the server into .lastro/ (a lastro.yml changed here and not imported is kept)

Uso: `lastro export [options]`

Opções:

- `--config`: write the server's lastro.yml over the one here, even if it differs

### `lastro pending`

what has not reached verified, grouped by what it waits on

Uso: `lastro pending [options] [package]`

Argumentos:

- `[package]`: only this package, like PKG-2R8XW

### `lastro ask`

open a question

Uso: `lastro ask [options] <text>`

Argumentos:

- `<text>`

Opções:

- `--about <codes>`: requirement codes, comma separated (padrão ``)
- `--to <role>`: client, dev or team (padrão `client`)
- `--blocks`: hold the requirements back until answered

### `lastro decide`

record a decision or assumption

Uso: `lastro decide [options] <text>`

Argumentos:

- `<text>`

Opções:

- `--reason <reason>`
- `--about <codes>`: requirement codes, comma separated (padrão ``)
- `--kind <kind>`: assumption, decision or client_answer (padrão `decision`)
- `--said-by-person <where>`: the person already decided this; where they said it (message, call, document)

### `lastro req`

requirements

Uso: `lastro req [options] [command]`

### `lastro req work`

say which requirement you are working on: the files you change count for it; it suggests the tests still missing

Uso: `lastro req work [options] <code>`

Argumentos:

- `<code>`

### `lastro req update`

change a requirement's spec from a JSON or YAML patch (criteria as does/shows/checks); after approval it is a revision, with the reason

Uso: `lastro req update [options] <code> <file>`

Argumentos:

- `<code>`
- `<file>`: the patch, or - for stdin

Opções:

- `--reason <reason>`: why it changes (after approval each change is a revision kept with it)

### `lastro req elsewhere`

note in one line how the dev checks a criterion outside dev (staging, production, a real device); its tests still run in dev, and the note blocks nothing

Uso: `lastro req elsewhere [options] <code> <criterion> [note]`

Argumentos:

- `<code>`
- `<criterion>`
- `[note]`: the check, e.g. "staging: 30M messages in 10 minutes, commit p95 under 50 ms"

Opções:

- `--clear`: remove the note

### `lastro req list`

the requirements, with their status and type

Uso: `lastro req list [options]`

Opções:

- `--status <status>`: only this status

### `lastro req show`

one requirement in full, as JSON

Uso: `lastro req show [options] <code>`

Argumentos:

- `<code>`

### `lastro req start`

start building a requirement: the files you change now count for it

Uso: `lastro req start [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--branch <branch>`

### `lastro req unlink-test`

take a test off a criterion, replaced by another (link the new one first)

Uso: `lastro req unlink-test [options] <code> <criterion> <test>`

Argumentos:

- `<code>`
- `<criterion>`
- `<test>`: file::test name

### `lastro req touches`

list the files a requirement touches, or replace them with --set (its coverage is measured on these)

Uso: `lastro req touches [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--set <files...>`: the files that are really this requirement's

### `lastro req prove`

run a requirement's tests without the code they check: failing there is their red (by default, its own source files as they were when it started)

Uso: `lastro req prove [options] <code> [criterion]`

Argumentos:

- `<code>`
- `[criterion]`: only this criterion (default: every criterion of the requirement)

Opções:

- `--at <commit>`: a commit from before that code (with --without: where the taken-out files come back from)
- `--without <files...>`: on this commit, take these files of the behavior out (back to --at, or deleted)

### `lastro req existing`

say a criterion's tests check a behavior that already existed, so they cannot fail first

Uso: `lastro req existing [options] <code> <criterion>`

Argumentos:

- `<code>`
- `<criterion>`

Opções:

- `--reason <text>`: why: where the behavior already was (obrigatória)

### `lastro req link-test`

link a test to a criterion

Uso: `lastro req link-test [options] <code> <criterion> <test>`

Argumentos:

- `<code>`
- `<criterion>`
- `<test>`: file::test name

### `lastro dlv`

deliveries: scope, requirements, plan in waves, build, local test, review, merge, production; loop by loop

Uso: `lastro dlv [options] [command]`

### `lastro dlv list`

the open deliveries, or every one with --all

Uso: `lastro dlv list [options]`

Opções:

- `--all`: closed ones too

### `lastro dlv new`

start a delivery for a piece of work asked for

Uso: `lastro dlv new [options] <title>`

Argumentos:

- `<title>`

Opções:

- `--goal <text>`: the problem and its value, in the requester's words
- `--req <codes...>`: its requirements, when known

### `lastro dlv show`

where a delivery is: the stages, now, what is missing, the waves

Uso: `lastro dlv show [options] <code>`

Argumentos:

- `<code>`

### `lastro dlv script`

the test script: each criterion as a step (do, must show), with its checks

Uso: `lastro dlv script [options] <code>`

Argumentos:

- `<code>`

### `lastro dlv answer`

answer a scope question: problem, scope, rules, trust or size

Uso: `lastro dlv answer [options] <code> <question> <answer>`

Argumentos:

- `<code>`
- `<question>`
- `<answer>`

### `lastro dlv add`

add requirements to a delivery

Uso: `lastro dlv add [options] <code> <requirements...>`

Argumentos:

- `<code>`
- `<requirements...>`

### `lastro dlv remove`

take requirements out of a delivery

Uso: `lastro dlv remove [options] <code> <requirements...>`

Argumentos:

- `<code>`
- `<requirements...>`

### `lastro dlv plan`

plan the loop in waves, each a comma-separated list: lastro dlv plan DLV-X REQ-A,REQ-B REQ-C

Uso: `lastro dlv plan [options] <code> <waves...>`

Argumentos:

- `<code>`
- `<waves...>`

### `lastro dlv next`

move on when the stage is done (after a rejection: the next loop); at the merge, say where

Uso: `lastro dlv next [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--commit <sha>`: the merge commit
- `--ref <reference>`: the pull request or where it was merged

### `lastro dlv back`

go back to an earlier stage (from the build on: the next loop)

Uso: `lastro dlv back [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--reason <reason>` (obrigatória)
- `--to <stage>`

### `lastro dlv check`

record a step of the test script (local test or production): lastro dlv check DLV-X REQ-A AC-1 --pass

Uso: `lastro dlv check [options] <code> [requirement] [criterion]`

Argumentos:

- `<code>`
- `[requirement]`
- `[criterion]`

Opções:

- `--pass`
- `--fail`
- `--all`: every step passed
- `--note <text>`
- `--via <how>`: the automated test that checked it

### `lastro dlv verdict`

the review's verdict on this loop (after lastro verify --review DLV-…)

Uso: `lastro dlv verdict [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--approve`
- `--changes`: changes asked: moving on opens the next loop
- `--note <text>`
- `--commit <sha>`: the commit reviewed

### `lastro dlv critic`

what a critic with a clean context said of a stage; until it says ok, it holds the stage

Uso: `lastro dlv critic [options] <code> <critic>`

Argumentos:

- `<code>`
- `<critic>`

Opções:

- `--running`: it is reading
- `--ok`
- `--changes`: it asks for changes
- `--note <text>`
- `--stage <stage>`: the stage it read (the current one by default)

### `lastro dlv pr`

the pull request of this loop; send it again when its head, CI or conflicts change

Uso: `lastro dlv pr [options] <code> <url>`

Argumentos:

- `<code>`
- `<url>`

Opções:

- `--head <sha>`: its head commit (obrigatória)
- `--number <n>`
- `--base <branch>`
- `--mergeable <state>`: clean, conflict or unknown (padrão `unknown`)
- `--ci <state>`: passed, failed, pending or none (padrão `none`)
- `--rollback <text>`: how to undo it

### `lastro dlv prod`

the automated check in production: start it, record each step with lastro dlv check --via, end it

Uso: `lastro dlv prod [options] [command]`

### `lastro dlv prod start`

start the automated check in production

Uso: `lastro dlv prod start [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--url <url>`: where it runs (the project's production address by default)
- `--account <name>`: the test account it signs in with
- `--commit <sha>`
- `--step <steps...>`: the steps it runs, as REQ-X:AC-1 (every step with a test by default)

### `lastro dlv prod end`

end the automated check in production

Uso: `lastro dlv prod end [options] <code>`

Argumentos:

- `<code>`

### `lastro verify`

prove what changed: with no code, every requirement whose code or tests changed since it last ran, in one run; or the requirements named

Uso: `lastro verify [options] [codes...]`

Argumentos:

- `[codes...]`: requirements to verify together (none: what changed); each stage runs once for all of them

Opções:

- `--all`: every active requirement, changed or not (before a delivery)
- `--no-retry`: do not verify again, one at a time, what failed in a batch
- `--slow`: run the slow tests too (tests.slow_seconds); CI always does
- `--force`: run requirements again even when nothing they are bound to changed since they last passed
- `--coverage`: measure coverage (tests.strict and CI always do)
- `--review`: a review run, before a merge: each command's review form (the whole project), review-only commands, slow tests, coverage; of a delivery (DLV-…) or every active requirement

### `lastro gate`

fail when anything in building is not verified or verified evidence went stale (for CI and hooks)

Uso: `lastro gate [options]`

Opções:

- `--markdown`: print a Markdown summary (for a CI job summary or a PR comment)
- `--ci`: no server: read the locked criteria from .lastro/ and run the stages here
- `--pre-push`: the git pre-push hook: reads the pushed refs on stdin; red blocks only a push to a merge branch
- `--warn`: say what is red, but do not fail

### `lastro runs`

the latest runs of the project: when, the commit, the status, how many tests failed

Uso: `lastro runs [options]`

Opções:

- `--limit <n>`: how many (padrão `10`)

### `lastro run`

one run: its stages and the tests that failed, with their message (latest for the last run)

Uso: `lastro run [options] <id>`

Argumentos:

- `<id>`: a run id, its first characters, or latest

Opções:

- `--all`: every test, not only the failing ones

### `lastro mcp`

MCP server over stdio for Claude Code and other agents (use an agent token)

Uso: `lastro mcp [options]`

### `lastro intake`

send material (DOCX, PDF, chat export, audio, video, image, Markdown) as a source or a new version of one

Uso: `lastro intake [options] <file>`

Argumentos:

- `<file>`

Opções:

- `--from <role>`: client, dev or team (padrão `client`)
- `--version-of <source>`: make it a new version of this source

### `lastro docs`

project documentation generated from the server data

Uso: `lastro docs [options] [command]`

### `lastro docs build`

generate the documents on the server, from this commit, and write them here

Uso: `lastro docs build [options]`

Opções:

- `--out <dir>`: where to write them, relative to the repository (padrão `docs/lastro`)
- `--lang <lang>`: en or pt-BR (default: the project's language)
- `--format <formats>`: comma separated: md, html, pdf (padrão `md`)

### `lastro report`

the item-by-item report of a package for the requester, in Markdown

Uso: `lastro report [options] <package>`

Argumentos:

- `<package>`: like PKG-2R8XW

Opções:

- `--out <file>`: write it to a file instead of printing it
- `--lang <lang>`: en or pt-BR

### `lastro diagram`

diagrams of the system you build (architecture, main flows, data model), in Mermaid: the dev reads them in the dashboard

Uso: `lastro diagram [options] [command]`

### `lastro diagram put`

create or replace a diagram; keep it current when the system changes

Uso: `lastro diagram put [options] <slug>`

Argumentos:

- `<slug>`: its name: lowercase letters, digits and hyphens, like architecture or send-flow

Opções:

- `--title <title>`: what it is, in a few words (obrigatória)
- `--file <path>`: the Mermaid source (flowchart, sequenceDiagram, erDiagram…), or - to read it from standard input (obrigatória)
- `--about <text>`: one or two lines: what it shows and when to read it

### `lastro diagram list`

the diagrams of the system

Uso: `lastro diagram list [options]`

### `lastro diagram rm`

remove a diagram

Uso: `lastro diagram rm [options] <slug>`

Argumentos:

- `<slug>`

### `lastro doctor`

check every .lastro/ file against its schema, and that lastro.yml holds no secret

Uso: `lastro doctor [options]`

### `lastro hook`

run an agent's hook (session-start, pre-tool-use, post-tool-use, stop, prompt-submit, session-end); reads the hook JSON on stdin. lastro setup writes them

Uso: `lastro hook [options] <event>`

Argumentos:

- `<event>`

Opções:

- `--agent <agent>`: the agent that runs it, for its input and answers (padrão `claude`)

### `lastro pause`

record why the agent stops without finishing, so the stop hook lets it stop

Uso: `lastro pause [options] <reason>`

Argumentos:

- `<reason>`

### `lastro install-hooks`

install the git pre-push hook that runs lastro gate (the same as lastro setup git)

Uso: `lastro install-hooks [options]`

### `lastro status`

one line per requirement in building: green or what is missing

Uso: `lastro status [options]`

### `lastro setup`

connect an agent (claude, codex, gemini, cursor) or git and GitHub to Lastro in this repository

Uso: `lastro setup [options] <target>`

Argumentos:

- `<target>`: what to set up (claude, codex, gemini, cursor, git, github)

Opções:

- `--without-plugin`: claude: write the hooks in .claude/settings.json and the server in .mcp.json instead of using the plugin

### `lastro approve`

approve a requirement, or every requirement of a package (nothing locks: criteria lock when delivered)

Uso: `lastro approve [options] <REQ-or-PKG>`

Argumentos:

- `<REQ-or-PKG>`

### `lastro accept`

record the requester's acceptance of a delivered requirement

Uso: `lastro accept [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--ref <reference>`: where it was accepted (obrigatória)

### `lastro unlock`

open a revision of a delivered requirement, whose criteria and tests locked when merged (before delivery nothing is locked)

Uso: `lastro unlock [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--reason <reason>`: why it changes

### `lastro drop`

drop a requirement, with the reason

Uso: `lastro drop [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--reason <reason>` (obrigatória)

### `lastro answer`

record the answer to a question (the dev's or the requester's) and release what it blocks

Uso: `lastro answer [options] <question> <answer>`

Argumentos:

- `<question>`
- `<answer>`

Opções:

- `--source <reference>`: where the answer came from: the chat, a message, a call
- `--by <role>`: client, dev or team (padrão `client`)

### `lastro decision`

confirm, merge or overturn a decision

Uso: `lastro decision [options] [command]`

### `lastro decision confirm`

Uso: `lastro decision confirm [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--mine`: the dev made this decision, not the agent

### `lastro decision merge`

Uso: `lastro decision merge [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--into <code>`: the decision it repeats (obrigatória)

### `lastro decision overturn`

overturn a decision; what was built on it is rebuilt on the one that replaces it (--by)

Uso: `lastro decision overturn [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--reason <reason>` (obrigatória)
- `--by <code>`: the decision that replaces it: its requirements move there, and they are no longer held

### `lastro incident`

incidents after delivery

Uso: `lastro incident [options] [command]`

### `lastro incident report`

Uso: `lastro incident report [options] <text>`

Argumentos:

- `<text>`

Opções:

- `--about <code>`
- `--source <reference>`

### `lastro incident triage`

Uso: `lastro incident triage [options] <code>`

Argumentos:

- `<code>`

Opções:

- `--triage <triage>`: bug, config, missing_data, usage, improvement, not_a_defect (obrigatória)
- `--cause <cause>`: spec_gap, implementation, regression, client_change, environment (obrigatória)
- `--billing <billing>`: fix, courtesy, quote (obrigatória)
- `--regression-test <ref>`: file::test name, required for a bug

### `lastro source`

sources of the requester's material

Uso: `lastro source [options] [command]`

### `lastro source final`

Uso: `lastro source final [options] <code>`

Argumentos:

- `<code>`

### `lastro check`

sign a manual stage (a preview, a reconciliation) after checking it, with where it was checked

Uso: `lastro check [options] <code> <stage>`

Argumentos:

- `<code>`
- `<stage>`

Opções:

- `--pass`
- `--fail`
- `--ref <reference>` (obrigatória)
- `--condition <condition>`
- `--by <who>`

### `lastro autostart`

tell the CLI how to start the Lastro server this machine runs: found down, it is started again (the session start starts it, a command waits for it)

Uso: `lastro autostart [options] [command]`

Argumentos:

- `[command]`: the command that starts it, e.g. "bun run start"

Opções:

- `--cwd <dir>`: where the command runs (default: here)
- `--off`: forget it: a server found down is only reported

### `lastro sync`

send the runs a verify kept while the server was down

Uso: `lastro sync [options]`
