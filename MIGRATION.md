# Migration Guide

> Single source of truth for every breaking and non-breaking surface change in the `@llm-ports/*` line. If you're upgrading across one or more releases, find your starting version below and follow the chain.

## TL;DR — at a glance

| Release | Date | Headline | Migration impact | Details |
|---|---|---|---|---|
| **1.0.0** | **2026-12-16** | **The surface is settled.** Identical to `1.0.0-rc.36`; the version is the change. Each package now carries its own version number instead of a shared one | **Change your range, not just your version**: take `^1.0.0`, which reverses the exact-pin advice that stood through the prereleases. One behaviour change can reach you, and only if you match on `spec_version` in observability events | [docs/migration/rc-36-to-1-0-0.md](docs/migration/rc-36-to-1-0-0.md) |
| 1.0.0-rc.36 | 2026-11-13 | The last of the breaking changes, carried together so they could be baked once. Tool parameters may be a JSON Schema as well as a Zod schema; the Codex and aider adapters stop silently discarding three of their inputs | **TS-BREAKING**: `ToolDefinition.inputSchema` is optional, which is a compile-time break at the read site. Use the exported `resolveToolSchema(def, name)` rather than narrowing by hand | [docs/migration/alpha-35-to-rc-36.md](docs/migration/alpha-35-to-rc-36.md) |
| alpha.35.1 | 2026-09-25 | `onComplete` fires for every operation the port routes, rather than two of the nine its type advertised | None. A defect repair. **Take this if you use that hook** | (no migration page; `@llm-ports/core` only) |
| alpha.35 | 2026-09-25 | Contract corrections, `generateChat`, and the close of the observability work. Streamed calls report their tokens again, so spend totals stop under-counting on OpenAI-compatible providers | **TS-BREAKING**: `GenerateStructuredOptions.schema` is optional, a compile-time break for code that reads the field rather than sets it | [docs/migration/alpha-34-to-alpha-35.md](docs/migration/alpha-34-to-alpha-35.md) |
| alpha.34 | 2026-09-16 | Configuration that survives an incomplete deployment; unknown cost reported as unknown; core becomes a peer dependency | **TS-BREAKING**: `cost` is optional, and `AdapterRegistration.pricing` can be `"free"`. Behaviour changes to registry construction, pricing admission and cost telemetry. | [docs/migration/alpha-33-to-alpha-34.md](docs/migration/alpha-33-to-alpha-34.md) |
| alpha.33 | 2026-09-06 | `DocumentBlock` (PDF and text documents through the port), streamed fallback fixed, `AttemptTimeoutError` | **TS-BREAKING**: `ContentBlock` gains a `document` member, so exhaustive switches need a new case. Plus three behaviour changes, all making failover fire where it previously did not. | [docs/migration/alpha-32-to-alpha-33.md](docs/migration/alpha-32-to-alpha-33.md) |
| alpha.29 | 2026-08-11 | Runtime observability instrumentation, prompt fingerprint compute, `@llm-ports/eval` new package, SalesCoach task-type case-mismatch fix | None — additive only. Bump peer deps. Opting into the new observability surface is optional. | [docs/migration/alpha-28-to-alpha-29.md](docs/migration/alpha-28-to-alpha-29.md) |
| alpha.28 | 2026-07-22 | Observability contract foundation (`@llm-ports/observability-contract`), scoped-port wrapper, 3 new typed error classes (`CreditExhaustionError`, `ProviderMalformed400Error`, `AdapterInternalError`), 2 new subprocess adapters (`adapter-codex`, `adapter-aider`) | None — additive only. Bump peer deps. | [docs/migration/alpha-27-to-alpha-28.md](docs/migration/alpha-27-to-alpha-28.md) |
| alpha.20.1 | 2026-06-15 | Migration safeguards (this file + per-release pages + codemod + postinstall banner) | None — additive only | (no code change) |
| alpha.20 | 2026-06-13 | `BudgetScope` + minute / session gating grammar | **TypeScript-only**: `BudgetLimit.requestsPerHour` is now optional. One-line fix or codemod. Runtime behavior identical. | [docs/migration/alpha-19-to-alpha-20.md](docs/migration/alpha-19-to-alpha-20.md) |
| alpha.19.1 | 2026-06-12 | CacheControl behavior end-to-end (close-out of alpha.19 promise) | None — additive only | (no migration page needed) |
| alpha.19 | 2026-06-12 | CacheControl shape + `cost.cacheDiscountUSD` → `cost.cacheSavingsUSD` rename | **BREAKING** — field rename catches at TypeScript compile time | [docs/migration/alpha-18-to-alpha-19.md](docs/migration/alpha-18-to-alpha-19.md) |
| alpha.18 | 2026-06-05 | Typed error taxonomy (LiteLLM-aligned) | **BREAKING** — `ContextWindowExceededError` no longer matches `instanceof ProviderUnavailableError`; 5xx maps to `ServiceUnavailableError` | (described in alpha.18 release notes) |
| alpha.17 | 2026-06-05 | `RerankPort` skeleton + `BackoffConfig` + `onRetry` parity | None — additive only | (described in alpha.17 release notes) |

## How to use this file

1. Find the latest release you're already on (your `package.json` resolved version).
2. Walk down the table to the target release.
3. Each row with "BREAKING" or "TypeScript-only" links to a detailed migration page in `docs/migration/`.
4. Apply each in order. Test after each step.

If the table says "additive only" you can usually update without code changes; review the per-release CHANGELOG for new opt-in surfaces.

## Codemods

For mechanical migrations (the alpha.19 cost field rename and the alpha.20 `requestsPerHour` guard), use the bundled codemod:

```bash
# Preview the diff without writing changes:
npx @llm-ports/migrate alpha-19-to-alpha-20 --dry-run

# Apply the rewrite:
npx @llm-ports/migrate alpha-19-to-alpha-20 --write

# Migrate across multiple releases in one go:
npx @llm-ports/migrate alpha-18-to-alpha-20 --write
```

The codemod is conservative: it only rewrites patterns where the fix is unambiguous, prints a manual-review notice for ambiguous matches, and ships as a best-effort tool. Always review the diff before committing.

## Which version to depend on

**A caret range, from `1.0.0` onward.**

```jsonc
// package.json
{
  "dependencies": {
    "@llm-ports/core": "^1.0.0",
    "@llm-ports/adapter-anthropic": "^1.0.0"
  }
}
```

A minor is additive by contract, so a range picks up new capability safely, and a major cannot reach you by accident because the range refuses it.

**This reverses the advice that stood through the prerelease line**, which was to pin an exact version rather than track the `@alpha` dist-tag. That tag followed the newest prerelease, so a routine install could carry you across a breaking change, and an exact pin stood in for a guarantee the version number could not yet make. It can make it now.

**Each package also carries its own version number from `1.0.0`.** They were held in lockstep through the prereleases, so a breaking change anywhere raised the number everywhere. Expect `@llm-ports/core` to take majors rarely and the newer integrations to take them more often, with the same promise behind both. So "upgrade every `@llm-ports/*` together" is no longer the advice: take the range for each.

## Postinstall banner

`@llm-ports/core` emits a single banner during `npm install` when it detects a version change since the last install:

```
ⓘ  @llm-ports/core upgraded to 1.0.0
   See MIGRATION.md or https://github.com/baabakk/llm-ports/blob/main/MIGRATION.md
```

The banner is one line, prints once per upgrade, skips on CI, never blocks the install, and bails silently on any error. Disable via `LLM_PORTS_NO_NOTICE=1` if you want CI-style behavior locally.

## Reporting a missed migration step

If a release breaks you and the migration page doesn't cover it, [open an issue](https://github.com/baabakk/llm-ports/issues/new) tagged `migration-gap`. We will update the per-release page and (where applicable) extend the codemod.

## Roadmap

**This section has been stale twice, and says so both times.** It first named `alpha.21` as the last alpha and a beta date in June, while the project shipped through `alpha.33`. It was then rewritten to describe a beta gated on a list rather than a date, and that beta became `1.0.0`, which published on 2026-12-16 while this paragraph still told readers to pin exact versions. Corrected again here.

**The surface is settled.** A breaking change now takes a major version and a caret range refuses it automatically. Minors are additive.

Next is `1.1.0`, the additive line, which opens with one model record covering what a model can do and what it costs, because other work waits on it. The sequence is on [the status page](https://baabakk.github.io/llm-ports/v0-1-status).
