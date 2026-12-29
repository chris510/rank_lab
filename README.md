# RankLab

**Get more out of every game.**

RankLab is a local-first learning OS for competitive gaming, starting with League of Legends on Windows. It turns a player's match history and recorded gameplay into evidence-backed coaching, recurring mistake tracking, champion mastery, and focused practice for the next session.

## Product goals

- Make one or two games a meaningful practice session, not just another ranked result.
- Capture gameplay automatically and synchronize it with official match telemetry.
- Review selected moments instead of shipping or analyzing an entire recording.
- Track whether the same mistakes become less frequent over time.
- Keep recordings and personal coaching data on the player's machine by default.
- Build in-house on free/open-source tooling; no required paid coaching subscription or hosted AI service.

## Status

**Design / feasibility.** No application code or Windows GPU benchmark has been completed yet. Architecture decisions are proposals until the validation gates in the roadmap pass.

| Document | Purpose |
| --- | --- |
| [Product vision](docs/product-vision.md) | Learning experience, scope, success criteria |
| [Architecture](docs/architecture.md) | Local Windows app, telemetry, media, jobs, APIs |
| [Data model](docs/data-model.md) | Entities, evidence, clocks, durable relationships |
| [AI analysis](docs/ai-analysis.md) | Local models, selection, feedback, evaluation |
| [Competitor research](docs/competitor-research.md) | Market evidence and build-vs-reuse decisions |
| [Roadmap](docs/roadmap.md) | Milestones, acceptance criteria, feasibility tests |
| [Agent instructions](AGENTS.md) | Engineering, safety, and documentation conventions |

## Proposed stack

Go + Wails with React/TypeScript; SQLite; OBS Studio via its WebSocket API as a replaceable capture provider; FFmpeg/ffprobe; Riot's documented APIs; Ollama or another local model runtime via a replaceable inference provider. Windows 10/11 first. A reference target is a consumer NVIDIA GPU with 12–16 GB VRAM, not a minimum requirement or a measured benchmark.

## Development philosophy

Reuse mature components and build the learning loop in-house. Prefer deterministic analytics over AI where possible. Keep analysis post-match, evidence-backed, and honest about uncertainty. Start with a single-process local application and add complexity only after profiling or a demonstrated need.

## Riot Games notice

RankLab is an independent project, not endorsed by Riot Games. Before distributing the application, register it with Riot Developer Relations, confirm the permitted use of its APIs and applicable legal notices, and obtain any required production approval. No live coaching, input automation, game-memory access, or hidden-information features are in scope.

## Getting started

Read the [roadmap](docs/roadmap.md). The first implementation milestone is a deterministic match-history vertical slice using fixtures, followed by authorized Riot API integration and Windows capture testing.
