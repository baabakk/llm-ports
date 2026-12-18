# @llm-ports/core

## 1.0.1

### Fixed

- **The `@llm-ports/observability-contract` peer range was an exact pin and is now a caret.** This package declared it as `workspace:*`, which publishes as an exact version, so `1.0.0` shipped requiring exactly `observability-contract@1.0.0`. The first patch of that package would have made the peer unsatisfiable for anyone holding both. It now publishes as `^1.0.0`.

  **Nothing else changed.** No behaviour, no exports, no types. If you already resolve both packages at `1.0.0` you are unaffected today; this removes a break that was waiting for the contract package's next patch.

  Harmless until `1.0.0`, because every package shared one version number and so always satisfied an exact sibling pin. Retiring that shared number is what made the pin dangerous.


## 1.0.0

**The surface is settled.** A breaking change in this package now takes a major version and a caret range refuses it automatically.

**Identical to `1.0.0-rc.36`** apart from anything listed below. No feature, no documented behaviour change, no new export. Verified by comparing the published type definitions of both versions.

**Take `^1.0.0`.** The advice to pin an exact version applied while the version was a prerelease and is now reversed.

**This package now carries its own version number.** Every `@llm-ports/*` package was held in lockstep through the prerelease line, so a breaking change anywhere raised the number everywhere. From here each moves on its own changes, and "upgrade them all together" is no longer the advice.

**A gap in this file, stated rather than hidden.** Entries stop at the alpha line and resume here. The releases between were versioned by hand, which is permitted and which stops the per-package changelog generator running, so `alpha.32` through `1.0.0-rc.36` are absent from this file. They are covered in the root [CHANGELOG.md](https://github.com/baabakk/llm-ports/blob/main/CHANGELOG.md), which is the maintained record. Tracked as `TD-LLMPORTS-PER-PACKAGE-CHANGELOGS-STOPPED-AT-ALPHA-31`.


## 0.1.0-alpha.31.1

### Patch Changes

- `RegistryOptions.auth` — authentication state ("which aliases have ever authenticated") is now injectable via a new `AuthBackend` interface, with `InMemoryAuth` as the default implementation. Alpha.30 kept that state as a private per-instance Set, so two Registry instances held independent copies and could classify the same credential differently depending on which authenticated first. Pass one shared backend to several registries to make them agree.

  New exports: `AuthBackend` (type), `InMemoryAuth` (class). `Registry.auth` is public so consumers can inspect or seed the backend.

  Fully additive. A Registry constructed without the option gets its own fresh `InMemoryAuth`, reproducing alpha.30 behavior exactly.

  Scope limit: the interface is synchronous, because `Registry.hasEverAuthenticated()` is a public sync method read inside sync error classification. This closes the several-instances-in-one-process case, not cross-process sharing. See `TD-LLMPORTS-AUTH-STATE-NOT-PLUGGABLE`.

## 0.1.0-alpha.31

### Patch Changes

- Alpha.31 — per-call `operation_id` precedence via `withObservabilityContext(port, ctx)`.

  Alpha.29 shipped `Instrumentation.context.operation_id` as a Registry-level (config-time) pinning slot. That works for setups that want one id per Registry instance, but it doesn't let a caller pin a per-call id — every `RegistryPort.generateText(...)` / `runAgent(...)` / `streamText(...)` invocation minted a fresh id regardless of what the caller wrapped the port with.

  Alpha.31 extends the precedence chain to honor a per-call `ObservabilityContext` attached to the port instance via `withObservabilityContext(port, { operation_id })`. The Registry's five port methods now pass `getObservabilityContext(this)` into `withOperation` / `startOperation`, which check that caller-supplied context first before falling back to Registry-level `Instrumentation.context.operation_id` and finally to a freshly minted id.

  **New precedence chain (any of the three levels may be present or absent):**
  1. `withObservabilityContext(port, { operation_id }).method(...)` — the caller's id lands on every emitted lifecycle event for that call.
  2. Registry-level `Instrumentation.context.operation_id` — the alpha.29 behavior, preserved.
  3. Fresh mint via `newOperationId()` — the pre-alpha.29 behavior, still the default for uninstrumented consumers.

  **API changes.** `startOperation` and `withOperation` each gain an optional final parameter `perCallContext?: ObservabilityContext`. Existing callers who don't pass it see zero behavior change.

  **BEPA unblocker.** BEPA's Plan 58 §5.4 slice 3b (quality-tracker re-key on `operation_id`) was blocked on this change. With alpha.31, BEPA's capability wrappers can pre-mint an id, wrap the port with `withObservabilityContext(getLLMPort(), { operation_id: minted })`, and have that id flow through the full contract lifecycle — enabling cross-store joins between quality-tracker Redis entries, incident-logger `entity_events` rows, and OTel spans by shared `operation_id`.

  **Verified.** 9 new tests in `packages/core/tests/per-call-operation-id.test.ts` cover the four precedence conditions (per-call only, Registry-level only, neither, both) across all five port methods (`generateText`, `generateStructured`, `runAgent`, `streamText`, `streamStructured`), plus a distinct-per-call-ids case. Core 586/586 (was 577 + 9 new). Full workspace green (12 packages, zero regressions).

  **Non-breaking.** Purely additive. Consumers who don't wrap the port for per-call context see identical behavior; the third argument on `startOperation` / `withOperation` is optional and defaults to undefined.

## 0.1.0-alpha.30

### Patch Changes

- Alpha.30 — Streaming instrumentation, adapter-side emission, provider-cache normalization, OpenTelemetry bridge, and SalesCoach call-plan hardening.

  Alpha.30 closes the alpha.29 carve-outs, adds streaming lifecycle emission with `stream_stats`, normalizes provider prompt-cache accounting into the contract's `CacheStats.provider_cache` shape at the Registry boundary, ships adapter-side agent-loop events on the three in-process adapters that own their tool-use loop, refactors the two subprocess adapters (codex, aider) off hand-rolled `sink.emit` blocks onto the shared instrumentation service, and introduces `@llm-ports/telemetry-otel` as a new companion package that bridges every contract event into OpenTelemetry gen_ai spans + metrics.

  **Also in-scope from SalesCoach's alpha.29-shipped TDs.** The auth-track and timeout-track fixes (§2.1 / §2.2 / §2.3 of the alpha.30 plan) shipped in earlier alpha.30 pre-release commits: `defaultShouldFallback` walks on `AuthenticationError` iff `!hasEverAuthenticated`, `probeCredentials` gains an opt-in two-tier `probeWithGenerationFallback` mode, per-attempt timeout is a 4-step precedence chain (call → task → Registry → undefined), and diagnostic fields (`response_char_count`, `response_preview` gated by `CapturePolicy`) land on every `llm.attempt.completed`. SalesCoach's `TD-LLM-AUTH-ERROR-KILLS-THE-WHOLE-CHAIN` and `TD-CALLPLAN-CHAIN-TIMEOUT-STARVATION` both close on bump.

  **Scope in this release** (per `plans/alpha.30-adapter-emission-streaming-otel-and-callplan-hardening.md`).

  **§2.4 Adapter-emission scaffold.** `resurrectOperationContext(port)` retrieves the running `OperationContext` when the Registry (or a direct-caller `withObservabilityContext`) plumbed one down via an opaque `operation_handle` on `ObservabilityContext`. `withObservabilityContext`'s proxy now binds methods to the receiver (the wrapped proxy) so `this` inside an adapter method resolves to the instance the context is registered against — that's what makes `resurrectOperationContext(this)` inside `runAgent` walk back to the outer op. Non-breaking: destructured method calls still work because the receiver at bind time is the proxy.

  **§2.5 Codex + aider refactor.** Both subprocess adapters now compose `withOperation` + `withAttempt` from `@llm-ports/core` instead of duplicating `sink.emit(buildEvent(...))` blocks. `AttemptWorkResult` is populated with usage, cost, `responseCharCount`, `responsePreviewSource`; `opCtx.resultSummary = { exit_code }` preserves the pre-refactor codex/aider signal on `llm.operation.completed`. Spawn errors wrap as `AdapterInternalError` inside the withAttempt work so emitted `llm.attempt.failed` events keep `cause_category: "port_internal"`; external behavior (caller sees `ProviderUnavailableError` re-throw) is unchanged. **Closes** `TD-ALPHA29-ADAPTER-EMIT-DEFERRED`.

  **§2.5 Agent-loop events (openai, anthropic, google).** The three in-process adapters that own their runAgent tool-use loop now call `resurrectOperationContext(this)` at the top and emit `agent.step.started` + `agent.step.completed` per LLM turn and `agent.tool.called` + `agent.tool.returned` per tool call. Digests use SHA-256 (via a new `sha256Hex` re-export from `@llm-ports/core`) so tool arguments + results are content-free by default. All events land under the outer operation_id so aggregating sinks see the full step + tool tree under one span. **Closes** `TD-ALPHA29-AGENT-STEP-EVENTS-DEFERRED`.

  **§2.6 Provider-cache normalization.** Native `TokenUsage.cacheReadTokens` / `.cacheWriteTokens` fields fold into `CacheStats.provider_cache` on `llm.attempt.completed` via one shared helper: `read >= input && input > 0` → `"hit"`; `0 < read < input` → `"partial"`; `read == 0 && any field reported` → `"miss"`; neither field reported → omit. OpenAI (`prompt_tokens_details.cached_tokens`), Anthropic (`cache_read_input_tokens` + `cache_creation_input_tokens`), and Google (`cachedContentTokenCount`) all funnel through the same shape. Consumers no longer need per-adapter branching on cache accounting.

  **§2.7 Streaming instrumentation.** `streamText` / `streamStructured` on the Registry now emit the same operation + attempt lifecycle as non-streaming methods, with `AttemptCompletedData.stream_stats` attached to the natural-completion `llm.attempt.completed`: `ttft_ms`, `total_stream_duration_ms`, `chunk_count`, `inter_chunk_latency_p50_ms` / `_p99_ms` (from real per-chunk timings; percentiles omit when only one chunk was yielded), and `termination: "complete" | "aborted" | "error"`. New `llm.stream.chunk` event fires per chunk when `CapturePolicy.stream_chunk_capture === "full"`; `chunk_content` on the event is additionally gated by the content policy (matches the `response_preview` gate). TTFT is measured from the first pull on the outer wrapper — accurately captures adapter setup + first-token latency.

  Streaming needed a manual-hatch pair to complement the wrap-around form since completion is spread across consumer iteration: `startOperation`, `completeOperation`, `failOperation`, `cancelOperation` compose with the existing `startAttempt` / `completeAttempt` / `failAttempt` hatches. `withOperation` is refactored to use them internally so both wrap-around and streaming callers share one emission path.

  Provider cache derivation for streams reads `StreamCompleteMetadata.usage` inside the shared `closeStreamedAttempt` helper so streamed attempts land the same `cache_stats` consumers see on non-streaming methods.

  **§2.8 `@llm-ports/telemetry-otel@0.1.0-alpha.30` — new publishable package.** `createOtelSink({ tracer, meter? })` bridges every contract lifecycle event into OTel spans + metrics per the [gen_ai semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/). Zero runtime dependencies — the package declares its own minimal `Tracer` / `Meter` interfaces as a strict subset of `@opentelemetry/api` v1, and consumers pass their real OTel tracer / meter (structural match). Metrics are optional: pass `meter` to emit `gen_ai.client.token.usage`, `gen_ai.client.operation.duration`, `gen_ai.client.cache.read_tokens`; omit for tracing-only mode. Stream chunks and agent events map to `Span.addEvent("gen_ai.stream.chunk", ...)` and `Span.addEvent("gen_ai.agent.step.*"/".tool.*", ...)`; toggle via `emitStreamChunkEvents` / `emitAgentEvents` (default true, disable to bound span size for high-chunk-count streams).

  **Verification.** 60+ new alpha.30 vitest cases across 5 new test files:
  - `has-ever-authenticated.test.ts` (17 cases) — §2.1 auth policy.
  - `probe-credentials-and-auth-fallback-cause.test.ts` (15 cases) — §2.1 probe + walk cause.
  - `timeout-granularity.test.ts` (10 cases) — §2.2 / §2.3 timeout precedence chain.
  - `diagnostic-fields.test.ts` (12 cases) — §2.3 response_char_count + response_preview.
  - `adapter-emission-scaffold.test.ts` (8 cases) — §2.4 opaque handle + resurrect.
  - `agent-event-helpers.test.ts` (13 cases) — §2.5 four helpers.
  - `stream-stats.test.ts` (14 cases) — §2.7 contract additions.
  - `stream-instrumentation.test.ts` (13 cases) — §2.7 core-side wrap.
  - `cache-normalization.test.ts` (9 cases) — §2.6 provider-cache normalization.
  - `agent-events-integration.test.ts` (3 cases) — §2.5 end-to-end resurrection.
  - `@llm-ports/telemetry-otel` `sink.test.ts` (15 cases) — §2.8 OTel semconv mapping.

  Core 577/577 (was 425 at start of alpha.29). Contract 309/309. Codex 41/41. Aider 26/26. OpenAI 247/247. Anthropic 76/76. Google 63/63. Telemetry-OTel 15/15. Ollama 40/40. Vercel 24/24. Capabilities 72/72. Eval 37/37. Migrate 9/9. Full workspace green.

  **Non-breaking for existing consumers.** No public API removed. Every new surface is additive: `AttemptWorkResult.streamStats`, `AttemptWorkResult.cacheStats`, `AttemptMetrics.cacheStats`, four manual operation hatches, four agent-event emit helpers, `resurrectOperationContext`, `emitStreamChunk`, `sha256Hex` / `hmacSha256Hex` re-exports from core. The `withObservabilityContext` proxy binding change from target to receiver preserves the behavior every existing test exercises (recorder-style method-call verification) — the change only opens the door for adapters to resurrect the outer op context via `this`.

- Updated dependencies
  - @llm-ports/observability-contract@0.1.0-alpha.30

## 0.1.0-alpha.29

### Patch Changes

- Alpha.29 — Runtime instrumentation (Registry-only) + fingerprint compute + evaluation store + SalesCoach task-type fix.

  Alpha.29 wires the alpha.28 observability contract into the actual retry/fallback paths inside the Registry, adds prompt-fingerprint compute at the Registry's call site, ships a new evaluation-storage package, and closes the SalesCoach-reported task-type case-mismatch bug in the Registry lookup.

  **Scope in this release (per `plans/alpha.29-runtime-instrumentation.md`).**
  - **Shared instrumentation service (`packages/core/src/instrumentation.ts`).** One module owns event construction, ID lifecycle, timing, and error handling for the contract lifecycle. Public API: `withOperation(instrumentation, params, work)` for the outer wrap, `withAttempt(opCtx, params, work)` for each provider attempt, `emitRetryScheduled` / `emitFallbackSelected` for Registry-only events, `startAttempt` / `completeAttempt` / `failAttempt` for the manual escape hatch, `maybeComputeFingerprint(opCtx, request)` for opt-in fingerprint compute. Sink failures are always caught to preserve the "observability never breaks the primary path" rule.
  - **Registry wire-up (`packages/core/src/registry/registry.ts`).** New `RegistryOptions.instrumentation?: Instrumentation`. When configured, `generateText`, `generateStructured`, and `runAgent` emit the full contract lifecycle: `llm.operation.started` → per-attempt `llm.attempt.started` + `llm.attempt.completed`/`.failed` → `llm.fallback.selected` on chain advancement → `llm.operation.completed`/`.failed`/`.cancelled`. Streams (`streamText`, `streamStructured`) are not instrumented yet; alpha.30 wires the streaming path.
  - **Registry-exclusive events.** `llm.attempt.retry_scheduled` and `llm.fallback.selected` fire from the Registry's fallback loop with `RetryReason` / `FallbackCause` from the contract's enums.
  - **Prompt fingerprint compute (`@llm-ports/observability-contract` + `@llm-ports/core`).** New optional `AttemptCompletedData.request_fingerprint` field on the contract's `attempt.completed` shape (also added to the Zod schema). New `Instrumentation.fingerprint?: FingerprintPolicy` opt-in on the shared service. When set, the Registry computes a `RequestFingerprint` once per operation (before any attempt runs) and attaches it to every `attempt.completed` emission. Off by default per the contract's `CapturePolicy.fingerprint` default. Deterministic: two calls with the same request produce identical `message_hash` and `request_hash`.
  - **`@llm-ports/eval@0.1.0` — new publishable package.** Durable storage for post-hoc evaluations (LLM-judge scores, human annotations, rule-based verdicts) keyed on the alpha.28 `EvaluationRef` shape. Ships an in-memory store (default, no dependencies) and an opt-in SQLite backend (peer-dep on `better-sqlite3`). Both implement the same `EvaluationStore` interface: `write`, `get`, `find` (with `EvaluationQuery` filters), `count`, `close`. Dedup semantics: `evaluation_id` primary; `idempotency_key` takes precedence when set. `toObservabilitySink(store)` bridges the store to the contract's `ObservabilitySink` — forwarded events with `event_type === "evaluation.recorded"` land in the store; all other events are silently ignored.
  - **SalesCoach task-type case-mismatch fix.** Root cause: `packages/core/src/registry/config.ts:85` lowercases and hyphenates env-var suffixes at parse time (`LLM_TASK_ROUTE_STRUCTURED_OUTPUT` → `"structured-output"`), but pre-alpha.29 the Registry's lookup did string-identity matching against the caller-supplied `taskType` and silently fell through to `"general"` on miss. Fix: new `normalizeTaskType` helper is now applied at both the parse site and the two Registry lookup sites (`selectModel` line 298, `selectViableChain` line 424), so uppercase-underscored and mixed-case task types all resolve to the same route. When the normalized lookup still misses and the fallback to `"general"` fires, a warn-once through the shared `WarningState` surfaces the silent drift. SalesCoach TD `TD-LLM-TASKTYPE-CASE-MISMATCH-SILENT-GENERAL-FALLBACK` closes when consumers bump to alpha.29.
  - **New helpers.** `warnOnce(state, key, message)` sits alongside `warnDeprecated` in `packages/core/src/utils/deprecation.ts` — same dedup + suppression + handler infrastructure, generic message shape.

  **Scope carved out (per plan §7 scope-adjustment, filed to `TECH-DEBT.md`).**
  - Adapter-level operation/attempt emission deferred to alpha.30. The plan's original model ("Registry wraps operations, adapters wrap attempts, `opCtx` flows through as a first-class argument") required either a breaking change to `LLMPort` method signatures or leaky abstraction through `withObservabilityContext`. Alpha.29 ships Registry-only instrumentation instead. Consumers who bypass the Registry and import a raw in-process adapter directly see no contract events yet. Filed as `TD-ALPHA29-ADAPTER-EMIT-DEFERRED` with two candidate designs for alpha.30 to pick between.
  - Provider cache normalization (§2.4) and agent step + tool events (§2.5) both require adapter-level emission and move to alpha.30 alongside the adapter wiring. Filed as `TD-ALPHA29-AGENT-STEP-EVENTS-DEFERRED`.
  - Streaming instrumentation (§2.5 / §5.3), OTel semconv adapter (§5.3), and persistence backends beyond SQLite (§5.4) all remain on the original alpha.30 / alpha.31 schedule.

  **Verification.** 88 new alpha.29 vitest cases across 4 test files. Core test suite 476/476 green (was 425 pre-alpha.29). Eval package 37/37 green. Full workspace test suite green with zero regressions across existing packages. `pnpm -r --workspace-concurrency=1 build` clean.

  **Non-breaking for existing consumers.** No public API removed. New surfaces are additive: `RegistryOptions.instrumentation`, `AttemptCompletedData.request_fingerprint`, `Instrumentation.fingerprint`. Existing callers see identical behavior when they don't opt into the new fields.

- Updated dependencies
  - @llm-ports/observability-contract@0.1.0-alpha.29

## 0.1.0-alpha.28

### Patch Changes

- Alpha.28 — Observability contract foundation + subprocess-driven agent adapters (Plan 58 §5.1).

  Alpha.28 is a **contract-foundation** release. It establishes the LLM observability data model as a standalone package that non-port callers can consume without pulling in the registry, wires the port surface to carry caller-supplied observability context, and mounts two subprocess-driven agent runtimes (codex, aider) behind the standard `LLMPort.runAgent` surface. Runtime instrumentation (adapters emitting events from live retry/fallback paths), streaming instrumentation, and persistence backends are deferred to alpha.29 → alpha.31.

  **New packages.**
  - `@llm-ports/observability-contract` — standalone data contract. Zero peer dependency on `@llm-ports/core`. Ships: the `ObservabilityEvent<TType, TData>` envelope with `spec_version` / `event_id` / `event_type` / `occurred_at` / `emitted_at` / `source` / `operation_id` / `attempt_id` / `parent_operation_id` / `trace_context` / `sequence` / `data`; `CorrelationContext` + `ObservabilityContext` (splits logical operation identity from physical attempt identity); the `ObservabilitySink { emit(event) }` interface plus `noopSink` and `createCollectingSink()`; W3C Trace Context + Baggage (string-header form, ≤64 members, ≤8192 bytes); nanoid-based `newEventId` / `newOperationId` / `newAttemptId` / `newEvaluationId`; 9 lifecycle event types (`llm.operation.started` / `attempt.started` / `attempt.completed` / `attempt.failed` / `operation.completed` / `operation.failed` etc.) + 4 agent-step event types; `ErrorInfo` shape + `CauseCategory` (8 values) + static `ERROR_TYPE_TO_CATEGORY` map; nested `CacheStats { provider_cache?, semantic_cache? }`; `RequestFingerprint` canonicalization rules v1 (NFC, LF, sorted keys, 16 allowed request keys) + `sha256Hex` / `hmacSha256Hex` (rejects <16 UTF-8 byte keys); `EvaluationRef` + `EvaluationTarget` discriminated union (7 kinds) + `EvaluationScore` discriminated union (4 types); `CapturePolicy` contract (content, fingerprint, baggage_allowlist, error_body_capture, stream_chunk_capture, redactor) + `DEFAULT_CAPTURE_POLICY` + `PERMISSIVE_CAPTURE_POLICY`; full Zod schema catalog + `eventSchemaFor()` factory; `buildEvent` / `emitLifecycleEvent` / `emitEvaluation` / `emitRaw` emitter helpers; golden vectors JSON for cross-implementation fingerprint validation.
  - `@llm-ports/adapter-codex` — subprocess-driven adapter for OpenAI Codex CLI. Wraps `codex exec --json --cd DIR -m MODEL -s SANDBOX PROMPT` as an in-process `LLMPort.runAgent` implementation. Parses codex's line-delimited JSON output for token usage + final text. Emits the 4-event contract lifecycle via a caller-supplied `ObservabilitySink`. `providerExtras.codex.workingDirectory` is required; `sandbox` / `autoApprove` / `model` / `imageFiles` are optional. `generateText` / `generateStructured` / `streamText` / `streamStructured` throw `AdapterInternalError`. **Shape A (passthrough governance)**: the operator supplies codex with its own OpenAI credentials via env vars or `~/.codex/auth.toml`; `@llm-ports` does NOT route codex's LLM traffic. The port owns lifecycle observability and orchestration.
  - `@llm-ports/adapter-aider` — subprocess-driven adapter for the Aider CLI. Wraps `aider --no-stream --yes-always --message "<prompt>" [files...]` with `cwd` set to the caller-supplied `workingDirectory`. Same 4-event lifecycle emission. `providerExtras.aider` accepts `files` / `model` / `editFormat` / `yesAlways` / `verbose` / `mapTokens`. Same non-runAgent method behavior as codex. Token usage + cost reported as zeros for alpha.28; richer accounting deferred to alpha.29 runtime instrumentation. Same Shape A passthrough governance.

  **Core additions (`@llm-ports/core`).**
  - **`withObservabilityContext(port, context)`** — Proxy-based scoped-port wrapper. Merges caller-supplied `CorrelationContext` + `TraceContext` + `Baggage` into a port-scoped context that adapters can retrieve via `getObservabilityContext(port)`. WeakMap-stored. Enables long-horizon agent runs to thread a single `operation_id` across many `attempt_id` retries + fallbacks. §4.2 of Plan 58.
  - **Three new typed error classes**: `CreditExhaustionError` (provider returned 402 / insufficient balance — walk-worthy for fallback), `ProviderMalformed400Error extends BadRequestError` (400 caused by the provider's request-schema drift, not caller error — walk-worthy for fallback), `AdapterInternalError` (adapter-internal JS runtime error — abort-worthy, not fallback-worthy).
  - **`defaultShouldFallback(err)` walk-table policy function** — canonical shouldFallback semantics. Walk-worthy: `RateLimitError`, `ServiceUnavailableError`, `CreditExhaustionError`, `ProviderMalformed400Error`, `ContextWindowExceededError`, `ContentPolicyViolationError`, `ImageTooLargeError`, `ContentBlockUnsupportedError`. Abort-worthy: `AuthenticationError`, generic `BadRequestError`, `AdapterInternalError`, `InvalidImageUrlError`, contract errors.

  **Core fixes.**
  - **TD-LLMP-16**: `wrapProviderError` now propagates `modelId` into `ContextWindowExceededError` and `ContentPolicyViolationError`, closing a gap where downstream retry decisions couldn't see which model tripped the constraint.
  - **TD-LLMP-17**: `runAgent` gets a defensive `tools: {}` default when the caller omits the field, and `wrapProviderError` isolates local JS runtime errors (`TypeError`, `ReferenceError`, `SyntaxError`) as `AdapterInternalError` rather than misclassifying them as provider errors.
  - **TD-LLMP-18**: `attemptValidationRepair` normalizes Unicode confusables (hyphens U+2010..U+2015 / U+2212 / U+FF0D → ASCII '-', curly quotes → ASCII, Unicode spaces → ASCII space) on `invalid_enum_value` retries before falling back to the reprompt path. Reduces retry loops when a provider emits visually-identical-but-code-point-distinct enum values.

  **Scope not in this release** (per Plan 58 §5.2–§5.4).
  - Runtime instrumentation (adapters emitting `attempt.completed` / `attempt.failed` / `operation.*` from live retry/fallback paths). Alpha.29.
  - Streaming instrumentation + full OpenTelemetry integration. Alpha.30.
  - Persistence backends (SQLite / ClickHouse / OTel exporter). Alpha.31.
  - BEPA + ADW cutovers to the new contract. Alpha.31.

  **Verification.** Full workspace build + typecheck green. Per-package tests: `@llm-ports/adapter-codex` 41/41 (12 shape + 29 internals); `@llm-ports/adapter-aider` 26/26 (12 shape + 14 internals); `@llm-ports/observability-contract` full Zod schema catalog + golden-vector cross-check. Zero regressions in existing packages.

  **Non-breaking for existing consumers.** No public API removed. New exports are additive. `withObservabilityContext` is optional; existing ports that don't opt in behave unchanged.

- Updated dependencies
  - @llm-ports/observability-contract@0.1.0-alpha.28

## 0.1.0-alpha.27

### Patch Changes

- Alpha.27 — Legacy fields removed. **BREAKING (removal).** The two-cycle deprecation window opened in alpha.26 is now closed.

  **Removed:**
  - `GenerateTextOptions.instructions?: string`
  - `GenerateTextOptions.prompt?: MessageContent`
  - Same three fields (`instructions?`, `prompt?`) from `GenerateStructuredOptions`, `StreamTextOptions`, `StreamStructuredOptions`.
  - Registry-side dual-population (`populateLegacyFieldsFromMessages`) that synthesized legacy fields from `messages` for alpha.26 backwards-compat.
  - The specific `warnDeprecatedLegacyInput` verb (replaced by generalized `warnDeprecated`; see below).

  **Required (was optional in alpha.26):**
  - `messages: LLMMessage[]` on all four generation methods.

  **Renamed (public helper):**
  - `warnDeprecatedLegacyInput(state, method)` → `warnDeprecated(state, details)`. New signature accepts a `DeprecationDetails` object (`{ what, where, removalVersion?, migrationUrl? }`). The runtime behavior is identical (method-only dedup, `suppressDeprecationWarnings`, `deprecationWarningHandler` routing); the new signature is domain-agnostic and reusable for any future deprecation cycle. `WarningState` + `createWarningState` unchanged.

  **New (error class):**
  - `NonContiguousSystemError extends LLMPortError`. Adapter-anthropic and adapter-google throw this when a system-role message appears mid-conversation (after any user or assistant message). Both providers structurally reject non-leading system messages via their top-level `system` / `systemInstruction` fields; the adapter fails loudly at the boundary rather than silent flattening. Ollama, Vercel, OpenAI pass mid-conversation system messages through inline (their providers tolerate them).

  **Adapter migration (Blocker 1 of the release):**

  All four legacy adapters (Ollama, Vercel, Anthropic, Google) now consume `options.messages` natively:
  - **Ollama** — pass-through via `toOllamaMessages(options.messages)`.
  - **Vercel** — `resolveMessagesForVercel` folds leading system into the SDK's top-level `system` field; per-message multimodal preserved.
  - **Anthropic** — `resolveMessagesForAnthropic` folds leading system into the top-level `system` field; throws `NonContiguousSystemError` on non-leading system.
  - **Google** — `resolveMessagesForGoogle` folds leading system into `systemInstruction`; throws `NonContiguousSystemError` on non-leading system.

  Adapter-openai already consumed `messages` natively as of alpha.26; the alpha.27 changes simplify its `resolveMessagesFromCallOptions` (no more legacy-shape fallback branch).

  **Migration for consumers who missed the alpha.26 window:**

  TypeScript now errors:

  ```
  error TS2353: Object literal may only specify known properties, and 'prompt' does not exist in type 'GenerateTextOptions'.
  ```

  Follow the [alpha.25 → alpha.26 migration guide](https://github.com/baabakk/llm-ports/blob/main/docs/migration/alpha-25-to-alpha-26.md) for the migration paths, then bump to alpha.27:
  - Mechanical: `messages: toMessages(instructions, prompt)`.
  - Idiomatic: `messages: [sys(instructions), usr(prompt)]`.
  - Native multi-turn: `messages: conversationHistory`.

  Also see [alpha.26 → alpha.27 migration guide](https://github.com/baabakk/llm-ports/blob/main/docs/migration/alpha-26-to-alpha-27.md).

  **Package versions:**

  Six publishable packages bumped to `0.1.0-alpha.27`. `@llm-ports/capabilities` stays at `0.1.0-alpha.26.1` (unchanged; migrated internally in the alpha.26.1 hotfix).

  **Test coverage:**

  886 tests pass across the workspace (was 888 at alpha.26.1; net delta from removing the 5 alpha.26 dual-shape tests + adding 4 new alpha.27 `warnDeprecated` tests). Zero regressions.

  **Timeline:**
  - alpha.26 (deprecation announced): 2026-07-02
  - alpha.26.1 (capabilities internal migration hotfix): 2026-07-03
  - alpha.27 (fields removed): 2026-07-22

  **Coming next:**
  - **Alpha.28** "Reliability + observability polish" — [Planning #64](https://github.com/baabakk/llm-ports/discussions/64) — target 2026-08-05
  - **Alpha.29** "Capability factory ergonomics" — [Planning #65](https://github.com/baabakk/llm-ports/discussions/65)
  - **Alpha.30** "Persistent backends + caching" — [Planning #66](https://github.com/baabakk/llm-ports/discussions/66)
  - **Alpha.31** "Local runtime + orchestration" — [Planning #67](https://github.com/baabakk/llm-ports/discussions/67)

## 0.1.0-alpha.26

### Patch Changes

- Alpha.26 — API unification (canonical `messages` input). **BREAKING in alpha.27** — this release adds the canonical shape alongside the deprecated fields; alpha.27 removes the deprecated fields.

  **The change.** The four generation methods (`generateText` / `generateStructured` / `streamText` / `streamStructured`) now accept a canonical `messages: LLMMessage[]` input, aligning with `runAgent`'s existing shape and every provider's native protocol. The legacy `{ instructions, prompt }` shape is `@deprecated` and will be removed in alpha.27.

  ```ts
  // Before (alpha.25 and earlier)
  port.generateText({
    taskType: "triage",
    instructions: SYSTEM_PROMPT,
    prompt: userInput,
  });

  // After (alpha.26 mechanical, via shim — one-line change per site)
  import { toMessages } from "@llm-ports/core";
  port.generateText({
    taskType: "triage",
    messages: toMessages(SYSTEM_PROMPT, userInput),
  });

  // After (alpha.26 idiomatic, via helpers)
  import { sys, usr } from "@llm-ports/core";
  port.generateText({
    taskType: "triage",
    messages: [sys(SYSTEM_PROMPT), usr(userInput)],
  });

  // After (alpha.26 native multi-turn — previously unavailable)
  port.generateStructured({
    taskType: "interview-turn",
    schema: InterviewTurnSchema,
    messages: conversationHistory, // full context with alternating roles
  });
  ```

  **Why.** Every provider's actual API speaks `messages: Message[]` natively. The `{ instructions, prompt }` compression was a defensible design when most calls were single-turn, but consumers with multi-turn workloads (chat, interview agents, coaching workflows) had three bad workarounds — roll history into a `prompt` string (loses role fidelity), abuse `runAgent` with `tools: {}` (semantically broken), or reach past the port via `providerExtras` (kills the abstraction). None acceptable. Aligning the port with the underlying protocol fixes this and matches `runAgent`'s existing shape.

  **Migration shim + convenience helpers.** Ship in `@llm-ports/core`:
  - `toMessages(instructions?, prompt): LLMMessage[]` — mechanical migration for the legacy shape.
  - `sys(content: string): LLMMessage` — idiomatic system message constructor.
  - `usr(content: MessageContent): LLMMessage` — idiomatic user message constructor.

  **Four new errors** exported from `@llm-ports/core`:
  - `MessagesRequiredError` — neither `messages` nor `prompt` supplied.
  - `EmptyMessagesError` — `messages` array is empty.
  - `MessagesConflictError` — both `messages` AND legacy fields supplied (ambiguity is a caller bug).
  - `PromptRequiredError` — `toMessages()` called with no prompt.

  **Deprecation warning UX.** Single-line `console.warn` per method per Registry when the legacy shape is used. Method-only dedup — a consumer with 50 legacy call sites across all four methods gets 4 warnings total (one per method), enough signal to trigger a migration audit without flooding logs.

  Opt out for mid-migration:

  ```ts
  const registry = createRegistryFromEnv({
    suppressDeprecationWarnings: true, // alpha.26+; removed in alpha.27
  });
  ```

  Structured logging:

  ```ts
  const registry = createRegistryFromEnv({
    deprecationWarningHandler: (msg) => logger.warn({ deprecation: true, msg }),
  });
  ```

  **Registry-side normalization.** The `RegistryPort` normalizes both shapes before adapter dispatch: canonical → pass-through; legacy → synthesize `messages = toMessages(instructions, prompt)` + emit deduped warning. The adapter always sees `options.messages` after normalization.

  **Adapter changes.** `adapter-openai` reads from `options.messages` when set (Registry-normalized path), with a graceful fallback to `{ instructions, prompt }` for consumers that bypass the Registry and call the adapter directly. System-role messages at the start of the array are extracted and concatenated as `instructions` for consistent per-provider handling. Non-contiguous system messages pass through inline (OpenAI supports them as boundary markers).

  **runAgent unchanged.** It already accepted `messages`. Consumers using `runAgent` see zero migration impact.

  **Test coverage.** 881 tests pass across the workspace (was 864 at alpha.25; +17; zero regressions):
  - Helper + shim tests (toMessages, sys, usr, error paths)
  - Canonical messages-flow tests (Registry → adapter passing verbatim)
  - Legacy-path tests (deprecation warning fires, dedups, respects suppression)
  - Error-path tests (all four new errors)
  - All existing alpha.25 tests continue to pass unchanged

  **Timeline.**
  - **alpha.26** (this release): both shapes work. Deprecation warnings on legacy.
  - **alpha.27** (~2 weeks): legacy fields removed. TypeScript compilation error if consumers haven't migrated.

  See the [alpha.25 → alpha.26 migration guide](https://github.com/baabakk/llm-ports/blob/main/docs/migration/alpha-25-to-alpha-26.md) for full details, worked examples for all four methods, and the FAQ.

## 0.1.0-alpha.25

### Patch Changes

- Alpha.25 — Observability surface + reliability hardening. Three additive features, zero breaking changes.

  **1. `refs?: Record<string, ArtifactRef>` on every call (issue #53).** A consumer-owned, keyed map of artifact references that flows through to every observability event (`onCost`, `onTokenUsage`, `onFallback`, `onCacheHit`, `onValidationRetry`) unchanged. Perfect for prompt versioning, cost attribution by tenant / project / experiment / session, or any versioned-artifact identity you want stamped onto trace. Not validated, not sent to the model, not read by adapters — pure trace metadata.

  ```ts
  import type { ArtifactRef } from "@llm-ports/core";
  port.generateStructured({
    taskType: "extract",
    prompt: input,
    schema: MySchema,
    refs: {
      prompt: { key: "extractor-v3", version: 3, hash: "sha256:..." },
      tenant: { key: "acme-corp" },
      session: { key: "sess-abc123" },
    },
  });
  ```

  **2. `runtimeFallback: "aggressive"` preset (issue #54, LP-REQ-01).** The opinionated classifier three consumers rebuilt by hand (BEPA Plan 29, HomeSignal, SalesCoach Plan 30). Walks the chain on `RateLimitError`, `EmptyResponseError`, `ContextWindowExceededError`, `BadRequestError` matching credit-exhaustion body patterns, and raw 5xx status codes — in addition to the default `ProviderUnavailableError`. Does NOT walk on `AuthenticationError`, generic `BadRequestError`, or `ContentPolicyViolationError`. Exports `aggressiveShouldFallback` and `AGGRESSIVE_CREDIT_EXHAUSTION_PATTERNS` for reuse.

  ```ts
  const registry = createRegistryFromEnv({
    adapters: {
      /* ... */
    },
    runtimeFallback: "aggressive", // NEW
  });
  ```

  **3. Streamed cost surfacing (issue #55).** `onCost` and `onTokenUsage` now fire once per stream at natural completion for `streamText` and `streamStructured`. Adapter-openai enables it by default via `stream_options: { include_usage: true }`; opt out with `createOpenAIAdapter({ streamUsage: false })` on compat providers that reject the field. Mid-stream errors and consumer-cancelled streams (via `AbortSignal`) do NOT emit — matches the "cost recorded only on success" contract. Other adapters follow in patch releases.

  **Test coverage.** 864 tests pass across the workspace (was 828; +36; zero regressions):
  - 8 refs tests
  - 23 aggressive-fallback tests (positive + negative per error class + Registry integration)
  - 5 streamed-cost tests

  **Alpha.26 planning.** The next release will be a **BREAKING API unification**: the four generation methods (`generateText` / `generateStructured` / `streamText` / `streamStructured`) will move from `{ instructions, prompt }` to a canonical `messages: LLMMessage[]` input. A `toMessages()` migration shim lands in alpha.26; removal in alpha.27. See the alpha.26 planning discussion for the full plan.

  See the [alpha.24 → alpha.25 migration guide](https://github.com/baabakk/llm-ports/blob/main/docs/migration/alpha-24-to-alpha-25.md) for full details.

## 0.1.0-alpha.24

### Minor Changes

- `deriveValidationRetryFromAdapterRetry` helper — closes the alpha.21-deferred `onValidationRetry` Registry-level emission.

  ## What changed

  ```ts
  import { createRegistryFromEnv, deriveValidationRetryFromAdapterRetry } from "@llm-ports/core";
  import { createOpenAIAdapter } from "@llm-ports/adapter-openai";

  const registry = createRegistryFromEnv({
    // ...
    observability: {
      onValidationRetry: (e) => myMetrics.validationRetries.inc({ model: e.modelId }),
    },
  });

  const adapter = createOpenAIAdapter({
    apiKey: process.env.OPENAI_API_KEY!,
    onRetry: deriveValidationRetryFromAdapterRetry(registry, {
      userOnRetry: (e) => myLogger.warn("retry", e), // optional chaining
    }),
  });
  ```

  The Registry can't intercept adapter-internal retries (adapters are constructed independently). The helper produces an `OnRetry` callback that filters for `reason === "validation-feedback"` events and forwards them to the Registry's `observability.onValidationRetry` hook. Optionally chains with a user-supplied adapter-level `onRetry`.

  ## Why a helper, not Registry magic

  Three rejected alternatives:
  1. **Magic interception** — would require a new contract on `AdapterRegistration` so the Registry could intercept retries after adapter construction. Bigger surface, brittle.
  2. **Make the user wire it manually** — verbose, error-prone. Users already wire `onRetry` filters by hand for the other reasons.
  3. **Defer again** — three releases is enough.

  The helper is the minimal-surface answer: opt-in, composable, makes the Registry-level hook actually useful without breaking changes to the existing contract.

  ## Caveats (documented)

  The adapter-level `RetryEvent` doesn't carry `maxAttempts` or `operation`, so the helper:
  - Sets `maxAttempts` to `event.attempt + 1` (best-known lower bound)
  - Defaults `operation` to `"generateStructured"` (validation-feedback only fires from structured-output paths, so correct in practice; override via `opts.operation` if needed)
  - Sets `cause` to `"schema-mismatch"` unconditionally (adapter doesn't distinguish parse errors from schema errors today)
  - Forwards `event.cause` (the Zod issues array) into `ValidationRetryEvent.issues`

  ## Tests

  11 new tests covering: forwards validation-feedback events, ignores other reasons, chains with user callback, user receives ALL reasons, swallows user errors, no-op when hook absent, operation override honored, issues forwarded, maxAttempts derivation.

  ## Backwards compatibility

  Additive. The Registry's `observability.onValidationRetry` hook surface was already defined in alpha.21 (type-only); this helper makes it actually fire. Existing code that filtered the adapter's `onRetry` hook directly for `reason === "validation-feedback"` keeps working unchanged.

## 0.1.0-alpha.23

### Minor Changes

- Adds `RegistryOptions.perAttemptTimeoutMs` (alpha.23+) and extends `RetryReason` with two new discriminators for the alpha.23 adapter-openai rescue paths.

  ## `RegistryOptions.perAttemptTimeoutMs`

  When set, every provider attempt inside `walkChain` is wrapped in an `AbortController` + timer. On timeout, the abort propagates to the adapter's HTTP client; the adapter throws `ProviderUnavailableError`; the Registry's `shouldFallback` catches it and walks to the next provider with a fresh timer.

  ```ts
  const registry = createRegistryFromEnv({
    env: process.env,
    adapters: {
      /* ... */
    },
    perAttemptTimeoutMs: 30000, // 30s cap per provider
  });
  ```

  **Per-attempt (not chain-wide).** Each provider gets its own budget. A 30s timeout against a 3-provider chain caps total wall-clock at ~90s, but any single provider can't exceed 30s. Critical for routing around reasoning models that grind on hidden chain-of-thought without erroring.

  **Composes with caller-supplied `signal`.** BOTH the timeout and the caller's abort fire the same wrapped controller; the shorter trigger wins. When `perAttemptTimeoutMs` is undefined AND there's no user signal, the wrapper is a pass-through (no AbortController created).

  **Empirical motivation:** ADW production wedge 2026-06-19T15:40 UTC — mimo-parasail hit reasoning-starvation, retry expanded budget, model grinded silently for 3+ minutes with no timeout/failover. The AbortSignal infrastructure was already in place; this helper makes the per-attempt timeout pattern ergonomic.

  ## `RetryReason` extension

  Two new discriminator values added to the existing `RetryReason` union:
  - `"harmony-tool-call-extracted"` — adapter recovered a tool call from a harmony `message.reasoning_content` channel that the standard `tool_calls` array missed (observability only; no retry was performed)
  - `"zero-tool-call-prose-retry"` — adapter retried with a corrective system message after the model emitted prose without making any tool call despite tools being available

  Used by `@llm-ports/adapter-openai@0.1.0-alpha.23+` in its ASK 1 and ASK 2 paths. Consumers wanting to distinguish "was rescued" from "clean zero-output" can filter the existing adapter `onRetry` hook on these reason values.

  ## Tests
  - 8 new core tests for `perAttemptTimeoutMs` (hanging provider falls back, fast provider passes through, no timeout = backwards-compat, user signal composes, NOT chain-wide, emits `onFallback` correctly, public field exposure)
  - 295 core tests pass total (was 287; +8, 0 regressions)

## 0.1.0-alpha.21

### Minor Changes

- Adds per-call `strict?: boolean` to `GenerateStructuredOptions` + `StreamStructuredOptions`, plus five OTel-aligned observability hooks on `RegistryOptions.observability` (`onCost`, `onTokenUsage`, `onFallback`, `onValidationRetry`, `onCacheHit`).

  ## What changed

  ### Per-call structured-output strict override

  `GenerateStructuredOptions` and `StreamStructuredOptions` now accept an optional `strict?: boolean`:
  - `strict: true` — force strict `response_format: { type: "json_schema", strict: true }` for this call
  - `strict: false` — force classic `response_format: { type: "json_object" }` for this call
  - `strict: undefined` — use the adapter's existing default (auto-detected per baseURL allowlist, or whatever `useStrictResponseFormat` was set to at construction)

  Adapters that do not implement strict mode (or whose backing provider doesn't support it) silently ignore the hint rather than throw. See llm-ports#46 for the empirical case driving this addition (ADW 04-Structured-Output-Reliability.md): registries with one adapter alias per provider need to flip strict on/off per call based on the schema shape (closed-shape → strict, `z.record(...)` → json_object).

  ### OTel-aligned observability hooks

  `RegistryOptions` gains an optional `observability` bundle:

  ```ts
  const registry = createRegistryFromEnv({
    // ...existing options...
    observability: {
      onCost: (e) => {
        /* per-call USD breakdown */
      },
      onTokenUsage: (e) => {
        /* per-call token counts */
      },
      onFallback: (e) => {
        /* fired when chain advances */
      },
      onCacheHit: (e) => {
        /* fired when cached_tokens > 0 */
      },
      onValidationRetry: (e) => {
        /* type-only in alpha.21 */
      },
    },
  });
  ```

  All hooks are fire-and-forget; sync OR async; hook errors are swallowed (observability instrumentation can't break inference). Event shapes align with the OpenTelemetry `gen_ai.*` semantic-conventions taxonomy so downstream pipelines can map them onto spans + metrics without re-deriving fields.

  #### Coverage in this release
  - **`onCost` / `onTokenUsage` / `onCacheHit`** — emitted by the Registry on every successful `generateText`, `generateStructured`, `runAgent` call. Stream methods do not emit cost yet (streamed cost surfacing is the alpha.22 follow-up).
  - **`onFallback`** — emitted by `walkChain` whenever it advances from one provider alias to the next due to runtime error. Per-call only; not emitted for the initial selection or for `forceProviderAlias` calls.
  - **`onValidationRetry`** — hook type defined; Registry-level emission is the alpha.22 follow-up. Consumers wanting validation-retry observability today should use the adapter's existing `onRetry` hook and filter on `reason === "validation-feedback"`.

  ### Backwards compatibility

  Both additions are additive. Registries constructed without the `observability` field behave identically to alpha.20.1; calls without the `strict` field preserve the adapter's existing default behavior.

  See also: llm-ports#46 (per-call strict opt-out), llm-ports#47 (allowlist expansion), llm-ports#48 (pricing entries).

## 0.1.0-alpha.20.1

### Patch Changes

- Migration safeguards release. Adds a postinstall banner that prints a one-line notice when @llm-ports/core changes versions between installs, pointing users at MIGRATION.md. The banner skips on CI (CI=true), skips when stdout is not a TTY, skips when LLM_PORTS_NO_NOTICE=1 is set, and bails silently on any error so it can never block an install. Run-only on version change; a marker file in the package install dir prevents repeat prints for the same version. No runtime API change; the banner is install-time only.

## 0.1.0-alpha.20

### Minor Changes

- BudgetScope + minute / session gating grammar. **Additive only**, no breaking changes. `BudgetScope = "tenant" | "customer" | "user" | "agent" | "session"` plus a per-call `budgetScope?: { scope, scopeId }` field on every request option type (GenerateTextOptions, GenerateStructuredOptions, StreamTextOptions, StreamStructuredOptions, RunAgentOptions, EmbeddingOptions, BatchEmbeddingOptions). When set, the Registry composes the gating storage key as `${alias}|${scope}:${scopeId}` so every configured cap applies per-scope. `parseGating` now accepts `req:N/minute`, `cost:N/minute`, `cost:N/session`, `req:N/session`, `total_tokens:N/session`, `tool_calls:N/session` in addition to the alpha.19 tokens. `InMemoryBudget` + `InMemoryCost` enforce the new minute window. `CostSession` extends with `maxRequests`, `maxTokens`, `maxToolCalls` ceilings and exposes `requestsMade()`, `tokensUsed()`, `toolCallsMade()` getters; `SessionBudgetExceededError` gains an optional `grain` field naming which cap tripped. 24 new tests in tests/budget-scope.test.ts cover all five scope axes, Cerebras 30 RPM minute-grain expressibility (closes TD-LLMPORTS-GATING-MINUTE), and all four new session-grain tokens. Backwards-compatible: existing callers see identical behavior to alpha.19.1; alpha.19 `req:N/hour` env tokens still populate the legacy `requestsPerHour` field for any backend that has not been upgraded.

## 0.1.0-alpha.19.1

### Patch Changes

- CacheControl behavior implementation. The shape committed in alpha.19 is now backed by verified per-mode behavior on the cloud adapters and pass-through on every capability factory. No core source changes vs alpha.19; this is a coordinated multi-package release ensuring core stays version-aligned with consumers.

## 0.1.0-alpha.19

### Minor Changes

- c0ef1d7: CacheControl shape commit. **Breaking** in alpha-line surface: `cost.cacheDiscountUSD` is renamed to `cost.cacheSavingsUSD` on every result object. The shape of `CacheControl` is locked so beta.0 ships the right abstraction over the three caching patterns the major providers expose.

  This is the third in the four-alpha shape-lock sequence before beta.0. The prior two (alpha.17 RerankPort + BackoffConfig + onRetry parity; alpha.18 typed-error taxonomy) close adapter-shape gaps; this one closes the provider-cache divergence gap. The two remaining alphas (alpha.20 BudgetScope + minute/session gating; alpha.21 observability hook signatures) close budget grammar and telemetry surface.

  ### New: `CacheControl` shape

  ```ts
  import type { CacheControl } from "@llm-ports/core";

  interface CacheControl {
    mode: "auto" | "manual" | "preCreated" | "off";
    ttlSeconds?: number;
    breakpoints?: Array<{ at: "tools" | "system" | "message-index"; index?: number }>;
    cachedContentHandle?: string;
    namespace?: string;
  }
  ```

  `cacheControl?` is now an optional field on every request option type: `GenerateTextOptions`, `GenerateStructuredOptions`, `StreamTextOptions`, `StreamStructuredOptions`, `RunAgentOptions`. Omitting it is equivalent to `{ mode: "auto" }`: the adapter does whatever its provider does by default.

  The four modes encode the field consensus across the three patterns:
  - **`auto`** — let the adapter decide per provider. Right default for most callers.
  - **`manual`** — caller supplies explicit `breakpoints` (Anthropic).
  - **`preCreated`** — caller supplies a `cachedContentHandle` returned from a prior `createCachedContent` call (Google Gemini).
  - **`off`** — caller opts out where the provider allows (Anthropic strips `cache_control` from message blocks).

  `namespace` partitions cache lookups by tenant or customer through caching proxies that support partition keys (Helicone's `Cache-Seed` header is the reference pattern).

  Per-provider behavior table:

  | Mode         | Anthropic                             | OpenAI                           | Google Gemini              |
  | ------------ | ------------------------------------- | -------------------------------- | -------------------------- |
  | `auto`       | place marker at last static block     | no-op (implicit cache always on) | no-op                      |
  | `manual`     | place markers at supplied breakpoints | no-op                            | no-op                      |
  | `preCreated` | no-op                                 | no-op                            | uses `cachedContentHandle` |
  | `off`        | strip `cache_control` from blocks     | no-op (no API)                   | no-op (no API)             |
  | `ttlSeconds` | 300 or 3600                           | ignored                          | passed through             |

  Per-mode adapter behaviors mature across beta minors. The **shape** itself is stable as of alpha.19.

  ### Breaking change: `cost.cacheDiscountUSD` → `cost.cacheSavingsUSD`

  Every result object (`GenerateTextResult`, `GenerateStructuredResult`, `AgentResult`) whose `.cost` previously carried `cacheDiscountUSD` now carries `cacheSavingsUSD`. The semantics are unchanged: USD the caller saved on this call by hitting prompt cache, versus paying the full input rate. The field is still optional and only set when the provider returned cache telemetry (`cacheReadTokens > 0`).

  The rename is not gradual. The old name does not exist in alpha.19. TypeScript will catch every read site. Runtime code that hand-rolled a `result.cost.cacheDiscountUSD` reference will resolve to `undefined`.

  Rationale: "discount" implied a vendor-applied price reduction (Anthropic's cache_control billing tier, OpenAI's automatic cache). The field is actually the **caller-visible** dollar amount they did not pay. OpenInference's emerging `llm.cost.cache_savings` convention and Helicone's dashboard vocabulary already use "savings" for the same concept. Aligning the field name removes a small wrong implication and makes the cross-tool wire-up trivial.

  ### Migration

  See `docs/migration/alpha-18-to-alpha-19.md` for the step-by-step. Summary:

  ```diff
  - if (result.cost.cacheDiscountUSD !== undefined) {
  -   metrics.cacheSavings.record(result.cost.cacheDiscountUSD);
  - }
  + if (result.cost.cacheSavingsUSD !== undefined) {
  +   metrics.cacheSavings.record(result.cost.cacheSavingsUSD);
  + }
  ```

  Optionally start setting `cacheControl` on requests; Anthropic users get `mode: "manual"` breakpoint placement, OpenAI users get a `namespace` partition forwarded through proxies, Google users get `mode: "preCreated"` cached-content handles. Adapters that don't act on the field today still accept it without crashing, so setting it now is forward-compatible.

  ### Test stats

  626 tests passing across the workspace (up from 615 in alpha.18). 11 new tests in `packages/core/tests/cache-control.test.ts` cover the shape lock and the field rename. Two existing cost tests updated to the new field name.

  ### Docs
  - New: `docs/concepts/cache.md` — locked shape, per-provider behavior, when fields are honored vs ignored.
  - New: `docs/migration/alpha-18-to-alpha-19.md` — migration steps + breaking-change disclosure.
  - Updated: `docs/v0-1-status.md` — alpha.19 row added to closed-issues table.

  ### What did not change
  - Adapter factories, the `Registry`, `createXxxAdapter` signatures, environment variable names, routing tokens.
  - `TokenUsage.cacheReadTokens` and `TokenUsage.cacheWriteTokens`.
  - Existing default behavior on every adapter (alpha.18 callers who omitted `cacheControl` see identical behavior on alpha.19).
  - Adapter conformance test suite (unchanged).
  - The typed error taxonomy from alpha.18.

## 0.1.0-alpha.18

### Minor Changes

- Typed-error taxonomy commit. **Breaking** in alpha-line surface: `ContextWindowExceededError` no longer matches `instanceof ProviderUnavailableError`; 5xx errors now classify to `ServiceUnavailableError` (the typed base) rather than `ProviderUnavailableError` (which is now reserved for unknown-status fallbacks).

  This is the largest single correctness fix in the v0.1 line. The change closes the architectural bug named in the BEPA-internal master plan: previously, a 400 context-window overflow was wrapped as `ProviderUnavailableError`, which caused the registry to fall back to another provider that would fail the same way. The new taxonomy correctly classifies 400-class errors as `BadRequestError` subclasses so consumers can route them to a larger-window model explicitly rather than retrying blindly.

  ### New typed-error hierarchy

  ```
  LLMPortError                                  // common base for instanceof checks
  ├── BadRequestError                           // 400-class root (client-fixable)
  │   ├── ContextWindowExceededError            // prompt too long for model
  │   └── ContentPolicyViolationError           // content filter rejected the request
  ├── AuthenticationError                       // 401/403 (NOT retryable to same provider)
  ├── RateLimitError                            // 429 with optional retryAfterMs
  ├── BudgetExceededError                       // port-internal cap exhausted (unchanged)
  ├── SessionBudgetExceededError                // CostSession exhausted (unchanged)
  ├── ServiceUnavailableError                   // 503 root (transient)
  │   ├── ProviderUnavailableError              // SDK error or unreachable; reparented
  │   └── EmptyResponseError                    // model returned empty visible text; reparented
  ├── NoProvidersAvailableError                 // entire chain exhausted (unchanged)
  ├── ValidationError                           // structured-output Zod failure (unchanged)
  ├── ContentBlockUnsupportedError              // unchanged
  ├── ConfigError                               // unchanged
  ├── ImageTooLargeError                        // unchanged
  └── InvalidImageUrlError                      // unchanged
  ```

  All classes now extend `LLMPortError` (which extends `Error`). Use `e instanceof LLMPortError` to catch any library error.

  ### New typed-error matchers

  ```ts
  import { errorMatchers } from "@llm-ports/core";

  // Field consensus (matches LiteLLM content_policy_fallbacks / context_window_fallbacks pattern)
  errorMatchers.rateLimit(e); // RateLimitError only
  errorMatchers.transient(e); // RateLimitError + ServiceUnavailableError subclasses
  errorMatchers.default(e); // Anything except BadRequest + Authentication (recommended)
  errorMatchers.all(e); // Every LLMPortError subclass
  ```

  ### `wrapProviderError` now classifies HTTP-shaped SDK errors

  The shared helper detects status codes and message patterns and produces the right typed class:

  ```
  status 400 + "context length" / "tokens" message → ContextWindowExceededError
  status 400 + "content policy" / "safety" message → ContentPolicyViolationError
  status 400 + other                               → BadRequestError
  status 401 / 403                                 → AuthenticationError
  status 429 + Retry-After header                  → RateLimitError(retryAfterMs)
  status 500 / 502 / 503 / 504                     → ServiceUnavailableError
  no status (network reset, parse error, etc.)     → ProviderUnavailableError (fallback)
  ```

  `Retry-After-Ms` (Anthropic) and `Retry-After` (seconds or HTTP-date) are parsed.

  ### Breaking change disclosure

  Consumers branching on `instanceof ProviderUnavailableError` after a 5xx SDK error will need to update to `instanceof ServiceUnavailableError` (or check both). Consumers branching after a 400 context-window error will need to check `instanceof BadRequestError` or `instanceof ContextWindowExceededError` rather than `instanceof ProviderUnavailableError`. Consumers branching after a 401 will need `instanceof AuthenticationError`.

  This is the breakage the master plan deliberately surfaced in alpha (not beta).

  ### alpha.17 close-out items rolled in

  Per `TD-LLMPORTS-ALPHA17-CLOSEOUT`:
  1. **`packages/adapter-ollama/tests/quirks/on-retry-hook.test.ts`** — 5 tests verifying `onRetry` fires for the validation-feedback retry path with the right shape, that hook errors don't cancel the retry, and that async hooks work fire-and-forget.
  2. **`packages/adapter-google/tests/quirks/on-retry-hook.test.ts`** — 4 tests with the same shape for adapter-google.
  3. **`docs/v0-1-status.md`** — closed-issues table gains 4 rows for alpha.17 + alpha.18 items (RerankPort skeleton, BackoffConfig, onRetry parity, typed-error taxonomy with breaking-change call-out).
  4. **`docs/adapters/google.md`** — new `onRetry?: OnRetry` documented with a Langfuse / Phoenix wiring example.
  5. **`docs/adapters/ollama.md`** — same documentation pattern.
  6. **`packages/adapter-google/README.md`** — Supported features table gains the onRetry hook row.
  7. **`packages/adapter-ollama/README.md`** — same.

  ### Test stats

  615 tests passing across the workspace (up from 577 in alpha.17). 29 new error-taxonomy tests + 5 ollama onRetry hook tests + 4 google onRetry hook tests. Several alpha.17-era adapter-openai tests updated to assert the new typed classes (4 quirks files).

## 0.1.0-alpha.17

### Minor Changes

- First alpha of the v0.1 line approved by Babak per the BEPA-internal `RELEASE-PLAN-0.1.0-roadmap-to-1.0.md`. This release ships 5 small additive items plus the `RerankPort` skeleton that adapter-cohere will implement against in beta.0.

  ### `RerankPort` skeleton in `@llm-ports/core`

  New port interface in `packages/core/src/ports/rerank-port.ts`. Sibling of `LLMPort` and `EmbeddingsPort`. Reranking is a separate computational primitive from chat completion (Cohere Rerank-3, Voyage AI rerank-2, Jina Reranker, Mixedbread mxbai-rerank all ship dedicated rerank APIs that are not chat-shaped). Modeling it as its own port matches the field (LlamaIndex `BaseNodePostprocessor`, LangChain `DocumentCompressor`).

  ```ts
  export interface RerankInput {
    query: string;
    documents: string[];
    topN?: number;
    signal?: AbortSignal;
    forceProviderAlias?: string;
    providerExtras?: Record<string, unknown>;
  }

  export interface RerankedDocument {
    index: number;
    relevanceScore: number;
    document: string;
  }

  export interface RerankResult {
    results: RerankedDocument[];
    usage: TokenUsage;
    cost: CostUsage;
    modelId: string;
    providerAlias: string;
  }

  export interface RerankPort {
    rerank(input: RerankInput): Promise<RerankResult>;
  }
  ```

  Six design decisions locked per the BEPA-internal release plan: single query per call (no batching), document text echoed in output, score normalized to `[0, 1]`, long-document handling via `providerExtras` (Cohere `max_chunks_per_doc`, Voyage `truncation`, etc.), multimodal docs out of scope for now, reranker model selection at adapter construction.

  `TokenUsage` extended with `searchUnits?` (Cohere bills per search unit) and `rerankedDocuments?` (telemetry). Both optional; unused by `LLMPort` and `EmbeddingsPort` calls.

  No adapter implementation yet — first ships in `@llm-ports/adapter-cohere` for beta.0.

  ### Jittered exponential backoff config

  New `BackoffConfig` and `JitterStrategy` types in `@llm-ports/core` plus a pure-function `computeBackoffDelay(attempt, config, prevDelay, rng)` helper. Adapters consume this when computing sleep duration between retries.

  ```ts
  type JitterStrategy = "none" | "full" | "equal" | "decorrelated";

  interface BackoffConfig {
    initialDelayMs?: number; // default 200
    maxDelayMs?: number; // default 10000
    multiplier?: number; // default 2
    jitter?: JitterStrategy; // default "decorrelated"
  }
  ```

  Decorrelated jitter is the default per AWS Architecture Blog "Exponential Backoff And Jitter" (2015); it preserves average backoff while breaking up retry storms most aggressively. The shape matches Genkit's middleware retry config so users migrating from Genkit see a familiar API.

  10 new unit tests in `packages/core/tests/backoff.test.ts`.

  ### `onRetry` parity: adapter-google + adapter-ollama

  Wire `emitRetryEvent` at the validation-feedback retry sites in `adapter-google` and `adapter-ollama`, matching the existing wiring in `adapter-openai` and `adapter-anthropic`. Both adapters' options interfaces gain an optional `onRetry?: OnRetry` field. Consumers can now wire observability uniformly across all four adapters:

  ```ts
  const adapter = createGoogleAdapter({
    apiKey: process.env.GOOGLE_API_KEY!,
    onRetry: (event) => {
      span.addEvent("llm.retry", {
        reason: event.reason,
        attempt: event.attempt,
        modelId: event.modelId,
      });
    },
  });
  ```

  Closes the parity gap named in the BEPA-internal A01 CLAUDE.md "onRetry plumbing" section.

  ### `validationAttempts` regression contract test strengthened

  `packages/adapter-contract-tests/src/suite.ts` now asserts the exact value rather than a `>=` lower bound. First-try success must report `validationAttempts === 1`; one retry must report `=== 2`. This pins the fix for `TD-LLMPORTS-VALIDATION-ATTEMPTS` (resolved alpha.11) so a regression can never re-introduce the "overwrites instead of accumulates" bug.

  ### Boundary-examples documentation pass

  `@llm-ports/capabilities` README gains a "Lifting hand-rolled VOCABULARY blocks into `boundaryExamples`" section showing the before/after migration pattern and the `Resolvable<TInput, string>` shape for per-input vocabularies.

  ### `forceProviderAlias` budget-bypass property

  Already correct in code since alpha.7 (`Registry.selectByAlias` runs budget + cost checks before resolving) and already covered by `packages/core/tests/force-provider.test.ts` lines 163 and 192. No code change needed; the master plan item is closed by verifying the existing tests pin the property explicitly with the comment "caller can't use forceProviderAlias to bypass a hard cap."

  ### Workspace test summary

  577 tests passing (up from 567 in alpha.16). 10 new backoff tests + the strengthened `validationAttempts` assertions. No regressions.

## 0.1.0-alpha.16

### Minor Changes

- Add `providerExtras?: Record<string, unknown>` to all 5 `*Options` interfaces. Per-call escape hatch for provider-specific request fields the port doesn't model. Shallow-merged into the SDK request body **after** the typed port fields, so callers can override the typed defaults.

  ```ts
  // vLLM serving Qwen3-Reasoning — engage thinking via chat_template_kwargs
  const vllm = createOpenAIAdapter({
    apiKey: "EMPTY",
    baseURL: "http://localhost:8000/v1",
    displayName: "vllm",
  });
  const port = vllm.createLLMPort("Qwen/Qwen3-235B-A22B-Thinking", "vllm");

  const result = await port.generateText({
    taskType: "complex-reasoning",
    prompt: "Solve this step by step: ...",
    providerExtras: {
      chat_template_kwargs: { enable_thinking: true },
    },
  });
  ```

  **Common patterns the field unlocks:**
  - vLLM `chat_template_kwargs` (Qwen3 `enable_thinking`, DeepSeek `thinking`)
  - vLLM guided decoding (`guided_json`, `guided_grammar`, `guided_regex`)
  - SGLang structured output (`regex`, `ebnf`, `choices`)
  - Together AI / Fireworks knobs (`repetition_penalty`, `prompt_truncate_len`, `top_a`, `mirostat_tau`)

  **Threaded through every call shape AND every capability factory.** All 5 port methods (`generateText`, `generateStructured`, `streamText`, `streamStructured`, `runAgent`) and all 7 capability factories (`createClassifier`, `createScorer`, `createExtractor`, `createPlanner`, `createAnalyzer`, `createDrafter`, `createSummarizer`) propagate `providerExtras` from per-call input to the underlying port call.

  **Vendor-neutral by design.** Chose `providerExtras` over `chatTemplateKwargs` (vLLM-specific) or `providerOptions: { vllm: {...} }` (redundant — our adapter is already per-provider). The library doesn't endorse any one OSS-serving runtime in the public type signature; worked examples in `docs/adapters/openai.md` cover vLLM AND SGLang.

  **Caller-overridable typed fields.** Position matters: `providerExtras` shallow-merges AFTER typed fields like `reasoning_effort`, `response_format`, `tools`. So a caller passing `{ providerExtras: { reasoning_effort: "high" } }` along with `reasoningEffort: "low"` ends up with `reasoning_effort: "high"` on the wire (escape hatch wins). The port does not validate `providerExtras` values; field semantics are provider-specific.

  15 new tests (6 adapter-openai quirks + 9 capability passthrough); 567 tests passing across the workspace.

  Addresses the gap for frontier OSS models served via vLLM (Qwen3-Reasoning, DeepSeek-V3.2, Llama 4 Reasoning, gpt-oss-120b) and SGLang where per-model template variables gate reasoning behavior that the cross-provider port surface intentionally doesn't model. Closes the alpha.16 design ticket.

## 0.1.0-alpha.13

### Minor Changes

- 7c27b2d: Capability factories now thread `reasoningEffort` (per-factory) and `signal` / `forceProviderAlias` (per-call) through to the underlying `port.generateStructured` / `port.generateText` call. Closes a real gap discovered after alpha.12: `createScorer({ reasoningEffort: "high" })` silently dropped the option because the factory didn't pass it through.

  **Per-factory** (set once at `Create*Config`, applies to every call):

  ```ts
  const score = createScorer({
    port,
    schema: ScoreSchema,
    schemaName: "lead-score",
    rubric,
    reasoningEffort: "high", // ← new in alpha.13
  });
  ```

  **Per-call** (passed in the input arg, varies per invocation):

  ```ts
  const controller = new AbortController();
  const result = await score({
    content: "...",
    signal: controller.signal, // ← new in alpha.13
    forceProviderAlias: "expensive", // ← new in alpha.13
  });
  ```

  All 7 factories updated: `createClassifier`, `createScorer`, `createExtractor`, `createPlanner`, `createAnalyzer`, `createDrafter`, `createSummarizer`. 13 new tests in `capability-passthrough.test.ts`.

  ### `attemptValidationRepair` — two new patterns + expanded enum decorator handling

  Pattern 5 (enum case-mismatch) now strips a wider range of LLM-output decorators before normalizing:
  - Markdown bold/italic: `"**low**"`, `"__low__"`, `"*low*"`, `"_low_"` → `"low"`
  - Code fences: ``"`low`"`` → `"low"`
  - Wrapping quotes: `'"low"'`, `"'low'"` → `"low"`
  - Trailing punctuation: `"Low."`, `"HIGH!"`, `"medium,"` → `"low"` / `"high"` / `"medium"`
  - Compound: `"**LOW**."` → `"low"` (strip-loop iterates until stable)

  Pattern 7 (NEW): stringified JSON where object/array expected. When the model double-encodes a nested field (`reasoning: "{\"experience\": ...}"` for an `object`-typed slot), the repair pass now `JSON.parse`s it once — but only if the string both starts/ends with `{}` (or `[]`) AND parses cleanly into the expected shape. No risk of garbage substitution on plain prose.

  Pattern 8 (NEW): array-with-single-object where object expected. `person: [{ name: "X" }]` for an `object`-typed `person` slot → unwrap to `{ name: "X" }`. Skipped for multi-element arrays (ambiguous).

  11 new repair-validation tests; total repair test count 29.

  ### Test totals

  537 tests passing across the workspace (was 508).

  ### Closes
  - BEPA-internal `TD-LLMPORTS-CAPABILITIES-REASONING-EFFORT`

## 0.1.0-alpha.12

### Minor Changes

- 1d78426: Add `reasoningEffort?: "low" | "medium" | "high"` to all 5 `*Options` interfaces. Forwarded as `reasoning_effort` on OpenAI-shape SDK calls.

  Applies to OpenAI native `o3` / `o4-mini` / `gpt-5-nano` / `gpt-5` and to OpenAI-compat providers that honor the parameter — notably **Groq's `openai/gpt-oss-120b`**, which gates reasoning quality on this knob without offering separate model IDs per effort level.

  ```ts
  const groq = createOpenAIAdapter({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
    displayName: "groq",
  });

  const port = registry.getPort();
  const result = await port.generateText({
    taskType: "complex-reasoning",
    prompt: "...",
    reasoningEffort: "high", // ← controls internal CoT depth
  });
  ```

  **Threaded through every call shape.** `generateText`, `generateStructured`, `streamText`, `streamStructured`, and `runAgent` (every loop step) all forward the field when set.

  **Silently ignored** by adapters whose providers don't honor it — adapter-anthropic, adapter-google, adapter-ollama, adapter-vercel. The call still succeeds at the provider's default effort level. No per-model gating in v0.1 for adapter-openai either: if a user sets `reasoningEffort` on a non-reasoning model and the provider doesn't accept it, the SDK call may reject — runtime capability learning (`jsonModeUnsupported`-style) would be the right reaction, but a v0.2 follow-up.

  5 new tests; 508 tests passing across the workspace.

  Closes BEPA-side tech debt `TD-LLMPORTS-REASONING-EFFORT`.

## 0.1.0-alpha.9

### Minor Changes

- 286f132: Runtime model discovery: `LLMPort.listModels()` + `Registry.checkPricingFreshness()` (closes [#9](https://github.com/baabakk/llm-ports/issues/9)).

  **`LLMPort.listModels?(): Promise<ProviderModelInfo[]>`.** New optional method on every LLMPort. Returns the models the provider currently exposes via its catalog API. Implemented in:

  | Adapter             | Source                                                         | Pricing exposed?                                   |
  | ------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
  | `adapter-openai`    | `client.models.list()`                                         | No (just IDs + `owned_by`)                         |
  | `adapter-anthropic` | direct fetch to `/v1/models` (SDK <0.39 lacks `client.models`) | No                                                 |
  | `adapter-google`    | `client.models.list()` from `@google/genai`                    | No (Gemini surfaces context window, not USD rates) |
  | `adapter-ollama`    | `client.list()` (locally running models)                       | No (local; free)                                   |

  `adapter-vercel` does NOT implement it: the underlying `LanguageModel` is opaque per-provider and there's no uniform discovery surface.

  **`Registry.checkPricingFreshness()`.** Compares each adapter's bundled `*_PRICING` table against the provider's live catalog and reports:
  - `addedModels`: live IDs not in the bundled table (newly launched models you can opt into via `pricingOverrides`)
  - `removedModels`: bundled IDs the provider no longer exposes (likely deprecated)
  - `priceDrift`: per-model rate differences when the API surfaces pricing (today: none; future-proofs the report)
  - `skipped`: adapters without `listModels()` or whose call failed (with reason)

  Use in CI or a scheduled job to get a heads-up when a provider quietly changes its catalog. The bundled tables remain the source of truth for cost computation; this method does NOT auto-update them.

  ```ts
  const report = await registry.checkPricingFreshness();
  for (const a of report.checked) {
    if (a.addedModels.length > 0) {
      console.warn(`[${a.adapter}] new models available: ${a.addedModels.join(", ")}`);
    }
    if (a.removedModels.length > 0) {
      console.warn(
        `[${a.adapter}] bundled models no longer exposed: ${a.removedModels.join(", ")}`,
      );
    }
  }
  ```

  **New core exports:** `ProviderModelInfo`, `PricingFreshnessReport`, `PricingFreshnessAdapterReport`.

  4 new core tests for `checkPricingFreshness`.

## 0.1.0-alpha.7

### Minor Changes

- c805169: Two registry-surface improvements that close long-standing v0.1 gaps:

  **Registry runtime fallback** — the registry now walks the task's fallback chain on errors matching a configurable predicate. Previously the chain was walked ONLY on budget gating; runtime errors (5xx, network failures, transient outages wrapped as `ProviderUnavailableError`) failed the call instead of trying the next provider. This was the largest functional gap in v0.1 per the status doc.

  ```ts
  const registry = createRegistryFromEnv({
    adapters: {
      /* ... */
    },
    // runtimeFallback: "default", // walks on ProviderUnavailableError (the default)
    // runtimeFallback: "none",    // disables; preserves v0.1 behavior
    // runtimeFallback: { shouldFallback: (err) => err instanceof MyCustomError }, // custom
  });
  ```

  Cost recording happens ONLY on the successful provider. The chain walk respects per-provider budget gates — if `fast` is over budget AND fails, the registry walks to `backup`. Streaming methods walk only on synchronous stream-creation failure (not mid-iteration), since switching providers mid-stream would emit a confusing mix.

  **`forceProviderAlias` per-call option** (closes [#15](https://github.com/baabakk/llm-ports/issues/15)) — every `*Options` interface gains `forceProviderAlias?: string`. Setting it routes directly to the named provider, bypassing the `LLM_TASK_ROUTE_*` lookup. Per-provider budget gates still apply (so you can't bypass a hard cap); runtime fallback does NOT engage (caller explicitly picked this provider, falling back would defeat the point). Useful for toolbars where the operator picks the model, or for one-off "use the expensive model for this single call" patterns.

  ```ts
  await llm.generateText({
    taskType: "describe",
    prompt: "...",
    forceProviderAlias: userSelectedProvider, // bypasses task routing
  });
  ```

  **New exports** from `@llm-ports/core`: `Registry.selectByAlias()`, `Registry.selectViableChain()`, `Registry.shouldFallback`.

  **Adapter patch bumps**: no code change — adapters pick up the new `forceProviderAlias` field on `*Options` automatically via core's peer-dep type re-export.

  13 new tests (8 runtime-fallback + 5 forceProviderAlias). The `registry-edges.test.ts` test that documented "runtime ProviderUnavailableError propagates and does NOT trigger fallback (TD-LLMP-09)" has been inverted to assert the new behavior.

## 0.1.0-alpha.6

### Minor Changes

- 34cd6cd: Add `signal?: AbortSignal` to all 5 `*Options` interfaces (closes [#24](https://github.com/baabakk/llm-ports/issues/24)).

  Previously the only abort mechanism was a consumer-side `Promise.race` against a timeout, which stops awaiting the promise but doesn't actually cancel the in-flight HTTP request — the LLM call keeps running and bills tokens. With `signal` threaded through to the provider SDK, `controller.abort()` now cancels the in-flight fetch.

  ```ts
  const controller = new AbortController();
  const promise = llm.generateText({
    taskType: "screen_analyze",
    prompt: [...],
    signal: controller.signal,
  });
  // User clicks cancel:
  controller.abort();
  // promise rejects with signal.reason; the HTTP request to the provider is cancelled.
  ```

  **Per-adapter behavior (declared via contract suite's new `signalSupport` flag):**

  | Adapter                        | `signalSupport`    | What it does                                                                                                                                                                              |
  | ------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `@llm-ports/adapter-openai`    | `"entry+inflight"` | Entry-time check + signal threaded as 2nd-arg request options on `client.chat.completions.create`                                                                                         |
  | `@llm-ports/adapter-anthropic` | `"entry+inflight"` | Entry-time check + signal threaded into `client.messages.create` (non-streaming) AND `client.messages.stream`                                                                             |
  | `@llm-ports/adapter-google`    | `"entry+inflight"` | Entry-time check + signal threaded into `client.models.generateContent` config                                                                                                            |
  | `@llm-ports/adapter-vercel`    | `"entry+inflight"` | Entry-time check + Vercel's `abortSignal` field on `generateText` / `streamText`                                                                                                          |
  | `@llm-ports/adapter-ollama`    | `"entry-only"`     | Entry-time check only. ollama-js SDK doesn't expose a per-call signal yet — only a coarse `client.abort()` that cancels all in-flight requests on the client. Tracking upstream for v0.7+ |

  **New core export:** `throwIfAborted(signal)` helper. Honors `signal.reason` (modern AbortController convention); falls back to a generic `DOMException("AbortError")`.

  **New contract test capability:** `ContractTestContext.signalSupport: "none" | "entry-only" | "entry+inflight"`. Adapters declare their support level; the conformance suite runs entry-time abort tests against `generateText`, `generateStructured`, and `runAgent` for any adapter that declares `"entry-only"` or higher.

  **`runAgent` extra:** all 5 adapters' agent loops re-check `throwIfAborted(options.signal)` between steps so cancellation mid-loop propagates (not just at the entry point).

  Public API additive only. Existing call sites that omit `signal` are unchanged.

  21 new tests (6 unit + 3 contract × 5 adapters).

## 0.1.0-alpha.5

### Minor Changes

- b00ff65: Image-block boundary validation (closes issues #19, #20, #21 from the image-pipeline audit).

  **New errors** in `@llm-ports/core`:
  - `ImageTooLargeError(alias, imageIndex, byteSize, limitBytes)` — base64 image exceeds the provider's per-image byte limit
  - `InvalidImageUrlError(alias, url, reason)` — URL-form image with `file://`, `data:`, missing scheme, or other bad shape

  **New helpers** in `@llm-ports/core`:
  - `validateImageBlocks(blocks, opts)` — call at the adapter boundary on every outgoing `ContentBlock[]`
  - `validateImageUrl(url, alias, allowFileUrl)` — standalone URL-shape check

  **Per-adapter boundary checks** wired in every port method (`generateText`, `generateStructured`, `streamText`, `streamStructured`, `runAgent`) with adapter-specific defaults:

  | Adapter             | Default `imageSizeLimitBytes` | Source                                  |
  | ------------------- | ----------------------------- | --------------------------------------- |
  | `adapter-anthropic` | 5 MB                          | Anthropic's documented per-image limit  |
  | `adapter-openai`    | 20 MB                         | OpenAI's documented per-image limit     |
  | `adapter-ollama`    | unset (model-dependent)       | Ollama itself doesn't enforce           |
  | `adapter-vercel`    | 20 MB                         | Matches the underlying SDK's image path |
  | `adapter-google`    | 20 MB (new package)           | Gemini's documented inline limit        |

  **Assistant `image_url` decoding** in `adapter-openai`: `fromOpenAIAssistantMessage` now decodes any `image_url` content part in an assistant response back to an `ImageBlock` (data URI → base64, http(s) → URL). Previously these were silently dropped (commented "very rare"). Zero models emit this today, but future-proofs the round-trip.

  17 new tests in `@llm-ports/core` + 3 new tests in `@llm-ports/adapter-openai`.

- b00ff65: Session-scoped cost gating (closes issue #16).

  `Registry.openCostSession({ budgetUSD })` returns a `CostSession` that wraps an LLMPort with a hard USD cap independent of the per-provider hour/day/month gates. Throws `SessionBudgetExceededError` mid-loop when the cap is reached.

  ```ts
  const session = registry.openCostSession({ budgetUSD: 0.50 });
  const llm = session.getPort();
  try {
    for (const frame of screenCaptureFrames) {
      await llm.generateText({ taskType: "screen_analyze", prompt: [...] });
    }
  } finally {
    console.log("session spent:", session.totalSpentUSD());
    session.close();
  }
  ```

  Bumped to high priority by alpha.4's `ImageSource.detail = "high"` characterization: continuous screen-capture sessions can burn real money if left running unattended. The per-provider gates still apply on top; session budget is a hard backstop, not a replacement.

  Pre-check semantics: the check fires when `spentUSD >= budgetUSD`, so the _next_ call after the budget is reached throws. One small overshoot is possible (the call that crosses the budget runs to completion before its cost is counted). For tighter precision, set the session budget slightly below your hard cap.

  9 new tests in `@llm-ports/core`.

- b00ff65: Two-layer validation hardening that reduces retry-with-feedback round-trips:

  **Layer 1 — `extractJSON()` falls back to `jsonrepair`** when plain `JSON.parse` fails. Catches trailing commas, single quotes, smart quotes, unquoted keys, Python `None`/`True`/`False`, comments, missing braces, and most other LLM syntactic quirks before paying for a retry. Gated on "input has `{` or `[`" so prose-only input still throws cleanly.

  **Layer 2 — `attemptValidationRepair()` ported from BEPA** runs between Zod `safeParse` failure and the retry-with-feedback step. Deterministic, schema-driven repair of 6 patterns:
  1. `null` where a non-null type is expected → delete key (lets `.optional()` succeed)
  2. string `"9"` where `number` expected → coerce to `9`
  3. string `"true"`/`"false"` where `boolean` expected → coerce to `true`/`false`
  4. number `9` where `string` expected → coerce to `"9"`
  5. enum case/whitespace drift (`"HIGH"`) → `.toLowerCase().trim()` (`"high"`)
  6. `null` in optional union → delete key

  Wired into `generateStructured` on every adapter. Each match avoids an LLM retry round-trip.

  Compatible with both Zod v3 (`invalid_enum_value`) and Zod v4 (`invalid_value`).

  20 new tests in `@llm-ports/core` (8 jsonrepair + 12 repair-validation).

## 0.1.0-alpha.4

### Minor Changes

- f0885e6: Add optional `detail?: "auto" | "low" | "high"` field to `ImageSource` (both base64 and URL variants). Forwarded to OpenAI's `image_url.detail` to control the cost-vs-fidelity tradeoff:
  - `"low"` ~85 tokens regardless of image size; suitable for triage / broad classification
  - `"high"` ~170 tokens per 512×512 tile; needed for OCR and fine-grained reasoning
  - `"auto"` (default) lets OpenAI decide based on image size

  For screenshot-heavy or document-OCR workloads, switching to `"low"` for triage can cut per-image vision cost ~9x. The field is additive — existing call sites work unchanged.

  Other adapters (Anthropic, Ollama) ignore the field. Anthropic and Ollama have no equivalent knob in their respective image APIs.

  ```ts
  {
    type: "image",
    source: {
      kind: "base64",
      mediaType: "image/png",
      data: screenshotBase64,
      detail: "low",
    },
  }
  ```

## 0.1.0-alpha.3

### Minor Changes

- fbbd507: New shared utilities for adapter authors. Replaces helpers that were duplicated 3-4x across adapter packages with single canonical versions:
  - `emitRetryEvent(onRetry, event)` — fire-and-forget invocation of the observability hook. Swallows hook errors, never blocks retries.
  - `createCapabilityLearner()` — factory for per-model capability discovery. Returns `{ get, remember, _reset, seedFromCatalog, hasLearned }`. Adapters provide their own provider-specific error classifiers and static catalogs.
  - `buildLearningIssueUrl(event)` + `emitFirstLearningWarning(event)` — pre-filled GitHub New Issue URL for runtime-learned capability constraints. Fires once per (modelId, capability) per process via `console.warn`. Zero telemetry.
  - `wrapProviderError(alias, err)` — idempotent error wrapper. Passes typed framework errors (`ProviderUnavailableError`, `EmptyResponseError`, `ValidationError`) through unchanged.
  - `stringifyContentBlocks(content)` — `MessageContent` → string.
  - `extractJSON(raw)` — parse JSON out of markdown-fenced or prose-wrapped text.
  - `tryParsePartialJSON(buffer)` — best-effort partial JSON parse for streaming. Now uses a proper bracket stack to close in correct reverse order (fixes a bug from the per-adapter copies that broke on inputs like `{"items": [1, 2, 3`).
  - `mergeTokenUsage(a, b)` — add `TokenUsage` values, preserving cache + reasoning token fields.

  Also adds an optional `capability?: string` field to `RetryEvent` so observability stacks can distinguish capability-fallback reasons.

  Non-breaking. Existing imports unchanged; new exports are additive.

## 0.1.0-alpha.1

### Minor Changes

- Add the `OnRetry` observability hook plus the `RetryEvent` / `RetryReason` types to `@llm-ports/core`. The hook fires whenever an adapter retries an in-flight request for a known transient reason: `transient-auth` (OpenAI project-key burst-protection 401), `capability-fallback` (model rejected temperature, json_object, or system message — drop and retry), `reasoning-starvation` (model spent its full output budget on hidden reasoning; retry with expanded budget), or `validation-feedback` (structured output failed schema; retry with a correction prompt). Called fire-and-forget — hook errors do NOT cancel the retry, and async hooks do NOT block it.

  Wires `onRetry` through all four retry sites in `@llm-ports/adapter-openai`: `withTransientAuthRetry` (embeddings), `executeChatRequest`, `executeChatStream`, and the validation-feedback loop inside `generateStructured`. Pass via `createOpenAIAdapter({ apiKey, onRetry })`. Closes #3.

  Also adds a typed `EmptyResponseError` to `@llm-ports/core` (used by the Vercel adapter; see the adapter-vercel changeset for #4 / #5).

## 0.1.0-alpha.0

### Minor Changes

- Initial alpha release.

  `llm-ports` is a TypeScript library implementing hexagonal-style ports & adapters for LLMs in production: multi-provider routing, USD-denominated cost gating, fallback chains, validation-failure recovery, and 7 capability factories (classify, score, draft, summarize, extract, plan, analyze).

  This alpha ships:
  - `@llm-ports/core` — `LLMPort` + `EmbeddingsPort` interfaces, `Registry` with task routing and fallback chains, USD cost computation with cache-discount support, in-memory budget + cost backends, `ContentBlock` discriminated union (text, image, audio, tool_use, tool_result), pluggable validation strategies, error class hierarchy.
  - `@llm-ports/capabilities` — 7 cognitive operation factories (`createClassifier`, `createScorer`, `createDrafter`, `createSummarizer`, `createExtractor`, `createPlanner`, `createAnalyzer`) with `onResult` / `onError` / `onBeforeCall` hooks, async resolver support for rubrics and personas.
  - `@llm-ports/adapter-anthropic` — direct `@anthropic-ai/sdk` adapter, prompt caching, vision, tool use.
  - `@llm-ports/adapter-openai` — OpenAI SDK adapter; `baseURL` covers 10+ OpenAI-compat providers (Azure, Groq, Together, Fireworks, DeepInfra, Perplexity, Cerebras, LiteLLM proxy). Runtime capability discovery (temperature locked, JSON mode, system message). Reasoning-model auto-recovery (OpenAI o-series + Cerebras gpt-oss). Transient-401 burst-protection retry for `sk-proj-*` keys.
  - `@llm-ports/adapter-ollama` — native Ollama adapter, model management (list/pull/delete/health), local-LLM workflows.
  - `@llm-ports/adapter-vercel` — bring-your-own-Vercel-models migration adapter; lets users on `@ai-sdk/*` adopt `llm-ports` plumbing without rewriting their SDK setup.

  Peer dependency: `zod >=3.24.0 <5`. Bring your own SDKs (`@anthropic-ai/sdk`, `openai`, `ollama`, `ai`).

  Pre-launch test plan summary: 211 offline tests pass, 22 of 26 live API tests pass (with 4 documented model-flakiness items), latency p99 0.85ms vs 5ms target, 0 doc-rot signals across 111 doc snippets, fresh tarball install verified.
