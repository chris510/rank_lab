# RankLab agent instructions

## Goal and scope

RankLab is a local-first competitive gaming learning OS. League of Legends and Windows are the initial scope. Read [product vision](docs/product-vision.md), [architecture](docs/architecture.md), and [roadmap](docs/roadmap.md) before implementation. The goal is useful improvement per hour played, not additional dashboards or automatic gameplay decisions.

## Engineering rules

- Keep the first loop in Go with embedded browser assets. Consider a desktop shell after testing actual Windows playback. SQLite is the source of truth locally. Do not add a hosted backend, message broker, container orchestration, authentication or billing without a documented need.
- Keep domain logic independent of Riot, OBS, FFmpeg, and model-runtime adapters. Use narrow interfaces and dependency injection where replacement/testability matters; do not abstract every function.
- Keep coaching player-authored. Do not add local AI, model downloads, paid inference or uploads. A future hosted experiment needs an explicit product decision and consent.
- Match history import, job execution and media generation must be idempotent and resumable. Store normalized clocks in integer milliseconds; distinguish game, video, and monotonic clocks. Never silently assume they share an origin.
- SQLite migrations are forward-only, versioned and tested. Use transactions for consistency; unique keys and durable state prevent duplicate matches, events, jobs and artifacts.
- Respect timeouts, cancellation, backoff, bounded concurrency, Riot rate limits and disk/GPU limits. Do not busy-loop when a game or dependency is missing.
- Do not run expensive inference or transcoding while the player is in an active match by default. Capture and passive permitted telemetry only.
- Prefer existing maintained open-source libraries and tools; verify licenses and redistribution terms before packaging. No paid vendor dependency by default.
- Record important decisions and assumptions in the affected documentation; update acceptance criteria when scope changes. Distinguish measured results from proposed targets.

## Player privacy and fair play

- Use official documented Riot game/match interfaces and normal user-authorized video capture only. No game-memory reads, hooks into gameplay, anti-cheat bypass, input injection, hidden-information access, or live personalized coaching. Do not display tactical conclusions during a match.
- Review registration and applicable Riot policies during M0 and before adding live integration. Never embed a production Riot key in a desktop binary. A private development-only key is provided by the owner locally; use a backend or approved flow for public distribution.
- Default to recording the League game window, not the whole desktop. Do not record microphone/voice chat by default. Show clear recording state and controls, respect user consent, retention limits and deletion requests.
- Prevent uploading footage, identifiers or telemetry to any cloud/model provider without an explicit user choice. Do not store credentials or raw game/user data in Git; use OS credential storage/config outside the repo, and synthetic fixtures in tests.
- Treat evidence from spectator replays differently from original POV; never infer camera awareness or exact player intent from spectator view alone.
- Do not copy another publisher's interface or proprietary code/assets. Use competitor findings to validate capabilities, not recreate designs.

## Test and review requirements

- Unit-test domain logic, window merging, clock mapping/uncertainty, deduplication, retention and benchmark formulas. Use fixed seeds and synthetic/offline fixtures.
- Integration-test SQLite migrations, Riot adapters using recorded synthetic HTTP responses, OBS and FFmpeg adapters with test videos, and inference adapters with malformed/timeout responses.
- Run Windows-only smoke tests on actual hardware before declaring recording/GPU features complete. A non-Windows workspace may validate pure logic but cannot prove native capture or game integration.
- Evaluate coaching on annotated fixtures; measure agreement, unsupported claims, evidence accuracy and next-action usefulness. Never claim learning gains without observed data.
- Review changes for secrets, privacy, fair-play compliance, error handling and operational cost. Small commits; no unrelated changes. Report tests run, failures, assumptions and outstanding validation.

## Review contract

Prioritize issue #1 and the five-session pilot. Require a usable review without external services. Keep recall separate from execution, protect the prior answer until reveal, and exclude unknown or inapplicable opportunities from rates. Test journal restart, duplicate saves, stale writes, media bounds, deletion and export. Keep tests offline with synthetic data only.
