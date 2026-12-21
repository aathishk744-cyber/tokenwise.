# Pricing Sources and Data Quality

## Current status
**The prices in the application catalogue are illustrative demo values, not verified live provider prices.** They must not be used as a purchasing quote or represented as current provider pricing.

Before using this tool for real purchasing decisions, verify each model's current input, output, cached-input, batch, and committed-capacity pricing directly with the provider. Record the verification date, currency, billing unit, region, and any tier/volume conditions.

## Official provider pricing pages to verify
- OpenAI: https://openai.com/api/pricing/
- Anthropic: https://www.anthropic.com/pricing
- Google Gemini API: https://ai.google.dev/gemini-api/docs/pricing
- Mistral: https://mistral.ai/pricing
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing

For hosted open-weight models, pricing depends on the selected hosting provider and deployment configuration. Add the exact provider's official pricing URL before including those rates as verified.

## Required catalogue metadata for production
For every model, record:
- Provider and exact model identifier
- Input price per million tokens
- Output price per million tokens
- Cached input price and cache write/read conditions, if applicable
- Batch discount and eligibility conditions, if applicable
- Committed-capacity discount and minimum commitment, if applicable
- Currency, region, effective date, and source URL

## Application disclosure
Keep the in-product pricing disclaimer visible until the catalogue has been verified. Do not imply that the application fetches live provider prices unless that feature is implemented and tested.
