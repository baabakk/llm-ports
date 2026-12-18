# @llm-ports/adapter-aider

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

### Fixed

- **`ADAPTER_VERSION` reported `1.0.0-rc.36` and is corrected.** It is stamped into every observability event this adapter emits, so those events attributed themselves to the candidate. `tests/version.test.ts` compares it against the manifest.

- A `typecheck` script was added. Without one, the recursive `pnpm typecheck` that runs in CI skipped this package silently.


## 0.1.0-alpha.31

### Patch Changes

- Updated dependencies
  - @llm-ports/core@0.1.0-alpha.31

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
  - @llm-ports/core@0.1.0-alpha.30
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
  - @llm-ports/core@0.1.0-alpha.29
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
  - @llm-ports/core@0.1.0-alpha.28
  - @llm-ports/observability-contract@0.1.0-alpha.28
