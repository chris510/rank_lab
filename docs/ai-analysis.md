# AI analysis and coaching

Status: proposal; evaluate on real consented gameplay before claiming accuracy.

## Principle

Use traditional analysis for measurable facts and candidate selection. Use a model to interpret visual evidence and propose alternatives only when needed. Local processing is preferred; no required paid API. Never turn a weak signal into a definitive coaching diagnosis.

## Pipeline

1. Compute deterministic metrics (CS/gold deltas, deaths, item timing, objectives, documented events, role/champion/patch context).
2. Select and rank candidate windows using event rules, periodic sampling, anomalies and manual bookmarks. Include successful decisions and non-death situations.
3. For each selected 60–90-second range (longer for macro if appropriate), choose frames at a low sampling rate for broad context and increase sampling around decision/ability windows. Crop HUD/minimap only when useful and retain sufficient full-resolution context. Keep every frame's timestamp. Do not pretend sampled frames are full-motion video.
4. Supply the model with an ordered evidence manifest, known game facts, patch-appropriate champion/rubric context, question and JSON schema. Ask it to separate visible facts, plausible interpretation, alternative and uncertainty. If visual evidence is incomplete, abstain or request a better segment.
5. Validate structured output against evidence IDs, timestamp bounds, schema, champion facts and contradictions. Do not execute model-generated shell/SQL or treat content as instructions. Store run provenance and latency.
6. Prioritize 1–3 next-game goals that are actionable and measurable. Human/user review can correct or reject findings. Update opportunity-aware memory only using applicable evidence; retain uncertainty and versioning.

## Provider interface and model selection

Implement a small inference adapter for local HTTP/JSON requests. It should report capabilities (text/image/video as supported by runtime), model/version, error, token or proxy usage, timing, schema support and cancellation. A deterministic mock and manual report export allow the rest of the product to work before GPU access.

Candidate: Ollama Qwen3-VL 4B and 8B variants via image inputs. Public listings describe ~3.3 GB and ~6.2 GB model downloads; runtime VRAM is larger due to image inputs, context/KV cache and buffers. Do not assume native video input under Ollama or guaranteed fit. Benchmark 12/16 GB target; start with 4B and compare 8B if available. Use bounded context, one model job at a time, and pause/avoid GPU analysis during matches by default. On weaker systems use telemetry-only and manual export.

A later optional external inference adapter must require explicit opt-in, disclose what data leaves the device and expected cost, and never reuse a consumer chat subscription as an undocumented API credential. Local-first default has no per-request API fee but consumes hardware, storage and electricity.

## Example structured finding

```json
{
  "skill": "trade_selection",
  "champion": "example_assassin",
  "evidence_ids": ["clip-1", "frame-6"],
  "game_ms": 270000,
  "observation": "The player committed a mobility ability before an enemy became visible.",
  "interpretation": "The commitment may have reduced escape options.",
  "alternative": "Consider holding the ability until more information is available.",
  "uncertainty": "The earlier minimap and cooldown state are not fully visible.",
  "confidence": "low",
  "next_practice": "Review comparable trades where an escape ability is available."
}
```

Synthetic illustration, not a verified play. The actual finding must anchor the observation in visible or authoritative evidence and never fabricate exact cooldowns, player attention or intent.

## Champion and matchup knowledge

Use patch-versioned official static data and curated original coaching rubrics. Keep sources, applicability and edition/patch. Differentiate standard champion mechanics from strategic judgment. Do not assert matchup-specific conclusions without evidence, sample size or current patch verification. Use benchmarks matched by champion/role/matchup/rank/patch and available game-state context when possible.

## Evaluation before automation

Create a small consented corpus of gameplay clips and independent human annotations across laning, trading, recalls, objective setup and teamfights. Record plausible alternatives and unknown facts. Use different games for tuning and held-out evaluation.

Measure:
- event-to-video synchronization (p50/p95 error and coverage);
- evidence alignment and correctness (including timestamp and action);
- false/unsupported findings, omissions and appropriate abstention;
- agreement with skilled human review on prioritized mistakes and alternatives;
- next action specificity/usefulness, player acceptance and time spent reviewing;
- latency, peak VRAM, FPS impact during recording, failures and bytes processed.

Initial example acceptance targets (to refine): no invented facts in manually reviewed findings, at least 80% timestamp/evidence alignment on a small annotated pilot, 2–5 min report latency on the reference PC, and one useful practice priority per reviewed session. These are proposed gates, not achieved results. A small pilot does not establish efficacy; assess progress on comparable future opportunities.

## References

- [Ollama hardware support](https://docs.ollama.com/gpu)
- [Qwen3-VL Ollama model library](https://ollama.com/library/qwen3-vl)
- [NVIDIA RTX 4070 family specifications](https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4070-family/)
