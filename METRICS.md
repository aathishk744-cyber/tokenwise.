# Product Metrics

## Status
This document proposes metrics to instrument. It does not report measured production usage or customer traction.

## Activation
- `workload_started`: user begins a new workload
- `workload_completed`: valid workload is calculated
- `workload_saved`: workload successfully persists
- `first_recommendation_viewed`: user opens optimization results

## AI intake quality
- Extraction request success rate
- Schema validation failure rate
- User correction rate by field
- Manual-entry fallback rate
- Average extraction latency
- API cost per successful extraction

## Product engagement
- Workloads created per active user
- Saved workload revisit rate
- Repeat usage within 7 and 30 days
- Recommendation detail engagement
- Export/share usage, if implemented

## Recommendation quality
- Recommendation acceptance rate
- Estimated savings distribution
- User-reported usefulness
- Rate of recommendations rejected due to quality concerns
- Difference between estimated and observed spend, where users voluntarily provide actuals

## Reliability and safety
- API error rate
- Database save/load/delete success rate
- Rate-limit events
- Daily AI API spend
- Build and test status

## Privacy
Collect only the events needed to improve the product. Avoid sending prompts, raw workload descriptions, API keys, or sensitive customer data to analytics. Establish a retention policy before adding analytics collection.
