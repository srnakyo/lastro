import { z } from "zod";
import { LANGUAGES, type CRITERION_CHECKS } from "./enums";

/** A QA stage: a command name, or an object with run/check, conditions and manual sign-off. */
export const stageSchema = z.union([
  z.string(),
  z.object({
    run: z.string().optional(),
    check: z.string().optional(),
    conditions: z.array(z.string()).optional(),
    manual: z.boolean().optional(),
    by: z.string().optional(),
    note: z.string().optional(),
  }),
]);
export type Stage = z.infer<typeof stageSchema>;

const commandSchema = z.object({
  /**
   * The command. It may name the tests of the requirements being verified, so a verify runs only those:
   * {files} (their test files), {dirs} (their folders, "./pkg"), {names} (their test names as a regex, "A|B"),
   * or the files they touch: {touched}. Without these, the whole command runs.
   */
  run: z.string(),
  /** Folder the command runs in, relative to the repository; {files} and {dirs} are then relative to it. */
  dir: z.string().optional(),
  /** Only the linked tests at this level (tests.levels) are selected for {files}, {dirs} and {names}. */
  level: z.string().optional(),
  /**
   * {touched} in the command is the files the requirements being verified touch (their code and their tests),
   * so a lint or a check runs on those only while they are built; these globs keep only some of them
   * ("**\/*.ts"). A command whose touched files are none does not run.
   */
  match: z.array(z.string()).optional(),
  /**
   * The command a review run uses instead (lastro verify --review, before a merge, and CI): the whole project,
   * the full suite. Without it the review runs `run` as it is.
   */
  review: z.string().optional(),
  /** "review": the command runs only in a review run (a long end-to-end suite, a full typecheck). */
  when: z.enum(["always", "review"]).optional(),
  env: z.record(z.string(), z.string()).optional(),
  report: z
    .object({
      junit: z.string().optional(),
      sarif: z.string().optional(),
      /** Prepended to the file of each JUnit test case, when the tool reports it relative to its own folder (Playwright: "tests/e2e/"). */
      junit_prefix: z.string().optional(),
    })
    .optional(),
});

const conditionSchema = z.object({
  env: z.record(z.string(), z.string()).optional(),
  setup: z.string().optional(),
  note: z.string().optional(),
});

const coverageSchema = z.object({
  /** Share of the functions (the routines) of the files a requirement touches that its tests run, 0 to 100. */
  functions: z.number().min(0).max(100).optional(),
  /** Share of their lines, 0 to 100. */
  lines: z.number().min(0).max(100).optional(),
});

const typeSchema = z.object({
  required: z.array(z.string()).default([]),
  flow: z.array(stageSchema).default([]),
  /**
   * What the tests of this type must be: the coverage of the touched files, and the levels its criteria are
   * tested at when they do not say where they show (a criterion with `checks` asks the level of tests.by_check).
   */
  tests: z.object({ levels: z.array(z.string()).default([]), coverage: coverageSchema.optional() }).default({ levels: [] }),
});

/** Test levels by the path of the test file; the first level whose pattern matches wins. */
export const DEFAULT_TEST_LEVELS: Record<string, string[]> = {
  e2e: ["tests/e2e/**", "e2e/**", "**/*.spec.*"],
  integration: ["tests/integration/**", "**/*.integration.*"],
  unit: ["tests/unit/**", "**/*.test.*", "**/__tests__/**"],
};

/** The test level that proves a criterion by where it shows: on a screen, in a rule, in the data. */
export const DEFAULT_LEVEL_BY_CHECK: Record<(typeof CRITERION_CHECKS)[number], string> = { screen: "e2e", rule: "unit", data: "integration" };

const testsSchema = z.object({
  levels: z.record(z.string(), z.array(z.string())).default(DEFAULT_TEST_LEVELS),
  /** The level of the test a criterion asks, by where it shows (its `checks`): screen, rule, data. */
  by_check: z.object({ screen: z.string(), rule: z.string(), data: z.string() }).default(DEFAULT_LEVEL_BY_CHECK),
  /** A linked test must be seen failing on a Lastro run before it passes: written before the code. */
  red_first: z.boolean().default(false),
  /** When red_first was turned on: tests locked before it are not asked to have failed first. Lastro sets it. */
  red_first_since: z.string().datetime().optional(),
  /** Every requester example with a number must have that number in one of its requirement's test files. */
  examples_in_tests: z.boolean().default(false),
  /** Where the unit or integration command writes its LCOV report, read for the coverage of the touched files. */
  coverage_report: z.string().optional(),
  /**
   * Source files whose coverage the report cannot measure, as globs: code that only runs in a child process
   * (a CLI tested end to end, a tool's config file). They still bind evidence; only their coverage is not asked.
   */
  coverage_exclude: z.array(z.string()).default([]),
  /**
   * Whether red first, the coverage of the touched files and the requester's numbers hold the gate. Off (the
   * default): they are suggestions, listed for the agent and the dev, and only "every criterion has a passing
   * test" holds it, so the work goes into the application. On: they hold the gate.
   */
  strict: z.boolean().default(false),
  /**
   * A test whose last passing run took at least this many seconds (a load or soak test) is left out of a verify:
   * its last pass stands, and `lastro verify --slow` or CI run it. 0 runs every test every time.
   */
  slow_seconds: z.number().nonnegative().default(30),
});

/** The project configuration, the content of lastro.yml. */
export const projectConfigSchema = z.object({
  version: z.literal(1).default(1),
  project: z.string().min(1),
  language: z.enum(LANGUAGES).default("en"),
  tests: testsSchema.default({ levels: DEFAULT_TEST_LEVELS, by_check: DEFAULT_LEVEL_BY_CHECK, red_first: false, examples_in_tests: false, coverage_exclude: [], strict: false, slow_seconds: 30 }),
  approval: z
    .object({ spec: z.array(z.string()).default(["dev"]) })
    .default({ spec: ["dev"] }),
  /** Where the app being built opens: locally (the test script's OPEN) and in production (its live check). */
  app: z
    .object({
      local_url: z.string().trim().url().max(500).optional(),
      production_url: z.string().trim().url().max(500).optional(),
    })
    .optional(),
  commands: z.record(z.string(), commandSchema).default({}),
  conditions: z.record(z.string(), conditionSchema).default({}),
  types: z.record(z.string(), typeSchema).default({}),
  global_flow: z.array(stageSchema).default([]),
  gate: z
    .object({
      /**
       * Whether a red gate holds the agent's stop while it builds. Off (the default): the agent is told, and
       * builds on; the gate holds the review and the merge of a delivery, and a push to a merge branch.
       */
      block_agent_stop: z.boolean().default(false),
      stale_on_change: z.boolean().default(true),
      max_stop_blocks: z.number().int().min(1).default(3),
      /**
       * Branches a push to is a merge: the pre-push hook blocks a red gate only there, and warns elsewhere.
       */
      merge_branches: z.array(z.string()).default(["main", "master"]),
      /** Whether CI must run the gate: required (a failing gate fails the job), optional, or off. */
      ci: z.enum(["required", "optional", "off"]).default("required"),
    })
    .default({ block_agent_stop: false, stale_on_change: true, max_stop_blocks: 3, merge_branches: ["main", "master"], ci: "required" }),
  /** Where the CLI finds the server: names of environment variables, never the values, and the linked project. */
  server: z
    .object({
      project: z.string().optional(),
      url_env: z.string().regex(/^[A-Z][A-Z0-9_]*$/, "the name of an environment variable, like LASTRO_URL").optional(),
      token_env: z.string().regex(/^[A-Z][A-Z0-9_]*$/, "the name of an environment variable, like LASTRO_TOKEN").optional(),
    })
    .optional(),
});
export type ProjectConfig = z.output<typeof projectConfigSchema>;
export type ProjectConfigInput = z.input<typeof projectConfigSchema>;
