# Roadmap and acceptance gates

Status: not started, except documentation initialization. Deliver thin vertical slices. Timelines are deliberately not specified until hardware and API feasibility are measured.

## M0 — Feasibility

Can run pure logic and fixtures now; native testing requires the Windows gaming PC.

- [ ] Verify Riot developer registration/key requirements, regional routing and current policies.
- [ ] Verify Windows/GPU/RAM/storage (Task Manager or nvidia-smi); confirm available VRAM, driver and hardware encoder.
- [ ] Validate OBS authenticated localhost WebSocket and game-window-only recording. Record a test match or synthetic capture, measure FPS, dropped frames, disk size and stop/recovery behavior.
- [ ] Verify documented Live Client Data endpoint behavior and collect clock anchors from a test game; check unavailable endpoint/backoff handling.
- [ ] Validate FFmpeg/ffprobe extraction with synthetic test video and timestamp manifest.
- [ ] Test local model runtime and model sizes, peak VRAM, output validity and processing latency on a short consented clip.
- [ ] Document blockers and decide whether OBS, Wails, and the selected inference runtime remain suitable.

Exit gate: evidence-based feasibility checklist; unavailable Windows hardware does not block M1 offline fixture development. Do not mark GPU or capture tested from a non-Windows workspace.

## M1 — Match-history vertical slice (first implementation)

- [ ] Scaffold Go module, migration runner/SQLite repository, transport boundary; build fixtures and unit tests first.
- [ ] Normalize synthetic account, matches, participants, frames and events; idempotent imports and missing/unknown event handling.
- [ ] Implement match history, champion/role grouping, CS/gold trends and source coverage; no model required.
- [ ] Add minimal desktop UI or local prototype for player profile and match detail using clearly labeled fixtures.
- [ ] Add Riot account/Match-V5 adapter when authorized key available; timeouts, caching, rate-limits and secrets outside Git.
- [ ] Add region/Riot ID resolution, recent ranked match pagination/filtering and incremental synchronization without duplicates.

Exit gate: repeat import of the same fixture yields same facts and metrics; unknown/missing fields handled; UI opens match detail; live API verification is explicitly pending or completed with authorized key, not faked.

## M2 — Capture and timing

- [ ] OBS recorder adapter and manual file import with consent/state controls.
- [ ] Local game detection, passive event collector, clock anchors, reconnect and crash recovery.
- [ ] Reconcile live session and post-match record; manual matching fallback.
- [ ] Benchmark capture on Windows; annotate at least three visual event anchors.

Exit gate: record one authorized test match, link correct match ID, recover usable local file and estimate timing accuracy (initial ±1s target), show partial/unmatched state correctly. No live tactical conclusions.

## M3 — Segment planner and media

- [ ] Candidate detection, bookmark/non-event sampling, variable pre/post windows, rank + merge overlapping intervals.
- [ ] Clip bounds validation and FFmpeg extraction with approximate vs precise mode, provenance and actual timestamps.
- [ ] Persist durable jobs, retries, leases and temp-file cleanup; restart/idempotency tests.
- [ ] Build timeline/player view, source discontinuity warnings, configurable local disk cap and deletion controls.

Exit gate: generate 3–5 useful clips from a recorded test match; compare with known anchors; retries don't duplicate results, incomplete/missing files do not break the profile.

## M4 — Local AI and evidence review

- [ ] Mock adapter, local provider adapter and explicit manual export; model selection and runtime resource limits.
- [ ] Deterministic facts + ordered frame manifests, versioned schemas/rubrics and evidence validation.
- [ ] Store findings with uncertainty, alternatives and correction/rejection controls.
- [ ] Benchmark held-out consented clips vs skilled human review; compare 4B vs 8B when hardware permits, measure false claims, abstention, VRAM, latency.
- [ ] Pause heavy analysis during a new match; degrade to telemetry-only when local model unavailable.

Exit gate: model findings have valid sources and actionable coaching; unsupported observations fail/review as uncertain; preliminary latency and evidence targets documented, not asserted without test.

## M5 — Personal learning OS

- [ ] Practice opportunity taxonomy, recurring finding groups and comparison contexts.
- [ ] Champ pool profiles, patch-aware matchup notebook, persistent goals and active recall review.
- [ ] Session workflow: choose objective, play one/two games, review selected evidence, track next objective.
- [ ] User control over memory, confidence, data export/deletion.
- [ ] Run a 20–30 game personal pilot, track time to review, accepted/corrected findings, adherence and comparable habit changes.

Exit gate: demonstrate useful learning loop and measurable correction opportunities, without claiming causal rank gains from a small sample.

## Later milestones

Native Windows capture if OBS setup/performance is a real issue; reference-player study with approved replay access; friends/cohorts with explicit consent; optional cloud or paid APIs only by opt-in; additional games. Public release requires secure Riot production key flow, product approval, license audit, privacy/retention policy, dependency signing/update strategy and safety review. Monetization only after validation.

## Next action

Start M1 with synthetic fixtures and SQLite model, keep recording and inference provider contracts small, and use M0 Windows tests when the gaming PC is available. Do not add application code in this documentation-only initialization commit.
