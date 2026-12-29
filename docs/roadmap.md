# RankLab roadmap

The audit moved the learning experiment ahead of match history. Each milestone below has its own test. Hardware and live-service tests can run separately from the offline workflow.

## M0 · Test the premise

Use [the five-session protocol](product-vision.md#pilot) with one main, a local recording or notes, and a timer. Record one decision and revisit it on the next session. Measure friction before adding automation. Review Riot registration during feasibility and use synthetic fixtures for repository tests.

In parallel, [issue #2](https://github.com/chris510/rank_lab/issues/2) covers Windows testing. Confirm game-only capture, playback, seeking, performance and interrupted recordings on the actual machine. A cross-build alone cannot establish these results.

## M1 · One complete learning loop

[Issue #1](https://github.com/chris510/rank_lab/issues/1) covers v0.1 and the pilot.

- Choose a champion, focus and one or two games. Review one primary decision using a local video or notes.
- Mark a timestamp, replay the lead-up, answer a question before seeing the outcome, then save an observation and one next-game cue.
- Keep the answer hidden during next-session free recall. Record recall separately from execution. Log applied, missed, no opportunity or unclear.
- Persist completed sessions across restarts. Support export and deletion. Keep personal data out of the repo.

The v0.2 pilot adds optional reviewed-game context, a personal matchup notebook, repeated cue histories, filtered comparisons and manual text and image exports. These features rely on the player to select and judge the moment. Automatic inference and capture remain outside M1.

**Exit** requires a repeatable two-session test, a usable offline workflow and measured pilot results. If reviews take too long, address seeking and entry friction first. If recall is low, shorten or refine the cue.

## v0.3 · Shared interface and manual recording

Ship a shared review and journal UI for Windows x64, Apple silicon and a private browser build. Validate the manual browser recorder with a synthetic stream first, then test on each real OS. Check picker scope, stop behavior, downloaded file and seeking, dropped frames, GPU and memory pressure. The pilot and M2 hardware gates remain open.

## v0.4 · Desktop automatic pilot

The shared window recorder can now follow a single match via the local game API and propose time ranges. Verify a fresh arm, healthy start, manual and automatic stop, the actual event schema, browser background behavior and selected-window contents on Windows. Check a fight, a global objective and the fixed lane sample. Include a no-event game and a reconnect. See the [Windows setup and first game](windows-pilot.txt) or the [desktop guide](desktop-pilot.txt). This does not resolve the hardware, OBS, crash recovery or registration work in M2.

## M2 · Automate capture and synchronization

Use authenticated OBS control, manual arming and a game-window-only source. Collect allowed events and clock anchors. Support manual bookmarks, reconnects, crash recovery, partial recordings and storage limits. Read local ranges immediately. Add one optional comparison if the time budget permits.

**Exit** requires a complete Windows test, a verified capture scope, visible error handling and measured timing on independent visual anchors. Test at least three anchors across each file, near start, middle and end. Report individual errors with small samples. Target ±1 second on continuous intervals, and flag gaps.

## M3 · Enrich in the background

Bring back the fixture-first history work originally planned for M1. Normalize synthetic Match-V5 participants, frames and events. Verify idempotent reimport, missing fields, remakes and duplicate events. Add authorized incremental account sync, queue confirmation, coverage and champion/role breakdowns. Preserve user work if matching fails. Sample independent lane windows in addition to outcome-driven bookmarks.

**Exit** requires reproducible metrics and no blocked reviews when Riot is unavailable. Reserve live API claims for credentialed tests.

## M4 · Evaluate optional coaching

Start with deterministic prompts and a human baseline. Only evaluate a hosted model after an explicit product decision, cost ceiling and consent design. See [AI analysis](ai-analysis.md). Skip this stage if the baseline is sufficient.

## M5 · Personalize from repeated opportunities

Compare matched situations and versioned cues across 20–30 games. Use counts and coverage. Add richer matchup study or comparison views only if they change practice. Avoid causal rank claims. Public distribution, other games and commercial plans need a separate review.
