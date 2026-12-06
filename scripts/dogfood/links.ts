/** Which real tests check each acceptance criterion of Lastro's own requirements (file::test name, as JUnit reports them). */
const u = (file: string, name: string) => `tests/unit/${file}.test.ts::${name}`;
const i = (file: string, name: string) => `tests/integration/${file}.test.ts::${name}`;
const e = (file: string, name: string) => `tests/e2e/${file}.spec.ts::${name}`;

export const LINKS: Record<string, Record<string, string[]>> = {
  "REQ-0C4N1": {
    "AC-1": [i("cli", "creates the project and the whole .lastro/ export, then says it is already initialized without changing anything")],
    "AC-2": [i("cli", "creates the project and the whole .lastro/ export, then says it is already initialized without changing anything")],
  },
  "REQ-1F7QA": {
    "AC-1": [i("cli", "names the file, the field and the allowed values of an invalid status, and exits 1")],
    "AC-2": [u("export-schemas", "are one per export file and match the contracts"), u("export-schemas", "accept every example file of the PRD")],
  },
  "REQ-2K9DM": { "AC-1": [u("codes", "generates Crockford base32 codes that the schema accepts"), u("codes", "gives up after repeated collisions"), u("codes", "are INV-XXXXX like every other entity, and older INV-1 codes stay valid"), i("ids", "gives a requirement taken from 'item 14' a random ID and keeps 'item 14' as its source label")] },
  "REQ-3M5TX": {
    "AC-1": [i("cli", "lists the missing fields by name, grouped by reason (REQ-3M5TX, REQ-7V6KE)"), u("lifecycle", "lists the required fields that are missing")],
    "AC-2": [i("requirements", "becomes specified when every required field and quote is in place")],
  },
  "REQ-4P8WB": {
    "AC-1": [u("text", "rejects a quote with one word changed and points at the closest passage"), i("requirements", "stays captured with an invented quote or a missing field, and says why")],
    "AC-2": [u("text", "finds a quote under a section anchor, ignoring emphasis, code marks and line breaks"), i("requirements", "becomes specified when every required field and quote is in place")],
    "AC-3": [u("text", "accepts a quote in the third paragraph of a section anchor and points at /p3"), i("requirements", "goes back to captured when a new source version drops the quoted text")],
  },
  "REQ-5R2HC": {
    "AC-1": [i("cli", "approves the package's requirements except the one held by a blocking question, naming the question")],
    "AC-2": [i("decisions", "records an answer with its source as a client_answer decision and closes the question")],
  },
  "REQ-6T3JD": { "AC-1": [i("decisions", "records agent assumptions as proposed and reopens what was built on an overturned one"), i("decisions", "holds what was built on it until the replacement is named, then moves its requirements there")] },
  "REQ-7V6KE": { "AC-1": [i("cli", "lists the missing fields by name, grouped by reason (REQ-3M5TX, REQ-7V6KE)"), u("lifecycle", "pending is only what has not reached verified")] },
  "REQ-8X1MF": {
    "AC-1": [i("runs", "stores each condition's run with its env and result"), u("runner", "runs each command once per condition, with the condition's env, and reads its report")],
    "AC-2": [u("runner", "fails a condition whose setup fails, keeps its output, and still runs the other condition (REQ-8X1MF)")],
  },
  "REQ-9Z4NG": {
    "AC-1": [u("runner", "reads Vitest, Jest, Playwright, pytest and PHPUnit reports as file::test name"), i("escaped-refs", "is read, linked and repaired as the name written in the test file")],
    "AC-2": [u("runner", "fails a stage with SARIF errors and keeps file, line and rule of each"), u("runner", "fails a stage on 2 SARIF errors and still counts its 5 warnings (REQ-9Z4NG)")],
  },
  "REQ-A2C7H": {
    "AC-1": [i("cli", "exits 1 and lists a linked test that has not run under what the agent can fix (REQ-A2C7H)")],
    "AC-2": [i("runs", "holds a manual stage until it is signed, by the agent after checking it as by a person"), i("runs", "asks the dev only a blocking question: everything else is the agent's to fix")],
    "AC-3": [i("cli", "runs offline from the export with --ci and checks the locked criteria and the test levels (REQ-A2C7H AC-3)")],
  },
  "REQ-B5D8J": {
    "AC-1": [i("runs", "names the stale evidence with exactly that reason"), i("verify-flow", "runs the project's command, records the evidence and makes it stale when a touched file changes")],
    "AC-2": [u("runner", "keeps the fingerprint when only files outside the touched ones change")],
    "AC-3": [i("regressions", "takes that requirement back to building, even in another requirement's run, with the test and the run as the reason"), i("regressions", "takes nothing back for a skipped test, nor for a proof run"), i("regressions", "keeps the gate on its latest real result, passed on an earlier commit")],
  },
  "REQ-C8E1K": { "AC-1": [i("runs", "fails naming a locked test whose file changed after it was sealed, until it is unlocked"), i("cli", "runs offline from the export with --ci and checks the locked criteria and the test levels (REQ-A2C7H AC-3)")] },
  "REQ-D1F4M": { "AC-1": [i("docs", "lists a package's items in the requester's order, and an item with an open question only under 'Awaiting answer' (REQ-D1F4M)")] },
  "REQ-C0V3R": {
    "AC-1": [i("coverage-memory", "keeps a shared file covered by what an earlier run measured, and measures it again once it changes"), u("coverage-memory", "counts a function an earlier run ran, while the file's content stays the same"), u("coverage-memory", "keeps a file the run did not report, while it is unchanged, and drops it once it changes"), u("coverage-memory", "joins totals only when a report lists no function names or lines")],
    "AC-2": [u("coverage-memory", "forgets a file's coverage once its content changes"), u("coverage-memory", "keeps a file the run did not report, while it is unchanged, and drops it once it changes"), i("coverage-memory", "keeps a shared file covered by what an earlier run measured, and measures it again once it changes")],
  },
  "REQ-D1AGR": {
    "AC-1": [i("system-diagrams", "are created and replaced by slug, listed in order, removed, and each change is in the audit"), u("system-diagram-schema", "takes a slug of lowercase letters, digits and hyphens, a title and a Mermaid source, and refuses the rest")],
    "AC-2": [i("system-diagrams", "go through export and import, and are in the agent's context"), i("system-diagrams", "are drawn from the CLI, from a file, written to .lastro/diagrams by lastro export, and removed"), i("api-methods", "accepts every HTTP method the API answers, so no call falls through to a page"), i("system-diagrams", "refuses a Mermaid source that does not parse, with the line, through the API")],
  },
  "REQ-F4STV": {
    "AC-1": [i("fast-verify", "says which test command runs every test of the project on each verify"), u("fast-runner", "names the test commands that run more than the requirement's tests")],
    "AC-2": [i("fast-verify", "runs only the requirement's tests, leaves out a slow one that passed (its pass stands), and does not run again what did not change"), u("fast-runner", "leaves the slow tests out of the command and reports them skipped, so their last pass stands"), u("fast-runner", "does not run the command when every test it would run is slow, and still reports them"), u("stage-for", "keeps, from a command that picked the tests of several requirements, only each one's own results (REQ-F4STV)"), i("example-project", "goes from a clone to a green gate: init creates its project from its .lastro/, verify proves both requirements")],
    "AC-3": [i("fast-verify", "runs only the requirement's tests, leaves out a slow one that passed (its pass stands), and does not run again what did not change")],
    "AC-4": [u("fast-runner", "checks no coverage when the run did not measure it")],
    "AC-5": [u("verify-queue", "run once for every requirement asked in the same burst, then once more for those asked while it ran"), u("verify-queue", "adds what changed to the requirements named when one call names nothing, and runs each call alone when the batch fails as a whole"), u("verify-queue", "answers each call with its own requirements and names the others that ran with them")],
    "AC-6": [i("fast-verify", "with no code, verifies what changed since it last ran, and nothing when nothing changed")],
  },
  "REQ-T0CH4": {
    "AC-1": [u("changed-files", "are those it names whose content changed while it ran, not what another agent changed meanwhile"), u("changed-files", "finds a file by its path from the repository, from the command's folder, absolute, or a tail of it")],
    "AC-2": [u("changed-files", "is the one it declared, by the CLI or lastro_start, and nothing else"), u("changed-files", "is kept per agent: a subagent's does not move another's, and the main agent falls back to the repository's")],
    "AC-3": [i("agent-unblocked", "go only to the requirement the agent names, and to none when several are in building and nothing tells")],
  },
  "REQ-R3TRY": {
    "AC-1": [i("cli-runs", "shows the failing test with its message, verifies the failed requirement again alone, and passes"), u("verify-report", "lists each failing test once, with its message on one line, and caps the list"), u("verify-report", "reads the line breaks bun writes as character references, and shows what was expected next to the assertion")],
    "AC-2": [i("cli-runs", "lists the runs and shows a run's failing tests with their message")],
  },
  "REQ-T3D5V": {
    "AC-1": [i("elsewhere", "is the dev's: it blocks nothing, keeps the lock and the status, and is in the audit"), i("elsewhere", "goes through export and import, and a changed note reopens nothing")],
    "AC-2": [i("elsewhere", "is noted from the CLI, and `lastro req work` suggests the tests still missing"), u("test-suggestions", "suggests one line per criterion without a test, at a level its type still asks, with a name that links it"), u("test-suggestions", "names the level a type asks that no test covers yet, and nothing once every criterion and level is covered"), u("test-suggestions", "falls back to a unit test for a type that asks no level")],
    "AC-3": [i("autonomy", "lists a test that never failed first as a suggestion, and the gate passes"), i("coverage-memory", "passes the stage and lists what is missing as suggestions"), u("lifecycle", "only suggests the test levels when the project is not strict: a test per criterion is enough to approve")],
    "AC-4": [u("hooks", "is only the requirement it is working on, not every red gate in the project")],
  },
  "REQ-E4G7N": {
    "AC-1": [i("agent-does-it", "lets the agent record the dev's answer by itself, recorded as the agent's in the audit"), i("api", "lets an agent create, unlock and approve requirements"), i("lifecycle", "lets the agent approve and mark a source final, as a person can"), i("api", "initializes and lists the tools, approving, unlocking and answering included"), i("agent-setup", "sets up the commands and the flow of a type, and turning a rule off is named in the audit"), i("agent-unblocked", "lets the agent take off a test once another covers the criterion, sealed again, one that passed included"), u("lifecycle", "lets the agent and a person move the same edges; only Lastro moves what the evidence decides"), i("lifecycle", "starts a specified requirement nothing holds, approving it first, and says what holds one that cannot start")],
    "AC-2": [i("agent-does-it", "accepts --said and --yes from older prompts and ignores them, without showing them in the help"), i("cli", "run with no terminal and nothing to confirm, from the agent's token as from a person's"), u("hooks", "lets every shell command through: no workflow command is a person's")],
    "AC-3": [i("tokens", "is refused to an agent"), i("cli-login", "refuses a wrong secret, an agent answering, and an answer after 10 minutes")],
  },

  "REQ-F7H2Q": {
    "AC-1": [i("projects", "has a projectId on every project-scoped table, filled on rows created through nested writes"), i("projects", "reports no pending migration")],
    "AC-2": [i("projects", "never lets the audit log be edited or deleted")],
  },
  "REQ-G2J5R": {
    "AC-1": [i("cli", "fails on a literal token or database URL with credentials in lastro.yml")],
    "AC-2": [u("text", "removes the password of a connection URL, tokens and password settings from a message")],
    "AC-3": [i("api", "stores only the visible prefix and a SHA-256 hash; the token authenticates and any other value does not")],
  },
  "REQ-H5K8S": {
    "AC-1": [i("export", "writes byte-identical files when nothing changed, and this repository's .lastro/ survives import and export unchanged")],
    "AC-2": [i("export", "writes byte-identical files when nothing changed, and this repository's .lastro/ survives import and export unchanged")],
    "AC-3": [i("snapshot", "applies an approval the snapshot brings, from the agent's import as from a person's")],
  },
  "REQ-J8M1T": {
    "AC-1": [e("dashboard", "signing in from a project URL returns to that URL (REQ-J8M1T)")],
    "AC-2": [e("dashboard", "the project switcher moves between projects and keeps the page")],
    "AC-3": [e("dashboard", "a project outside the person's workspaces answers as not found (REQ-J8M1T)")],
  },
  "REQ-K1P4V": { "AC-1": [u("highlight", "marks the quote inside the passage, across emphasis and line breaks"), e("spec", "a requirement shows its quote next to the source and what holds it back")] },
  "REQ-M4R7W": { "AC-1": [u("diagrams", "draws a criterion without a test as a gap labelled 'no test' (REQ-M4R7W)"), e("diagrams", "the traceability diagram draws a criterion without a test in red, labelled 'no test' (REQ-M4R7W)")] },
  "REQ-N7T0X": { "AC-1": [u("diagrams", "marks the transition to approved as blocked with the reason, and shows the counts (REQ-N7T0X)"), u("diagrams", "shows 15 specified requirements of a package and the move to approved blocked by criteria without tests (REQ-N7T0X)"), e("diagrams", "the lifecycle diagram counts the requirements in each state and marks a blocked move with its reasons (REQ-N7T0X)")] },
  "REQ-P0V3Y": { "AC-1": [i("docs", "starts every document with the commit and the date, and groups requirements by package (REQ-P0V3Y)")] },
  "REQ-Q3W6Z": {
    "AC-1": [i("runs", "flags a test that failed and passed on two commits when its files did not change, and not when they did")],
    "AC-2": [i("runs", "builds the test catalog with flaky and orphan tests and compares a run with the previous one"), i("linked-tests", "leaves out a test no criterion links, and one taken out of its requirement, red or not"), i("linked-tests", "takes the newest run's result, keeps it when an older run is sent later, and ignores a proof run"), e("quality", "the test catalog shows flaky and orphan tests and the criteria without a test")],
  },
  "REQ-R6Y9A": { "AC-1": [u("diagrams", "colors each stage and condition by its latest result (REQ-R6Y9A)"), e("diagrams", "the QA flow of a requirement colors each stage by its latest result (REQ-R6Y9A)")] },
  "REQ-S9A2B": { "AC-1": [i("runs", "lists the tests that started failing and those passing again in separate lists (REQ-S9A2B)"), i("runs", "leaves out of a requirement's comparison a test that only another requirement links (REQ-S9A2B)"), e("runs", "a run says which tests passed again since the previous run, and links to it (REQ-S9A2B)"), e("runs", "a failing stage's output stays in its column, and a run says when it is compared with an earlier run of its commit (REQ-S9A2B)")] },
  "REQ-R3V1S": {
    "AC-1": [i("revisions", "keeps an approved or building requirement where it is, as a revision with its reason and what it was"), i("revisions", "quotes another passage of the source as a revision, the old quote kept in it"), i("lifecycle", "keeps an approved requirement approved when its spec changes: a revision, not a new approval"), i("autonomy", "lets the agent change an approved requirement by itself, as a revision recorded as the agent's")],
    "AC-2": [i("revisions", "approves without locking, and records when it was approved"), i("revisions", "is not a revision while the spec is still written, and nothing for an unlock before delivery"), i("deliveries", "goes from the scope to production, opening a new loop when the local test fails, and the merge delivers and locks")],
    "AC-3": [i("revisions", "sends a verified requirement back to building, and a delivered one unlocked"), i("revisions", "opens a revision of a delivered requirement on unlock"), i("lifecycle", "lets the agent add one more test to a delivered criterion, sealed into the lock; unlocking opens a revision")],
  },
  "REQ-F4ST2": {
    "AC-1": [u("build-verify", "lints only the requirement's touched files that still exist, as its globs keep them"), u("build-verify", "does not run a command on touched files when none of them is kept"), u("build-verify", "runs each command's review form and the review-only ones in a review run, and says it is one"), u("build-verify", "keeps only the touched files under the command's folder, relative to it")],
    "AC-2": [u("offline-cli", "blocks a push only to a merge branch"), u("offline-cli", "tells the dev in one line what is red in the requirement being built"), i("deliveries", "holds the agent's stop only for requirements whose delivery is in review or merge"), u("starter-config", "says a red gate while building and holds it at the merge (REQ-F4ST2)")],
  },
  "REQ-W0RK4": {
    "AC-1": [u("build-verify", "finds the test files that name a requirement's criteria, tracked or new"), u("build-verify", "finds nothing outside a git repository, and skips a tracked test file that is no longer on disk"), u("build-verify", "adds those files to the command and picks their tests by the requirement's code"), u("build-verify", "runs a requirement with no linked test yet through its named test files")],
    "AC-2": [u("snapshot-files", "keeps the local lastro.yml that says something else, and writes it when asked or when it is the same"), u("snapshot-files", "keeps a lastro.yml that does not parse: it is someone's work in progress")],
    "AC-3": [u("cli-client", "says the server is down, and how to have the CLI start a local one"), u("cli-client", "starts the local server it was told how to start, waits for it and sends the call again"), u("cli-client", "only starts it from a hook, saying so, and starts it once per process"), u("cli-client", "never starts a server on another machine, and reads only real URLs as local"), u("cli-client", "sends the token, reads JSON, and names the server's error with its code"), u("cli-client", "refuses an answer that is not the Lastro API, instead of saying it worked"), u("cli-client", "uploads a file, downloads a document, and passes MCP messages with their session"), u("offline-cli", "knows a refused connection from an answer, and a local server from a remote one"), u("offline-cli", "runs with the last plan it got, and keeps the run until the server answers, then sends it"), u("offline-cli", "judges a run kept here by its stages")],
  },
  "REQ-S8CR1": {
    "AC-1": [u("test-suggestions", "says which test, where and with which name, from where the criterion shows"), u("test-suggestions", "maps where it shows to the levels lastro.yml gives"), u("test-suggestions", "asks the criterion's level even when it has tests at another one, and nothing once it has one there"), u("test-suggestions", "does not ask the type's levels of a criterion that says where it shows")],
    "AC-2": [u("starter-config", "asks each criterion's test by where it shows, no level per type, red first as advice, coverage measured (REQ-S8CR1)")],
    "AC-3": [e("spec", "a requirement shows each criterion as its script, and nothing to unlock before its delivery (REQ-R3V1S, REQ-S8CR1)"), i("revisions", "writes a criterion from its script when it has no text, and refuses one with neither")],
  },
  "REQ-D3PV1": {
    "AC-1": [
      i("deliveries", "goes from the scope to production, opening a new loop when the local test fails, and the merge delivers and locks"),
      i("deliveries", "adds and takes out requirements, refuses one unknown or dropped, plans only its own, and orders the board"),
      u("delivery-conditions", "asks the five scope questions"), u("delivery-conditions", "asks requirements approved, with every criterion written as a script"), u("delivery-conditions", "asks every requirement in a wave, then built"),
      u("delivery-conditions", "asks each step of the script checked, and a failed one rejects the stage"), u("delivery-conditions", "asks a passing review run of every requirement and an approving verdict; changes asked reject it"),
      u("delivery-conditions", "asks every requirement built and the review approved before the merge"), u("delivery-stages", "goes stage by stage and stays done at the end"),
    ],
    "AC-2": [i("deliveries", "opens the next loop when the review asks for changes, sending the requirements back to building"), i("deliveries", "goes back with a reason, and refuses a check outside the test stages"), u("delivery-stages", "opens the next loop when going back from the build on, not while the spec is written"), e("delivery-loop", "a failed step opens the next loop from the plan (REQ-D3PV1)")],
    "AC-3": [u("hooks", "shows each criterion as its script and each delivery where it is (REQ-D3PV1)")],
  },
  "REQ-B0ARD": {
    "AC-1": [e("deliveries", "the project opens on its deliveries: each one where it is now and what it still misses (REQ-B0ARD)"), i("deliveries", "lists open deliveries first, each with its stage and what it misses")],
    "AC-2": [e("deliveries", "a delivery shows its line once and per loop, NOW and MISSING, and its test script as steps (REQ-D3PV1)")],
  },
  "REQ-PR0J5": {
    "AC-1": [
      i("projects-page", "sums each project of the workspace as its own overview does, and leaves archived ones out (REQ-PR0J5 AC-1)"),
      i("projects-page", "reads another workspace's projects only from that workspace (REQ-PR0J5 AC-1)"),
    ],
    "AC-2": [
      u("projects-page", "sorts by name ignoring case and accents, by the latest run with the unverified last, by the most pending and by the least covered"),
      u("projects-page", "finds by name, key or description, case and accents ignored, and counts the gates over what it found"),
      u("projects-page", "filters by gate and cuts the page asked, keeping it within the pages"),
      i("projects-page", "searches name, key and description without accents, counts each gate over the search, sorts and pages (REQ-PR0J5 AC-2)"),
    ],
    "AC-3": [
      e("projects", "the projects page searches, filters by gate and pages, keeping it all in the address (REQ-PR0J5 AC-3)"),
      e("projects", "the projects open as a table, show as cards too, and the next visit keeps the choice (REQ-PR0J5 AC-3)"),
      e("projects", "everything that acts on a click shows the hand (REQ-PR0J5 AC-3)"),
      u("projects-page", "keeps only what differs from the defaults of the view, so a plain visit stays the bare page"),
      u("projects-page", "drops what it does not know instead of failing the page, and takes the table until the person picks the cards"),
    ],
  },
  "REQ-DPTH2": {
    "AC-1": [
      u("delivery-depth", "weighs every stage the same for the overall progress, the current one by its share"),
      u("delivery-depth", "closes the scope gates in order: answered closed, the first open one asked, the rest waiting"),
      i("delivery-depth", "says how far the whole delivery is, when each wave starts, where each step opens and how long its tests take"),
      e("delivery-depth", "a delivery shows how far it is overall and its scope as gates, closed one by one (REQ-DPTH2)"),
      e("delivery-depth", "the waves say when they start and open to each criterion; the script opens the screen (REQ-DPTH2)"),
    ],
    "AC-2": [
      u("delivery-depth", "opens a step at the address its where writes, else its path on the app, else the app's home"),
      i("delivery-depth", "says how far the whole delivery is, when each wave starts, where each step opens and how long its tests take"),
      e("delivery-depth", "the waves say when they start and open to each criterion; the script opens the screen (REQ-DPTH2)"),
    ],
    "AC-3": [
      u("delivery-depth", "keeps each critic's latest verdict on a stage of this loop, and that it came back after asking for changes"),
      u("delivery-depth", "holds a stage until each of its critics says ok"),
      i("delivery-depth", "holds a stage while a critic reads it or asks for changes, and says when one came back to ok"),
    ],
    "AC-4": [
      u("delivery-depth", "asks a pull request's merge for the head reviewed, no conflict, CI not red or running, and the OK"),
      u("delivery-depth", "takes a short SHA and the full one as the same commit"),
      i("delivery-depth", "with a pull request, merges only at the head reviewed, clean, CI green and with a person's OK for that head"),
      e("delivery-depth", "at the merge, a person gives the OK for the head reviewed and the delivery can merge (REQ-DPTH2)"),
    ],
    "AC-5": [
      i("delivery-depth", "shows the check in production live: where, as whom, each automated step and what is left, then the steps by hand"),
      e("delivery-depth", "the check in production runs live: where, as which account, each automated step (REQ-DPTH2)"),
    ],
  },
  "REQ-RNW0K": {
    "AC-1": [
      u("running-now", "counts a session at work for 15 minutes after its last sign, waiting for 10 after its turn, gone once it ends"),
      u("running-now", "says a project runs when any of its agents runs, else waits when any waits"),
      i("running-now", "shows a project while its agent works, with its delivery and machine, then waiting, then gone"),
    ],
    "AC-2": [
      u("running-now", "reports the machine with its slots from LASTRO_AGENT_SLOTS (4 when unset or wrong) and a name of its own"),
      u("running-now", "sends the sign of life a minute at most, per session"),
      i("running-now", "takes the machine from the hook's event and the delivery records from the API and MCP"),
    ],
    "AC-3": [
      e("running-dock", "the projects running now float at the bottom right, each opening its delivery now (REQ-RNW0K)"),
      e("running-dock", "a project hidden from the dock stays hidden until its agents move again (REQ-RNW0K)"),
    ],
  },
  "REQ-VRSN1": {
    "AC-1": [i("api-version", "says it on a result, a refusal, an unknown route and a route without a token")],
    "AC-2": [u("version", "orders versions and tells the same series: the same major, and the same minor while the major is 0"), u("version", "warns once, naming what to update, when the server is of another series")],
    "AC-3": [u("version", "is the same in the CLI, the server, the plugin and every file that carries it, and the CHANGELOG has its notes"), u("release", "dates the unreleased notes under the new version and leaves an empty Unreleased on top"), u("release", "refuses a version already there and a release with nothing to say"),
      u("release", "writes the version in every file that carries it, and the tag's check then finds the notes"),
      u("release", "refuses a version that is not after the current one, a tag that is not a version, and a tag with no notes"),
      u("release", "names the registry entry whose npm package says another version"),
    ],
  },
  "REQ-AGNT5": {
    "AC-1": [
      u("lastro-setup", "connects Codex: the section in AGENTS.md, the MCP server with room for a verify, and its hooks"),
      u("lastro-setup", "connects Gemini CLI: GEMINI.md, settings with the server and the hooks, and a /lastro: command per workflow"),
      u("lastro-setup", "connects Cursor: AGENTS.md, .cursor/mcp.json and .cursor/hooks.json, and warns when Claude Code's hooks would run twice"),
      u("lastro-setup", "connects Claude Code through the plugin by default, or writes the plugin's hooks and server into the project"),
      u("lastro-setup", "puts the gate on git and GitHub, and leaves a pre-push hook that is not Lastro's alone"),
      u("lastro-setup", "replaces Lastro's hooks of an earlier run, keeps the person's and drops an event left empty"),
      u("lastro-setup", "replaces one TOML table and its sub-tables, keeping the rest of the file"),
      u("agent-kit", "are the Claude Code plugin's skills, word for word, and nothing else is there"),
      u("agent-kit", "give the plugin the same hooks lastro setup claude writes"),
      u("agent-kit", "name another workflow the way the agent calls it"),
      u("agent-kit", "is added at the end, replaced in place on the next run, and leaves the rest as the person wrote it"),
    ],
    "AC-2": [
      i("cli-setup", "sets Codex up and refuses its patch to the .lastro/ export, in Codex's format"),
      i("cli-setup", "refuses the same edit from Gemini CLI and Cursor, each in its agent's words"),
      i("cli-setup", "tells an agent in a folder that is not a Lastro project how it starts one, in the way that agent calls it"),
      u("hook-dialects", "names each file, what happens to it and what it leaves"),
      u("hook-dialects", "lets the guard refuse a patch to the .lastro/ export, and pass one to the code"),
      u("hook-dialects", "reads Gemini CLI's and Cursor's tools as Claude Code's"),
      u("hook-dialects", "answers each agent in its own format: context, a refusal, a stop held back and a warning"),
      i("hook-run", "start a session with the project's context, and record the prompts, the files edited or changed by a command, and the end"),
      i("hook-run", "refuse an edit to the .lastro/ export in each agent's format, and record the refusal"),
      i("hook-run", "answer the agent without waiting long on a server that does not take its events"),
      i("hook-run", "let the agent go on when the server does not answer, the JSON or a kept run is broken, or this machine has no login"),
    ],
  },
  "REQ-MCP7S": {
    "AC-1": [
      i("mcp-protocol", "answers initialize in the client's version when it speaks it, with its instructions and Lastro's version"),
      i("mcp-protocol", "speaks 2026-07-28 with no handshake: discover, complete results with how long to keep them, and a clear refusal of a version it does not know"),
      i("mcp-protocol", "refuses over HTTP a version it does not speak and a header that disagrees with the request, with 400"),
    ],
    "AC-2": [
      i("mcp-protocol", "names each tool and says whether it only reads, so a client can allow the readers without asking"),
      i("mcp-protocol", "answers as data too, matching the shape a tool promises"),
      i("mcp-protocol", "lets the agent read the context, each requirement and each delivery as resources"),
      i("mcp-protocol", "reads each list as a resource, an open delivery included, and a workspace token names its project"),
      i("mcp-protocol", "offers the six workflows as prompts, with what the person passed"),
    ],
  },
  "REQ-APD0C": {
    "AC-1": [
      i("openapi", "documents every route, and only those, each in a known group"),
      i("openapi", "serves the document without a token, with the bodies the routes read"),
      i("openapi", "is committed as docs/api/openapi.json, the same as the server serves (bun scripts/openapi.ts)"),
    ],
  },
  "REQ-JS0N2": {
    "AC-1": [
      i("cli-json", "answers with one JSON value on stdout, the option before or after the command"),
      i("cli-json", "ends with a code for each way it can fail, and with --json says the error as JSON"),
      i("cli-json", "lists its exit codes in the help"),
      u("cli-output", "prints the result and the lines along the way for a person, and with --json only one JSON value"),
      u("cli-output", "lines a table up in columns"),
      u("cli-output", "turns --json on before or after the command"),
      u("cli-output", "end with 3 when the server refuses, 4 when it does not answer, 5 when not set up, 2 when used wrong and 1 otherwise"),
      u("cli-output", "say the error on stderr for a person, and with --json as JSON on stdout with its code"),
      u("cli-output", "are listed in the help, each with what it means"),
    ],
    "AC-2": [
      u("reference-docs", "are committed as the code writes them, in English and Portuguese (bun scripts/reference.ts)"),
      u("reference-docs", "name every command and every MCP tool"),
    ],
  },
  "REQ-XMP1E": {
    "AC-1": [
      i("example-project", "is a valid .lastro/ export"),
      i("example-project", "goes from a clone to a green gate: init creates its project from its .lastro/, verify proves both requirements"),
    ],
  },
  "REQ-SCHM3": { "AC-1": [u("export-schemas", "are named on the first line of every export file, at the address that serves them")] },
};
