# Data model

Status: conceptual schema, not migrated · 2026-12-29

Use SQLite with migration versions, foreign keys enabled, transactions, and parameterized queries. Separate immutable source data from derived interpretations. Use synthetic fixtures in the repository. All times are UTC ISO-8601 or integer milliseconds (label each field); game and recording times are local to a match/recording.

## Entities

| Entity | Key / relationships | Important fields |
| --- | --- | --- |
| player | internal ID; unique PUUID where available | Riot ID, region, last sync; treat PUUID as personal data |
| match | unique Riot match ID | queue, patch, start/end UTC, duration, participant list, ingest state |
| participant | match ID + participant ID | player association, champion ID, role, team, outcome, aggregate stats |
| frame | match ID + timestamp + participant ID | gold, XP, CS, position, source version and missing fields |
| capture_session | local UUID; optional match ID | start/end, mode, provider, state, confirmation confidence |
| recording | recording ID; capture session | path, format, actual duration, bytes, availability, checksum, pinned/retention |
| clock_sync_point | session/recording ID + sample ID | game_ms, video_ms, monotonic timestamp, observation bounds, discontinuity ID |
| source_event | unique source + source event key scoped to match/session | type, game_ms, participant IDs, position if known, raw source reference |
| review_segment | segment ID; match and recording IDs | requested and actual game/video start/end, mapping version/uncertainty, selection rationale, planner version |
| segment_event | segment + event | event association (many-to-many) |
| media_artifact | artifact ID; segment | local path, format, duration, bytes, checksum, availability, retention state |
| job | unique job type + input identity/version | state, attempt count, lease, retry time, error category, output identity |
| inference_run | ID; match/segment | provider/model/build, prompt/rubric version, inputs/hash, latency, status, validation/cost metadata |
| coaching_finding | ID; run/match/segment | skill, observed facts, interpretation, action, confidence, coverage, decision alternatives, user review state |
| finding_evidence | finding + evidence ID | source event/frame/clip reference, precise timestamps, available/removed |
| practice_opportunity | ID; match/skill | comparable context, opportunity exists, applicable/unknown, observed outcome |
| mistake_pattern | player + skill + rule version + context grouping | validated findings, comparable opportunity count, trend window, uncertainty |
| training_goal | player + goal ID | target behavior, measure, context, status, created/updated, evaluation window |

Derived analytics should be reproducible from source version + rule version. Do not create fictional fields for ability use, hidden visibility or wave state when the source lacks them. A missing observation is not a negative result.

## Important invariants

- A game event's time is not a video offset. A review segment references a specific recording and mapping version.
- A recording may be unmatched; never auto-merge ambiguous candidates. Match correction updates downstream derived artifacts or marks them stale.
- Preserve event provenance (live, Match-V5, human, model); don't equate different sources solely on similar timestamps.
- One match can have no footage or multiple files; one finding can depend on multiple clips/frames/events.
- Store a measured confidence/coverage reason; model self-confidence alone is not calibrated probability.
- A user rejection/correction is append-only feedback for evaluation. Keep the original interpretation and current accepted view until deletion.
- Unique job inputs (stage + source identity + processing/rubric version) enable idempotent results. Re-analysis creates a new version, not duplicate input facts.
- File deletion must update artifact availability and respect referential integrity. Do not leave a playable link that no longer exists.
- Keep raw source only where necessary and permitted; retention/deletion controls apply to source and derived data.

## Trend calculation

Define denominator and context per skill; e.g. verified risky ability commitments / comparable observed trade opportunities (not deaths per game). Eligibility includes champion, role, patch, matchup and relevant game state when known. Report sample size, time window, unknown/missing coverage and limitations. Small samples are descriptive only. Avoid global averages masquerading as matched reference comparisons.

## Indexes and query paths

Index player → match start, match → event timestamp, record/session → anchors, match → review segments, player → skill/context opportunity, finding → evidence, and job state/next retry. Unique external match IDs and source event keys enforce deduplication. Confirm query plans with realistic synthetic histories before additional indexes. Use migrations and transactional updates for ingest, lease claims and job transitions.

## Example normalized event

```json
{
  "match_id": "synthetic-match-001",
  "source": "match_v5",
  "source_event_key": "example-kill-1",
  "type": "champion_kill",
  "game_ms": 270000,
  "participants": [2, 7],
  "provenance": "synthetic_fixture"
}
```

Illustrative shape only; real Riot records have source-specific fields and schema revisions. Adapter tests must use documented fields and handle unknown event types without failure.
