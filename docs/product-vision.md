# Product vision

Status: initial specification · 2026-12-29

## Problem

Competitive games reward learning, but ranked volume alone does not guarantee improvement. Busy players have limited time and attention. They may play one or two matches, notice mistakes, then forget the details or spend more time reviewing than playing. Existing statistic dashboards describe outcomes well, but the user needs a reliable feedback loop across games.

RankLab starts as a personal, local-first League of Legends coach. It should eventually be shareable with friends; commercial distribution is optional, not an MVP requirement. We own the coaching pipeline instead of relying on a paid coaching product.

## North star

Meaningful skill improvement per hour invested. A short session should end with a specific practice objective and supporting evidence, not a wall of generic observations.

A skill score is optional and not an established measurement. Track opportunity-adjusted behaviors, compare comparable contexts and show coverage and uncertainty. Win rate and KDA are secondary outcomes; do not treat winning as proof of good decisions.

## Learning loop

1. Choose a focus before queueing: one or two measurable skills.
2. Play one or two matches normally while authorized capture runs.
3. After the match, collect match data, locate significant events and select short clips.
4. Review the highest-value moments with timestamps and evidence.
5. Reflect actively: what options were available, what did the player choose, why might the alternative be better?
6. Add validated observations to long-term mistake history and suggest a next-game focus.
7. Re-evaluate that focus across comparable subsequent opportunities; don't punish a player for not encountering an opportunity.

Target a five-minute review and low overhead. A 2–5 minute post-game report is a preliminary performance target, not a measured SLA.

## MVP experience

| View | User problem | Function |
| --- | --- | --- |
| Player profile | What do I usually play? | Riot ID + region, match history, role and champion distribution, data coverage |
| Match review | What mattered in this game? | Event timeline, telemetry, synchronized original POV, selected clips |
| Coach | What should I change? | Short grounded findings, uncertainty, optional deeper questions |
| Champion lab | Which champions and matchups deserve practice? | Personal pool, sample sizes, matchup notes, champion-specific practice goals |
| Learning journal | Am I fixing the same mistakes? | Observations, corrections, opportunities, trends, goals and review history |
| Settings | What is being recorded and where? | Recording consent, status, provider configuration, storage cap, model configuration, exports/deletion |

A sample learning focus could be early-game trading on an assassin: review trades where a key mobility ability was committed, identify what information was visible, and track subsequent comparable trade opportunities. Champion recommendations must use actual matches and user preferences, not fictional statistics. Sample starter pool for testing: Zed, Akali, Anivia (AD assassin, AP assassin, control mage); this is a fixture/design example, not a claim about any player's performance.

## Micro, macro and knowledge

- Micro: spacing, execution, ability use, trade windows, reaction and positioning. Requires visual evidence when telemetry cannot establish the behavior.
- Macro: recalls, lane tempo, wave states, objective setup, rotations, vision, side-lane assignments and lead conversion. Combine structured events and relevant visual context.
- Knowledge: champion matchups, power spikes, item/ability facts with patch provenance, and active recall exercises.
- Reflection: present decision alternatives rather than assuming the observed outcome proves a single decision was wrong. Allow users/coaches to correct or reject model findings.

## Scope boundaries

P0: Windows-only, League of Legends, personal use, normal recorded gameplay; fixture-first match import, capture, synchronization, segment export, basic coach and history.

P1: richer champion packs, matchup study, practice reminders outside a match, opportunity-level trends, high-Elo comparative analysis only where authorized data and comparable scenarios exist.

Later: native capture provider, friends/cohort features with consent, other games, optional opt-in cloud sync, distribution and monetization. Public release requires a separate review of Riot registration and approval, privacy, licensing and key handling.

Out of scope: live suggestions, automated ability/click input, hidden opponent information, memory access, commercial dependence on paid competitor services, training models from scratch, a cloud backend and subscriptions in the MVP.

## Success criteria

- Import and navigate real available match metadata without a recording, and mark limited/missing evidence clearly.
- Link an automatically captured local file and at least three event clips to the correct match and timestamps within an agreed measured tolerance.
- Provide no more than three actionable priorities by default, supported by evidence; user can open the relevant source and dismiss a finding.
- Detect repeated findings only when enough comparable evidence exists. Report sample size and uncertainty; avoid causation claims from descriptive trends.
- Respect disk cap, stop/delete recording controls, export/delete personal data, and avoid cloud uploads by default.
- In a short pilot, the player can identify and apply the next-session objective without manually reviewing the full VOD. Measure review time and coach-vs-human agreement before expanding scope.
