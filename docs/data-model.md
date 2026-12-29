# Journal and evidence model

## First release

The unit of work is a **practice session**. One session covers one or two games and saves one decision. The personal journal uses a single SQLite row per completed session, with a versioned schema, unique submission identifier, predecessor reference, completion time and validated JSON payload. The payload keeps the player's words and the exact prompt together. No model run or Riot match is required.

| Record within a session | Meaning |
| --- | --- |
| Context | Champion under review, focus, game count and selected game |
| Decision | Prompt and revision, choice before outcome, observation after outcome, next cue |
| Evidence | Optional local filename, media duration and decision point in integer video milliseconds. Derive a bounded 60 s before / 30 s after window |
| Recall | Response entered before reveal and self-rating against the prior cue |
| Execution | Applied, missed, no opportunity or unclear, attributed to the prior session's objective |

Session one has no preceding attempt. Later sessions point to the latest saved session. A repeated request with identical ID and data is idempotent. A different payload using the same ID or a stale predecessor must fail. Completed entries are immutable until the user erases the journal. Export before erasing. Drafts and video handles are transient.

**Counts** — keep recall separate from execution. Exclude unclear and no opportunity from the eligible denominator. Show raw coverage. A different champion, cue or scenario can make an attempt inapplicable. Global counts are a journal summary, never a skill score.

## Future entities

Normalize only when queries or capture require it. Retain immutable source observations apart from subjective findings.

| Group | Invariants |
| --- | --- |
| Player, match, participant, frame | Use local IDs plus optional external identifiers. Enrichment may arrive late. Preserve queue, champion, role, patch, region, coverage and source revision |
| Capture session, recording, clock anchors | One practice session can have multiple matches and recordings. Store time domains explicitly and never interpolate across gaps |
| Event, review segment, event links | Keep source identity, game time, video time, reason for sampling, decision instant and alignment uncertainty. Keep separate selection for discovery and evaluation |
| Media artifact and jobs | Pin verified clips before cleanup. Idempotent output by source and version. Missing evidence must stay visibly unavailable |
| Goals, opportunities and attempts | Follow a versioned goal across sessions. Record context and unknowns, supporting multiple attempts per goal. Index by skill, champion and time |
| Findings, evidence and corrections | Keep author, timestamps and evidence links, preserve user decisions when external data changes. Never require an inference run for a player-authored observation |

Keep monotonically versioned migrations and test upgrades. Use synthetic fixtures. Keep sensitive runtime files outside the public repository.
