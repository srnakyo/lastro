# Security policy

**English** · [Português](docs/pt-BR/SECURITY.md)

## Supported versions

Lastro is young and moves fast: fixes go into the newest release only. The CLI, the server and the plugin share one version, so update them together.

| Version | Supported |
|---|---|
| The latest minor (see [Releases](https://github.com/srnakyo/lastro/releases)) | Yes |
| Older ones | No: update to the latest |

## Reporting a vulnerability

Report it privately through [GitHub's private vulnerability reporting](https://github.com/srnakyo/lastro/security/advisories/new). Do not open a public issue, pull request or discussion about it.

Tell us what an attacker can do, the version and the steps to reproduce it. A proof of concept helps, but do not test against servers that are not yours.

What happens next:

- you get an answer within a few days, saying whether we could reproduce it;
- we fix it in a new release, and credit you in the advisory unless you prefer otherwise;
- the advisory is published once the fix is out, with a CVE when it applies.

## What is in scope

- The server: dashboard, REST API (`/api/v1`), MCP endpoint (`/api/mcp`), sign-in, tokens and workspace isolation.
- The `lastro` CLI, its stored credentials (`~/.config/lastro/credentials.json`) and the hooks it runs in an agent.
- The published images (`ghcr.io/srnakyo/lastro`, `ghcr.io/srnakyo/lastro-migrate`) and the npm package (`@nakyo/lastro`).

A way for an agent to get past the gate (to change a locked criterion or test without it being recorded, or to pass with evidence Lastro did not produce) is a security problem too: report it the same way.

## How releases are protected

- The npm package is published from GitHub Actions with provenance, and the images carry their SBOM and provenance attestations.
- Dependabot raises an alert, with a pull request that fixes it, as soon as an advisory touches a dependency, and `bun audit` must report nothing for a change to be merged. Version updates are made on `main`.
- The code is scanned by CodeQL, and the repository's practices by the OpenSSF Scorecard.
