# Architecture

Status: proposal, not implemented · 2026-12-29

## Decisions

| Topic | Initial choice | Rationale / trigger to revisit |
| --- | --- | --- |
| Platform | Windows 10/11 desktop | Capture and runtime proof on the actual gaming PC; other OS later |
| UI | Wails + React + TypeScript (proposed) | Go orchestrator and accessible desktop UI; validate packaging on Windows |
| Backend | Go modular monolith | Low operational complexity; split processes only if profiling or isolation needs justify it |
| Data | SQLite with migrations, local media | Durable local state, no hosted DB |
| Capture | OBS Studio WebSocket adapter; manual media import fallback | Free mature recording, replaceable with native Windows capture if setup/performance warrants |
| Timeline | Official Match-V5 and Live Client Data API | Post-match authoritative events plus passive local clock/event samples |
| Media | FFmpeg/ffprobe | Extract and encode selected ranges, inspect timestamps |
| AI | Ollama/local vision-language provider; mock and manual export fallback | No required inference subscription; optional user-authorized API provider later |
| Execution | Durable bounded local job queue | Retries, restart recovery; no distributed queue needed |
| Privacy | Local by default, per-user retention policy | No mandatory upload or accounts |

Reference feasibility hardware: a Windows PC with consumer NVIDIA GPU and 12–16 GB VRAM. This is a proposed target, not a confirmed machine configuration or minimum. Do not choose larger models or batch sizes before benchmarking.

## Component diagram

```mermaid
flowchart TD
  L[League game window] --> R[Recorder provider]
  L --> E[Live Client Data collector]
  R --> V[(Local recording)]
  R --> S[Clock synchronizer]
  E --> S
  E --> D[(SQLite)]
  S --> D
  M[Riot Match-V5] --> I[Post-match importer]
  I --> D
  D --> J[Durable processing jobs]
  V --> C[Clip planner and FFmpeg]
  J --> C
  C --> K[(Local clips and frames)]
  K --> A[Local inference provider]
  D --> A
  A --> F[Validated evidence and findings]
  F --> D
  D --> U[Desktop learning dashboard]
```

The recorder captures pixels, not game telemetry. The Riot replay engine reconstructs game state and can seek/export highlights; it does not reproduce the player's original cursor and camera behavior. Treat the Replay API as a separate optional post-match evidence provider, not a permanent storage format.

The Match-V5 timeline contains timestamped events and periodic participant frames; it is not a continuous record of movements, inputs or lane wave state. Never label inferred micro mistakes as measured facts from this data alone.

## Collection lifecycle

1. Start a local session when an authorized ranked match is detected (manual start/import fallback). Record only the League game window, with a visible status and an explicit stop control. Microphone/desktop audio and other windows are excluded by default; verify source settings.
2. Capture via OBS using hardware encoding where available. Start at 1080p60 H.264/MKV, evaluate 4–8 Mbps or quality-based settings; tune visually and by FPS, not by a hardcoded bitrate. OBS WebSocket start/stop/status and recording path support synchronization.
3. Poll documented local Riot event and game-time endpoints at a measured cadence (initial hypothesis 1–2 s), dedupe by session/event ID, use bounded timeouts and backoff, and shut down on game exit. Live activity is capture + allowed passive data only.
4. Finalize when game and recording end. Handle disconnections/crashes as distinct partial sessions; use explicit end-of-game evidence or a timeout, not a transient HTTP failure.
5. Fetch official match and timeline through authorized Riot APIs. Account-V1 resolves Riot ID to PUUID, and Match-V5 obtains recent match IDs, records and timelines using the correct regional route. Associate session by participant, plausible start/duration, queue, and authoritative ID when available; require manual confirmation if ambiguous.
6. Reconcile live data against post-match data. Persist raw source (where authorized), canonical event references and provenance; don't overwrite unique source observations. Plan segments, produce clips, analyze locally, and update findings/goals. Defer costly jobs if another match starts.

## Capture providers

Define narrow provider interfaces for start, status, stop, imports and capability reporting, rather than baking OBS into domain logic. The app must not start or stop a user's unrelated OBS recording. Require explicit consent to control the intended recording session, use authenticated localhost WebSocket, and surface dependency/configuration failures. A manual import path lets us validate the review pipeline without OBS or League running.

Future Windows-native candidate: Windows Graphics Capture + hardware encode. Test first; do not use undocumented hooking/memory access. Overwolf's recorder SDK is a research alternative only, subject to its terms/approval; not a required dependency.

## Time synchronization

Store game elapsed time, video PTS/recording duration, local monotonic time and sampling uncertainty. Poll the local game clock and recorder duration closely together, record request/response bounds, and use periodic anchor pairs. Piecewise interpolation maps game time to video time within uninterrupted intervals. Detect clock discontinuity, pauses, reconnects, dropped segments and sample gaps; split mappings when needed. If mapping is uncertain, require manual alignment or label the clip unverified. Never extrapolate far beyond anchors without explicit uncertainty.

Example: recording starts 24 seconds before game start. An event at 270,000 ms game time might map to 294,000 ms video time; this simple offset is only an illustrative uninterrupted case.

Use ffprobe timestamps and visual checks against known events. Proposed pilot tolerance: within ±1 second for most annotated events; record p50/p95 errors and coverage, rather than claiming this is achieved.

## Event selection and extraction

Select events after the match by combining live events, Match-V5, non-event samples, user bookmarks and rule-derived signals. Include positive examples as well as mistakes. A death does not prove that a mistake occurred.

| Candidate | Starting pre-roll | Post-roll |
| --- | ---: | ---: |
| Kill or trade | 30 s | 15 s |
| Death | 60 s | 15 s |
| Recall candidate | 45 s | 15 s |
| Objective decision | 90 s | 30 s |
| Teamfight | 60 s | 30 s |
| Bookmark | 60 s | 30 s |

Ranges are initial heuristics, not all directly available as game events. Recognize the selection bias: sample representative early lane and non-death moments, plus anomalous CS/gold changes, to catch mistakes that do not cause an event. Rank by learning focus, consequence, uncertainty and context; cap review budget, clip to recording bounds, merge overlapping ranges and keep the event IDs for each. Expand when relevant decision context is missing.

Use stream-copy only when keyframe-aligned approximate boundaries are acceptable. Re-encode selectively for precise clip bounds. Preserve the source match/recording mapping and actual output duration. Write to temporary files, validate with ffprobe, then atomically finalize; never delete the source on failed extraction.

## Durable jobs and failure handling

Stages: recorded → awaiting match → reconciled → segments planned → extracted → analyzed → complete (or partial/failed). Use a job table with immutable input/version identity, unique dedupe key, status, attempt, leases, timeout and next retry. Transactional job claims and result commits; bounded retries with backoff, cancellation and visible errors. Reconcile stale leases after app crash, retain original video until eligible cleanup; repeated execution must not duplicate findings/artifacts.

Cap concurrency: one high-cost GPU job initially, CPU extraction bounded, no heavy jobs during an active game by default. Record stage durations, retry counts, disk bytes, dropped-frame stats and inference errors. Use structured local logs without secrets or raw user data.

## Storage and retention

- SQLite: match facts, event index, mapping, job state, model findings and personalized training history.
- Local disk: original recordings, clips, temporary frames; paths tracked in SQLite. No required cloud media.
- At 4 Mbps a 30-minute video is ~0.9 GB (decimal, before audio/container overhead); 5×90 seconds is ~0.225 GB. These are arithmetic estimates, not capture measurements.
- Default proposal: configurable disk quota (e.g. 20 GB), keep last 5–10 full games as space permits, preserve bookmarked clips, delete unpinned eligible oldest material only after successful processing. Handle disk-full before recording, show space and deletion preview/control.
- Do not rely on .rofl archival: Riot replay playback expires across patches and availability/rate limits apply. Export useful footage promptly.
- Never persist temporary AI frames beyond their purpose; provide export and deletion of media and metadata together. A deleted clip marks visual evidence unavailable rather than falsely claiming it can still be reviewed.

## API and security details

Riot development API keys expire and are for development, not a public application. Store user-provided development keys in private OS credentials/configuration and never commit them. Follow rate-limit headers and Retry-After; cache patch-versioned data. For distributed public access, apply for production approval and use a secure server-side key boundary; no shared production secret in a client binary.

Restrict local connections to documented loopback endpoints, verify the Riot local certificate where available, never disable verification globally, and authenticate OBS WebSocket. Prevent shell injection by passing validated FFmpeg arguments, restricting media paths, and escaping UI text/model output. No recording of unrelated desktop content, no raw footage uploaded unless explicitly enabled, no input automation, no game-memory access, no live recommendations.

## References

- [Riot League developer documentation (Game Client and Replay APIs)](https://developer.riotgames.com/docs/lol)
- [Riot developer portal / API keys](https://developer.riotgames.com/docs/portal)
- [Riot third-party application policy](https://support.riotgames.com/en-us/riot/events/third-party-applications)
- [Riot replay FAQ](https://support.riotgames.com/en-us/league-of-legends/gameplay/replays-faq-pro-tips/)
- [Riot League Director](https://github.com/riotgames/leaguedirector)
- [OBS remote control](https://obsproject.com/kb/remote-control-guide)
- [OBS WebSocket protocol](https://github.com/obsproject/obs-websocket/blob/master/docs/generated/protocol.md)
- [OBS recording guide](https://obsproject.com/kb/standard-recording-output-guide)
- [FFmpeg documentation](https://ffmpeg.org/ffmpeg.html)
- [Windows Graphics Capture](https://learn.microsoft.com/en-us/windows/uwp/audio-video-camera/screen-capture)
