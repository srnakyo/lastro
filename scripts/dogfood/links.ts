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
    "AC-2": [i("fast-verify", "runs only the requirement's tests, leaves out a slow one that passed (its pass stands), and does not run again what did not change"), u("fast-runner", "leaves the slow tests out of the command and reports them skipped, so their last pass stands"), u("fast-runner", "does not run the command when every test it would run is slow, and still reports them")],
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
    "AC-1": [i("cli-runs", "shows the failing test with its message, verifies the failed requirement again alone, and passes"), u("verify-report", "lists each failing test once, with the first line of its message, and caps the list")],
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
    "AC-2": [i("runs", "builds the test catalog with flaky and orphan tests and compares a run with the previous one"), i("linked-tests", "leaves out a test no criterion links, and one taken out of its requirement, red or not"), e("quality", "the test catalog shows flaky and orphan tests and the criteria without a test")],
  },
  "REQ-R6Y9A": { "AC-1": [u("diagrams", "colors each stage and condition by its latest result (REQ-R6Y9A)"), e("diagrams", "the QA flow of a requirement colors each stage by its latest result (REQ-R6Y9A)")] },
  "REQ-S9A2B": { "AC-1": [i("runs", "lists the tests that started failing and those passing again in separate lists (REQ-S9A2B)"), e("runs", "a run says which tests passed again since the previous run, and links to it (REQ-S9A2B)")] },
};
