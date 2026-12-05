#!/usr/bin/env node
import { exitCodeOf, reportError } from "./exit";
import { buildProgram } from "./program";

buildProgram().parseAsync().catch((error: unknown) => {
  reportError(error);
  process.exit(exitCodeOf(error));
});
