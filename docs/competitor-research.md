# Competitor and reuse research

Research snapshot: 2026-12-29. Public vendor documentation was reviewed; no commercial product has been independently installed, benchmarked or evaluated here. Offerings and pricing can change. Public claims are not proof of performance or access to proprietary internals.

## Competitive landscape

| Product | Documented approach | Relevance / limitations |
| --- | --- | --- |
| [Tactical Climb](https://tacticalclimb.gg/) | Ranked Windows POV recording, Riot match timeline, compressed full match uploaded, selected clips sent to Gemini, uploaded full video deleted after 24h, persistent clips and Player DNA/champion pool/training focus. | Very close to RankLab's original proposal. Validates the architectural pattern, not novelty. Homepage describes standalone Windows capture; [getting started](https://tacticalclimb.gg/help/getting-started) also mentions Overwolf, so implementation consistency is unverified. |
| [Manalytics](https://manalytics.lol/pro) | Player history, champion scorecards, relevant benchmarks, long-term habits and Codex MCP connection. | Good example of persistent learning and coverage labels. Do not assume every champion has deep mechanics coverage or a public consumer API. |
| [Skilldiff](https://skilldiff.ai/) | Match and timeline data, written timestamped coaching, game plans and loss-pattern reports; no VOD upload. | Strong example of cheaper telemetry-only pipeline; visual claims are limited to available data. |
| [Callup](https://callup.gg/ai-coach/league-of-legends) | Uploaded clips, sampled frames, coaching rubric, timestamped reports, assignment and trends. | Useful example of scoped visual review; vendor claims need independent assessment. |
| [Insights Capture](https://insights.gg/games/league-of-legends) | Automatic match recording and bookmarked kills, deaths, objectives; local editing/review. | Capture UX and event timeline inspiration; no verified public consumer integration API assumed. |
| [Outplayed](https://outplayed.tv/games/league-of-legends) | Windows capture modes, automatic event bookmarks/highlights, accessible local files. | Optional user-authorized manual import, not core dependency. Never move/edit its original files. |
| [YOUR.GG](https://your.gg/en/na/membership?region=na) | Ranked AI video coaching, champion/lane reports and tiered storage. | Another video and longitudinal coaching benchmark. Not dependent on their real-time features. |
| [Replays.lol](https://www.replays.lol/) | Automatic recording, key moments and AI-assisted reviews. | Recording workflow benchmark; implementation details not assumed. |
| [iTero](https://www.itero.gg/iTeroTheApp) | Personalized champion pool and macro coaching. | Champion recommendation concept; no live draft or tactical guidance in RankLab MVP. |

Pricing snapshot for context: Tactical Climb advertises €15/month for 30 reviews; Manalytics $4.99/month after a trial; Skilldiff $6.99/month for 30 match reviews; Callup $9.99/month for reviews subject to fair use. These are competitors' published plans, not recommended purchases; RankLab must work without paid coaching services.

Primary additional sources: [Tactical Climb capture/privacy/analysis details](https://tacticalclimb.gg/help/what-we-record), [Tactical Climb help center](https://tacticalclimb.gg/help), [Skilldiff pricing](https://skilldiff.ai/pricing), [Outplayed local recording paths](https://support.outplayed.tv/support/solutions/articles/9000303890-where-to-find-the-video-files).

## Adopt, don't reinvent

| Capability | Approach |
| --- | --- |
| Video capture/encoding | OBS Studio + hardware encoding; native Windows adapter later if needed |
| Game data | Official Riot APIs and normal replay client |
| Clip selection/cutting | Own planner + existing FFmpeg/ffprobe |
| AI inference | Local model runtime and open-weight vision models; no proprietary coaching-service dependence |
| Storage/querying | SQLite + local file system |
| UI, long-term coaching memory and practice | Own implementation, original design, verified evidence rules |
| Competitor imports | Optional user-authorized media file import; do not scrape proprietary databases or assume undocumented export APIs |

Overwolf offers a documented recorder with cached replay windows and event APIs; it is an alternate platform, not an MVP dependency. Review its current requirements, Riot policy and licensing before integration. [Overwolf recorder](https://dev.overwolf.com/ow-electron/reference/Overwolf-electron-APIs/recorder/Overview/).

## Differentiation as hypotheses

- Local-first, privacy-conscious analysis with no mandatory cloud upload or paid inference.
- Low-friction one/two-game learning sessions and an explicit measure of improvement per hour.
- Original longitudinal memory over comparable opportunities with human feedback, coverage and uncertainty.
- Event-driven local clip selection rather than uploading an entire match by default.
- Transparent, replaceable coaching and capture providers.

These are not established market gaps or unique claims. Tactical Climb already implements a closely related learning loop. The primary purpose is personal usefulness and in-house ownership. If commercialization is considered later, validate actual user value, retention, quality and economics first; do not copy competitor designs or assets.

## No-cost validation plan

Use public docs and demo/free reviews where available if useful, without required subscriptions. Independently compare deterministic telemetry output, local AI and skilled player review on the same consented clips. Measure whether coaching is accurate, evidence-aligned and useful; record baseline review time, source coverage, recording performance, export capabilities and memory over repeated sessions. Avoid running multiple recorders at once in performance tests.
