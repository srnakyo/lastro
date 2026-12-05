import type { Workflow } from "./types";

export const start: Workflow = {
  name: "start",
  title: "Start: this repository under Lastro",
  description: "Put this repository under Lastro. Use when the person says to use Lastro here (\"let's use Lastro\", \"vamos usar o Lastro\", \"set up Lastro\", \"put this project in Lastro\"), or when a Lastro command says the folder is not linked to a project.",
  argument: { name: "key", description: "The project key, when it should not come from the folder name" },
  body: (ref) => `Do it yourself, end to end. The person only authorizes the machine once, in the browser.

1. Check the CLI: \`lastro --version\`. Missing: \`npm install -g @nakyo/lastro\`.
2. Check the login with \`lastro pending\`. If it says "not logged in", ask the person to run \`! lastro login\` (you cannot run it: it is theirs) and to click **Authorize** in the page it opens. One login serves every project of the workspace.
3. \`lastro init <key>\`, with the key from the folder name (lowercase letters, digits and hyphens) unless the person named one. It creates the project on the server when it does not exist, with the standard start (automatic approval, each criterion's test by where it shows, the requester's numbers in the tests, coverage of the touched files), links this folder and writes \`.lastro/\`. Commit \`.lastro/\`.
4. \`lastro install-hooks\`, so a push to the main branch runs the gate. When the server runs on this machine, \`lastro autostart "<command that starts it>"\` lets the CLI start it again when it finds it down.
5. Fill in the QA commands in \`.lastro/lastro.yml\` (\`commands\`: how this repository runs its unit, integration and Playwright tests, with JUnit reports and LCOV coverage) and send them with \`lastro import\`. Give the typecheck and lint commands the files they check (\`match: ["src/**/*.ts"]\`) and \`{touched}\` in \`run\`, so while building they check only what changed; a command only the review needs gets \`when: review\`. Put the test commands in \`global_flow\` (with the conditions a screen needs, such as themes and widths): a command that names its tests and its \`level\` runs, for each requirement, only the tests it has at that level and is skipped when it has none, so each criterion's test runs whatever the requirement's type. Make each test command name the tests, so a verify runs only the requirement's: \`{files}\` (test files), \`{dirs}\` (their folders, \`./pkg\`), \`{names}\` (test names as a regex), with \`level\` (which tests.levels it runs) and \`dir\` (the folder it runs in). For example \`run: go test {dirs} -run '^({names})$' -json | go-junit-report > ../out/integration.xml\`, \`dir: backend\`, \`level: integration\`; or \`run: bunx playwright test {files}\`, \`level: e2e\`.
6. Bring the material in: for each document the person points to (briefs, specs, chats, designs), \`lastro intake <file>\`. Then follow ${ref("intake")} to turn each source into requirements with literal quotes.
7. Tell the person what you did, the project's dashboard link (\`<server>/projects/<key>\`), the decisions you recorded for their review, and what waits for them: only the blocking questions.

From then on each piece of work is a delivery (\`lastro dlv new\`) and every change follows ${ref("spec")} and ${ref("build")}: requirement, its criteria as a script, the code and its tests, \`lastro verify\`, and the delivery moved on as each stage is done.`,
};
