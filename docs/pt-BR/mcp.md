<!-- Gerado por `bun scripts/reference.ts`: não editar à mão. -->

# Referência do MCP

O que o servidor MCP do Lastro oferece a um agente. Ele roda por stdio (`lastro mcp`, com o login da CLI) ou por HTTP em `/api/mcp?project=<key>` com um token de agente (`Authorization: Bearer lst_...`). O `lastro setup <agente>` escreve isso na configuração de cada agente. As descrições são as que o agente lê, em inglês.

## Protocolo

Fala MCP 2026-07-28 (cada pedido diz a versão em `_meta`, e `server/discover` diz o que o servidor oferece) e, para clientes mais antigos, 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05 pelo `initialize`.

## Ferramentas

### `lastro_context`

**Project context** (só lê). Start of every session and after every compaction: active requirements, glossary, invariants, layout contract, recent decisions and open questions.

Sem entrada.

### `lastro_list`

**List requirements** (só lê). List requirements, optionally by status, type or package.

Entrada:

- `status` (string) [captured, specified, approved, building, verified, previewed, delivered, accepted, reopened, dropped]
- `type` (string)
- `package` (string)

O `structuredContent` dela segue um `outputSchema`.

### `lastro_get_requirement`

**Read a requirement** (só lê). One requirement with its quotes, the source passages around them, criteria, tests, decisions, questions and what holds it back.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M

### `lastro_get_source`

**Read a source passage** (só lê). Passages of a source under an anchor, from its latest version.

Entrada:

- `source` (string, obrigatório)
- `anchor` (string, obrigatório)

### `lastro_propose_requirements`

**Propose requirements** (muda o projeto). Propose requirements from a source. Each needs a literal quote with its anchor; they start captured; Lastro approves them once their criteria have tests.

Entrada:

- `requirements` (array, obrigatório)

### `lastro_update_requirement`

**Change a requirement** (muda o projeto, remove ou substitui). Fill or change spec fields. Write criteria as a script: does (what the person or the system does), shows (what must show), checks (screen, rule or data: where it shows, which decides the test). After approval a change is a revision: give its reason (patch.reason); the work goes on, nothing to unlock or approve again.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `patch` (object, obrigatório)

### `lastro_record_decision`

**Record a decision** (muda o projeto). Record an assumption or decision instead of deciding silently. It starts as proposed. When the dev already decided it (in chat, a call, a document), pass madeBy: "person" and sourceRef with where they said it: it is shown as theirs and waits only for them to check the record.

Entrada:

- `code` (string)
- `kind` (string, obrigatório) [assumption, decision, client_answer]
- `text` (string, obrigatório)
- `reason` (string)
- `decidedBy` (string, obrigatório) [client, dev, team]
- `showToClient` (boolean)
- `sourceRef` (string)
- `requirements` (array)
- `madeBy` (string) [agent, person]

### `lastro_ask`

**Ask the developer or the requester** (muda o projeto). Ask the dev or the requester, only what is out of scope or ambiguous (a product decision), never about the process. A blocking question holds back only its requirements.

Entrada:

- `code` (string)
- `text` (string, obrigatório)
- `blocks` (boolean)
- `askedTo` (string, obrigatório) [client, dev, team]
- `askedVia` (string)
- `requirements` (array)

### `lastro_answer`

**Record an answer** (muda o projeto). Record the answer to a question (the dev's in the chat, or the requester's) and release what it blocks.

Entrada:

- `question` (string, obrigatório)
- `answer` (string, obrigatório)
- `source` (string)
- `by` (string) [client, dev, team]

### `lastro_approve`

**Approve a requirement** (muda o projeto, mesmo resultado se repetida). Approve a requirement's spec (nothing locks: criteria lock when it is delivered). A verify does it by itself once every criterion has its tests.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M

### `lastro_unlock`

**Unlock a delivered requirement** (muda o projeto, remove ou substitui). Open a revision of a delivered (merged) requirement, whose criteria and tests were locked when merged. Before delivery nothing is locked: change the requirement directly.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `reason` (string)

### `lastro_decision`

**Confirm or overturn a decision** (muda o projeto, remove ou substitui). Confirm or overturn a decision. Overturning sends what was built on it back to building and holds it until the decision that replaces it is named (replacedBy), where its requirements move.

Entrada:

- `decision` (string, obrigatório)
- `action` (string, obrigatório) [confirm, overturn]
- `reason` (string)
- `replacedBy` (string)

### `lastro_note_elsewhere`

**Note a check outside dev** (muda o projeto, remove ou substitui, mesmo resultado se repetida). Note in one line how the dev checks a criterion outside dev (staging, production, a real device). Its tests still run in dev; the note blocks nothing. note: null removes it.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `criterion` (string, obrigatório)
- `note` (string,null, obrigatório)

### `lastro_link_test`

**Link a test to a criterion** (muda o projeto, mesmo resultado se repetida). Link a test ('file::test name' as in JUnit) to an acceptance criterion. On a delivered (locked) criterion the new test is sealed into the lock.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `criterion` (string, obrigatório)
- `test` (string, obrigatório)

### `lastro_unlink_test`

**Take a test off a criterion** (muda o projeto, remove ou substitui). Take a test off a criterion, as long as the criterion keeps a test (link its replacement first).

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `criterion` (string, obrigatório)
- `test` (string, obrigatório)

### `lastro_mark_preexisting`

**Mark a behavior that already existed** (muda o projeto). Say a criterion's tests check a behavior that already existed, so they cannot fail first: Lastro records it as a proposed decision the dev may overturn and stops asking those tests to fail first. Never break working code to get a red run.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `criterion` (string, obrigatório)
- `reason` (string, obrigatório)

### `lastro_start`

**Start a requirement** (muda o projeto). Start building a requirement before changing code for it: an approved or reopened one, or a specified one that nothing holds (it approves it first). If its tests are missing, it says so: write them and run lastro verify.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M
- `branch` (string)

### `lastro_verify`

**Verify the work** (muda o projeto). Prove a piece of work when it is done (while coding, run the tests directly). Without codes it verifies what changed: every requirement whose code, tests or flow changed since it last ran, verified ones a shared file pulls in included, in one run; with codes, those. Each stage runs once for all; only their own tests run; slow tests (last pass took tests.slow_seconds or more) are left out with their last pass standing unless slow is true; a named verified requirement nothing changed under is not run again unless force is true. Calls of an agent and its subagents made together or while one runs share one run. Available through the `lastro mcp` bridge.

Entrada:

- `code` (string): Requirement code, like REQ-K7Q2M
- `codes` (array)
- `slow` (boolean)
- `force` (boolean)

### `lastro_gate_status`

**What holds the gate** (só lê). What still holds a requirement (or every requirement in building) back from verified.

Entrada:

- `code` (string): Requirement code, like REQ-K7Q2M

O `structuredContent` dela segue um `outputSchema`.

### `lastro_submit`

**Declare a requirement done** (muda o projeto). Declare a requirement done. The answer says what is missing if its gate is red.

Entrada:

- `code` (string, obrigatório): Requirement code, like REQ-K7Q2M

### `lastro_pause`

**Pause with a reason** (muda o projeto, mesmo resultado se repetida). Record why you stop without finishing, so the stop hook lets you stop.

Entrada:

- `reason` (string, obrigatório)

### `lastro_report_incident`

**Report an incident** (muda o projeto). Record a complaint after delivery; triage it with lastro_triage once its cause is known.

Entrada:

- `code` (string)
- `reported` (string, obrigatório)
- `sourceRef` (string)
- `requirement` (string)

### `lastro_put_diagram`

**Draw a system diagram** (muda o projeto, remove ou substitui, mesmo resultado se repetida). Draw or update a diagram of the system you build, in Mermaid: its architecture, a main flow, the data model. Keep them current when the system changes; the dev reads them in the dashboard. Same slug replaces it.

Entrada:

- `slug` (string, obrigatório)
- `title` (string, obrigatório)
- `about`
- `source` (string, obrigatório)

### `lastro_glossary`

**Glossary and invariants** (só lê). Look up domain terms and invariants.

Entrada:

- `term` (string)

### `lastro_deliveries`

**List deliveries** (só lê). The deliveries of the project, open ones first: stage, loop, the wave being built, what the stage still misses.

Entrada:

- `open` (boolean)

### `lastro_delivery`

**Read a delivery** (só lê). One delivery: its stages (done, current, to come, with progress), what is being done now, what is missing, the waves, the test script with its checks, the history.

Entrada:

- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_create`

**Start a delivery** (muda o projeto). Start a delivery for a piece of work asked for: title, the goal in the requester's words, its requirements when known, and the scope answers (problem, scope, rules, trust, size) when known.

Entrada:

- `code` (string)
- `title` (string, obrigatório)
- `goal` (string)
- `requirements` (array)
- `answers` (array)

### `lastro_delivery_answer`

**Answer a scope question** (muda o projeto, remove ou substitui). Answer one of the five scope questions: problem (the problem and its value), scope (in and out), rules (business rules and edge cases), trust (who may do what, what data crosses which boundary), size (how big, what can wait).

Entrada:

- `question` (string, obrigatório) [problem, scope, rules, trust, size]
- `answer` (string, obrigatório)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_items`

**Add or take out requirements** (muda o projeto, remove ou substitui). Add requirements to a delivery or take them out.

Entrada:

- `add` (array)
- `remove` (array)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_plan`

**Plan the waves** (muda o projeto, remove ou substitui). Plan the loop in waves: the requirements of wave 1, then wave 2 (what depends on wave 1), and so on.

Entrada:

- `waves` (array, obrigatório)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_next`

**Move the delivery on** (muda o projeto). Move the delivery on when its stage is done; the answer says what is missing otherwise. After a rejection (a check failed, changes asked) it opens the next loop. At the merge give commit and reference: it delivers the requirements and locks them.

Entrada:

- `commit` (string)
- `reference` (string)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_back`

**Go back a stage** (muda o projeto, remove ou substitui). Go back to an earlier stage, with the reason; from the build on it opens the next loop.

Entrada:

- `reason` (string, obrigatório)
- `to` (string) [scope, requirements, plan, build, local_test, review, merge, production, done]
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_check`

**Check a step of the script** (muda o projeto). Record one step of the test script (local test or production): the criterion passed or failed, with a note, and via the automated test when one checked it.

Entrada:

- `requirement` (string, obrigatório)
- `criterion` (string, obrigatório)
- `passed` (boolean, obrigatório)
- `note` (string)
- `via` (string)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_critique`

**Record a critic's reading** (muda o projeto). What a critic (an agent with a clean context that read the stage, or a person) says of a stage: running while it reads, ok, or changes with what to change. Until it says ok, it holds the stage.

Entrada:

- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M
- `critic` (string, obrigatório): Who critiques, like scope-critic
- `verdict` (string, obrigatório) [running, ok, changes]
- `note` (string)
- `stage` (string): The stage it read; the current one when not given [scope, requirements, plan, build, local_test, review, merge, production, done]

### `lastro_delivery_pull_request`

**Record the pull request** (muda o projeto). The pull request of this loop: its address and number, its head SHA, its base, whether it merges clean, its CI, and how to roll it back. Send it again when any of it changes. With a pull request the merge needs it at the commit reviewed, clean, CI not red or running, and a person's OK for that head (given in the dashboard).

Entrada:

- `url` (string, obrigatório)
- `number` (integer)
- `head` (string, obrigatório)
- `base` (string)
- `mergeable` (string) [clean, conflict, unknown]
- `ci` (string) [passed, failed, pending, none]
- `rollback` (string)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

### `lastro_delivery_production`

**Check in production** (muda o projeto). The automated check in production: start it (where, the test account, the commit, the steps it runs) and end it. Each step's result is recorded with lastro_delivery_check, via the test that ran it.

Entrada:

- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M
- `action` (string, obrigatório) [start, end]
- `url` (string): Where it runs; the project's production address when not given
- `account` (string): The test account it signs in with (its name, never its password)
- `commit` (string): The commit live in production
- `auto` (array): The steps it runs; every step with a test when not given

### `lastro_delivery_verdict`

**Record the review's verdict** (muda o projeto). The review's verdict on this loop (after lastro verify --review DLV-…): approved, or changes asked with what to change.

Entrada:

- `approved` (boolean, obrigatório)
- `note` (string)
- `commit` (string)
- `delivery` (string, obrigatório): Delivery code, like DLV-K7Q2M

## Recursos

O que um agente lê sem chamar ferramenta, e anexa a um prompt. Além destes, cada requisito (`lastro://requirements/<code>`) e cada entrega aberta (`lastro://deliveries/<code>`) aparecem na lista.

- `lastro://context`: **Project context**. Active requirements, glossary, invariants, layout contract, recent decisions and open questions: what lastro_context answers.
- `lastro://requirements`: **Requirements**. Every requirement with its status, type and what holds it back.
- `lastro://deliveries`: **Deliveries**. The deliveries, open ones first: stage, loop and the wave being built.
- `lastro://glossary`: **Glossary**. The project's domain terms and invariants.

### Modelos

- `lastro://requirements/{code}`: **A requirement**. One requirement: quotes, fields, criteria with their tests, decisions, questions and what holds it back.
- `lastro://deliveries/{code}`: **A delivery**. One delivery: its stages, the waves, the test script, critics, the merge and production.

## Prompts

Os fluxos do Lastro, os mesmos que o plugin do Claude Code tem como skills e que o `lastro setup` escreve para cada agente.

### `start`

**Start: this repository under Lastro**. Put this repository under Lastro. Use when the person says to use Lastro here ("let's use Lastro", "vamos usar o Lastro", "set up Lastro", "put this project in Lastro"), or when a Lastro command says the folder is not linked to a project.

- Argumento `key`: The project key, when it should not come from the folder name

### `intake`

**Intake: from the requester's material to requirements**. Turn material a requester sent (brief, document, chat export, audio, call notes) into Lastro requirements with literal quotes. Use when the developer brings new or changed material from a client or product owner.

- Argumento `material`: The file or the material to bring in

### `spec`

**Spec: ready for approval**. Complete or fix the spec of Lastro requirements so they can be approved - required fields, criteria with the requester's numbers, tests linked to criteria. Use when requirements are captured or specified and the developer wants them ready for approval.

### `build`

**Build: the feature first, a test per criterion proves it**. Build what the developer asked for, with Lastro proving each requirement - write the code and one lean test per criterion, run lastro_verify, fix what holds it. Use when the developer asks to implement, build or fix a feature or a requirement.

- Argumento `work`: What to build: a requirement code (REQ-…), a delivery (DLV-…) or what the developer asked for

### `report`

**Report**. Report project status from Lastro - what is pending and why, what was verified, and the delivery report for the requester. Use when the developer asks what is left, for a status update, or for a report to send to the client.

- Argumento `audience`: Who the report is for: the developer or the requester

### `triage`

**Triage a complaint**. Record and pre-triage a complaint after delivery in Lastro - find the requirement, compare with the quote and the evidence, and propose the cause. Use when the developer forwards a bug report, complaint or change request from the requester.

- Argumento `complaint`: The complaint, in the requester's words, and where it came from
