# Model Tiers and Routing Assumptions

## Purpose
TokenWise groups candidate models into broad capability/cost tiers to explore possible routing and downgrade scenarios. These are product heuristics, not independent benchmark results or guarantees of equivalent quality.

## Current approach
- Workloads include task/quality requirements.
- The recommendation engine considers eligible catalogue models and compares estimated cost scenarios.
- The engine exposes model alternatives and optimization levers.
- The user should review model suitability before adopting a recommendation.

## Important limitations
- A tier label does not prove that two models have equivalent accuracy, latency, reliability, context-window support, or safety behavior.
- The current catalogue prices are illustrative.
- Model availability and model identifiers can change.
- A production routing decision should be based on representative evaluations for the user's own prompts and outputs.

## Recommended evaluation process
1. Define task-specific quality criteria.
2. Build a representative, privacy-reviewed evaluation dataset.
3. Run each candidate model against the same test cases.
4. Score correctness, completeness, latency, refusal behavior, and failure rate.
5. Establish a minimum acceptable quality threshold.
6. Compare total cost only among candidates that pass the threshold.
7. Re-run evaluations when model versions or pricing change.

Do not describe tier routing as benchmark-validated until these evaluations have been performed and documented.
