/**
 * The contract package version, exported as `SPEC_VERSION`. Every event
 * envelope emits this string in its `spec_version` field, so sinks can
 * refuse or migrate events emitted against an older contract version.
 *
 * **This must equal the version in `package.json`.** `tests/version.test.ts`
 * enforces it, so a bump that forgets this file fails in this package before
 * anything publishes.
 *
 * It read `0.1.0-alpha.28` from that release until `1.0.0`, under a comment
 * saying a version-bump script kept it in sync with the manifest. No such
 * script existed. So every event emitted across those releases stamped a
 * contract version several releases behind, which is precisely the field a
 * sink is told to trust. The comment was the defect: it described a guarantee
 * rather than creating one. The test is the guarantee.
 */
export const SPEC_VERSION = "1.0.0";
