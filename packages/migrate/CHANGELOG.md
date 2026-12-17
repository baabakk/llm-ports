# @llm-ports/migrate

## 1.0.0

**The surface is settled.** A breaking change in this package now takes a major version and a caret range refuses it automatically.

**Identical to `1.0.0-rc.36`.** No feature, no documented behaviour change, no new export. Verified by comparing the published type definitions of both versions.

**Take `^1.0.0`.** The advice to pin an exact version applied while the version was a prerelease and is now reversed.

**This package now carries its own version number.** Every `@llm-ports/*` package was held in lockstep through the prerelease line, so a breaking change anywhere raised the number everywhere. From here each moves on its own changes, and "upgrade them all together" is no longer the advice.

**A gap in this file, stated rather than hidden.** Entries stop at the alpha line and resume here. The releases between were versioned by hand, which is permitted and which stops the per-package changelog generator running, so `alpha.32` through `1.0.0-rc.36` are absent. They are covered in the root [CHANGELOG.md](https://github.com/baabakk/llm-ports/blob/main/CHANGELOG.md), which is the maintained record. Tracked as `TD-LLMPORTS-PER-PACKAGE-CHANGELOGS-STOPPED-AT-ALPHA-31`.


## 0.1.0-alpha.20.1

### Initial release

- `alpha-19-to-alpha-20` codemod that rewrites reads of `<expr>.budgetLimit.requestsPerHour` to add `?? Infinity`. Closes the strict-mode TypeScript breakage introduced by the alpha.20 `BudgetLimit` field change.
- Conservative: skips matches already followed by `?`, skips assignment LHS, flags matches inside `if (` conditions as manual-review.
- Defaults to dry-run; `--write` applies rewrites in place.
- CLI binary: `llm-ports-migrate`.
- Programmatic API: `import { runMigration, listMigrations } from "@llm-ports/migrate"`.
- 8 tests in `tests/alpha-19-to-alpha-20.test.ts`.
