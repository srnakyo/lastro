import { LASTRO_VERSION } from "@lastro/shared";
import type { SetupPlan } from "./changes";

/** The workflow that runs Lastro's gate on every pull request, with the action of this release. */
export const GITHUB_WORKFLOW = `# Written by lastro setup github. Make "Lastro gate" a required check on the main branch.
name: Lastro
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  gate:
    name: Lastro gate
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      # Set up your project here (install dependencies, browsers for e2e) so lastro verify can run its commands.
      - uses: srnakyo/lastro/packages/adapters/github-action@v${LASTRO_VERSION}
        with:
          server-url: \${{ vars.LASTRO_URL }}
          token: \${{ secrets.LASTRO_TOKEN }}
          version: ${LASTRO_VERSION}
`;

/** GitHub: the gate as a check on pull requests. */
export function githubSetup(): SetupPlan {
  return {
    target: "github",
    changes: [{ path: ".github/workflows/lastro.yml", content: GITHUB_WORKFLOW }],
    notes: [
      "Add the steps that set your project up (dependencies, browsers) before the Lastro step.",
      "In the repository's settings: the variable LASTRO_URL (your server) and the secret LASTRO_TOKEN (a token from Workspace settings › Access tokens). Then make \"Lastro gate\" a required check on the main branch.",
    ],
  };
}
