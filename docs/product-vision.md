# Product vision

RankLab helps a time-constrained League player carry one useful decision from today's games into the next session. A session contains one or two games, a short review and one concrete action. The Windows PC holds the journal and all recordings. The first release works without paid coaching, AI or account setup.

## What the player does

1. **Before queueing**, recall the last cue without seeing it. Reveal and self-grade. Pick one focus. Returning after a week should require no rereading.
2. **During play**, focus on the game. In v0.1 a separate recorder can run with permission. RankLab gives no live advice.
3. **After play**, choose one decision. Watch the lead-up, pause and name a choice before revealing the outcome. Judge the information available at the time. Record an observation and a short cue.
4. **At the next comparable opportunity**, record whether the cue was applied. Keep recall separate from execution. Carry a cue across games when appropriate.

Use one primary window of up to 90 seconds. A second comparison can wait. A player without footage can complete a notes-only review. No match history or external inference should delay the journal.

## Example prompts

| Focus | Decision to review |
| --- | --- |
| Zed, trading | Before using W to trade, what escape route would remain? |
| Akali, teamfighting | Which threat made entering now risky, and what could you wait for? |
| Anivia, wave management | What wave state should you leave before moving to river? |
| Any mid, macro | What do you gain by leaving lane, and what do you give up? |

These are prompts for reflection. A death alone proves nothing about the original decision. Video shows what was on screen, never where the player was looking.

## Pilot

Use five sessions on one main. Pick a repeatable scenario in advance, such as the first eligible mid-lane trade between minutes 3 and 8. Review it even if the result was good. Use extra bookmarks for discovery, and keep them out of this sample. Log the next attempt against the previous cue.

| Measure | Proposed initial gate |
| --- | --- |
| End of final game to first playable review | Within 30 seconds in 4/5 sessions with recordings |
| End of final game to saved cue, including wait time | Under five minutes in 4/5 sessions |
| Recall before revealing the cue | At least 3/4 later sessions |
| Comparable decisions with usable evidence | At least 3, extending the pilot if necessary |
| Required recurring fees | Zero |

Use an external stopwatch starting at game end until automatic timing exists. Record missed and skipped sessions, unwatched footage and inconclusive results. Unavailable video is a coverage gap. Report raw counts. These gates assess usability, not proof of skill improvement.

**Execution** = applied / (applied + missed) for comparable observed situations only. Show no opportunity and unclear separately. If there are zero eligible attempts, display no estimate. Never interpret less frequent deaths or a missing observation as improvement. Break down by champion, focus and context before drawing conclusions. Compare more games before claiming a sustained trend.

## Scope

Own the journal, evidence selection and practice logic in-house. Reuse free recording and playback tools. Later, add automatic recording, match enrichment, matchup notes and optional evidence-based coaching. High-rank benchmarks require comparable patch, role, skill and game context. Friends, public release, additional games and monetization remain separate decisions.
