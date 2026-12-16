/**
 * `SPEC_VERSION` must equal the package version.
 *
 * Every event envelope this package emits stamps `SPEC_VERSION` into its
 * `spec_version` field, and the field exists so a sink can refuse or migrate
 * events emitted against an older contract. A stale constant therefore does
 * not fail loudly: it tells every downstream consumer a confident, wrong
 * answer to the one question the field was added to answer.
 *
 * It was stale. The constant read `0.1.0-alpha.28` while the package published
 * at `0.1.0-alpha.35` and then at `1.0.0-rc.36`, under a comment asserting that
 * a version-bump script kept the two in sync. No such script exists, and no
 * test compared them, so nothing could have caught it. The codex adapter
 * carries the same test for the same reason, after its own reported library
 * version sat at a literal `0.1.0-alpha.30` for five releases.
 *
 * Three hardcoded version strings, all three stale, one of them documented as
 * maintained. The pattern is not forgetfulness. It is that a comment promising
 * synchronisation is not a mechanism, and only a mechanism holds.
 *
 * Added in `1.0.0`, where the cost of being wrong rises: the version is now a
 * compatibility promise rather than a moving alpha number.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SPEC_VERSION } from "../src/version.js";

describe("SPEC_VERSION", () => {
  it("equals the package version, so emitted events do not name a stale contract", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const pkg = JSON.parse(readFileSync(join(here, "..", "package.json"), "utf8")) as {
      version: string;
    };

    expect(SPEC_VERSION).toBe(pkg.version);
  });
});
