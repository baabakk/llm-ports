/**
 * A published package may not pin a published sibling to an exact version.
 *
 * `workspace:*` publishes as an exact version. `workspace:^` publishes as a
 * caret range. Both look identical in source and nothing in the workspace
 * distinguishes them, because inside the monorepo every sibling resolves to the
 * one copy on disk regardless of which form is written.
 *
 * **The difference only appears once published, and only once the packages stop
 * moving together.** Through the prerelease line every `@llm-ports/*` package
 * shared one version number, so an exact pin on a sibling was always satisfied
 * and the two forms were genuinely equivalent. `1.0.0` retired the shared
 * version number so each package moves on its own changes, and that is what
 * turned the exact form into a trap: `@llm-ports/core@1.0.0` shipped declaring
 * `peerDependencies: { "@llm-ports/observability-contract": "1.0.0" }`, so the
 * first patch of the contract package would have made core's peer unsatisfiable
 * for every consumer holding both.
 *
 * Four other published packages shipped the same pin. None was deliberate: the
 * form arrived incidentally in a commit about something else, and no document in
 * the repository stated a reason for it. Found by running ship-checklist step
 * 9f a month after the release it was meant to gate, which is why this check is
 * a test rather than another checklist step. See
 * `TD-LLMPORTS-FIVE-PACKAGES-PIN-THE-CONTRACT-PACKAGE-EXACTLY-AND-RETIRING-LOCKSTEP-ARMED-IT`.
 *
 * **Why this lives in core's tests.** The invariant spans every manifest and
 * belongs to no single package, and `pnpm test` runs per package, so a
 * repository-level test file would never execute. Core is the package whose own
 * pin was the consequential one and the package every consumer holds, which
 * makes it the least surprising place for a reader to find this.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

interface Manifest {
  name?: string;
  private?: boolean;
  peerDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
}

const PACKAGES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function readManifests(): Array<{ dir: string; manifest: Manifest }> {
  return readdirSync(PACKAGES_DIR)
    .filter((entry) => {
      try {
        return statSync(join(PACKAGES_DIR, entry, "package.json")).isFile();
      } catch {
        return false;
      }
    })
    .map((dir) => ({
      dir,
      manifest: JSON.parse(readFileSync(join(PACKAGES_DIR, dir, "package.json"), "utf8")) as Manifest,
    }));
}

describe("sibling dependency ranges in published packages", () => {
  const all = readManifests();
  const publishable = all.filter((p) => !p.manifest.private);
  const publishableNames = new Set(publishable.map((p) => p.manifest.name));

  it("finds the workspace, so a pass below means something", () => {
    // Without this, a broken path makes every assertion vacuously true.
    expect(all.length).toBeGreaterThan(10);
    expect(publishable.length).toBeGreaterThan(5);
    expect(publishableNames.has("@llm-ports/core")).toBe(true);
  });

  it("never pins a published sibling to an exact version", () => {
    const offenders: string[] = [];

    for (const { manifest } of publishable) {
      for (const section of ["peerDependencies", "dependencies"] as const) {
        for (const [dep, range] of Object.entries(manifest[section] ?? {})) {
          if (!publishableNames.has(dep)) continue;
          if (range === "workspace:*") {
            offenders.push(`${manifest.name} -> ${dep} (${section}: "${range}")`);
          }
        }
      }
    }

    // `workspace:*` publishes as an exact version. Use `workspace:^`, which
    // publishes as a caret and is this repository's convention for every other
    // sibling range.
    expect(offenders).toEqual([]);
  });
});
