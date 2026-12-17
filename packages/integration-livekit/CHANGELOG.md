# @llm-ports/integration-livekit

## 1.0.0

**The surface is settled.** A breaking change in this package now takes a major version and a caret range refuses it automatically.

**Identical to `1.0.0-rc.36`.** No feature, no documented behaviour change, no new export. Verified by comparing the published type definitions of both versions.

**Take `^1.0.0`.** The advice to pin an exact version applied while the version was a prerelease and is now reversed.

**This package now carries its own version number.** Every `@llm-ports/*` package was held in lockstep through the prerelease line, so a breaking change anywhere raised the number everywhere. From here each moves on its own changes, and "upgrade them all together" is no longer the advice.

**This file starts here, and that is itself worth saying.** This package shipped from `0.1.0-alpha.32` onward with no changelog of its own at all, which was found on 2026-12-16 while writing this entry. Everything before `1.0.0` is in the root [CHANGELOG.md](https://github.com/baabakk/llm-ports/blob/main/CHANGELOG.md), which is the maintained record. Tracked as `TD-LLMPORTS-PER-PACKAGE-CHANGELOGS-STOPPED-AT-ALPHA-31`.
