# Coaching and AI decision record

**Decision** — Ship a human-led review with deterministic prompts. Exclude local model inference, model downloads, GPU sizing, remote API calls and AI credentials from v0.1. No subscription or per-review charge is required. The reason is the uncertain value of generated advice and the desire to keep review fast. No model quality benchmark has been conducted.

## Baseline

Select a prompt by champion and focus. Let the player identify the decision, respond before watching the outcome, record what happened and choose a cue. Next session, ask for the cue from memory before showing it. Use human ratings for recall and execution. Include successful and inconclusive situations.

## Possible later hosted experiment

A stronger hosted provider is a hypothesis. No provider has been selected or authorized. Before introducing one, require a separate product decision, per-request consent, a reviewable payload, a cost ceiling, retention disclosures and a way to revoke access. Never send complete recordings, raw identities or chat by default. Avoid relying on a consumer subscription as an API key. No mandatory service or silent fallback.

1. Compare a champion-specific prompt against model assistance on the same consented moments. Keep held-out games separate from tuning.
2. Supply the smallest useful timestamped evidence, include what was visible before the outcome, and identify any spectator perspective. Restrict claims to the available resolution. A sparse frame sample cannot reliably establish a fast combo.
3. Separate facts, interpretation, an alternative and uncertainty. Reject missing evidence IDs, out-of-window timestamps, unverified patch facts and invalid structures. Keep suggestions separate from accepted observations and never overwrite a player's cue.
4. Have a skilled reviewer compare results without knowing their source. Track evidence alignment, unsupported claims, appropriate abstention, actionability, recall, review duration and total cost. Check whether the same choice is rated differently when the outcome is hidden.
5. Proceed only if assistance improves useful feedback over the baseline within the time and cost budgets. Otherwise keep the manual review. Any future processing runs after play, outside the path to first review.

See [product vision](product-vision.md) for the session pilot and [data model](data-model.md) for evidence boundaries.
