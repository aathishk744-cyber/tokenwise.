
# TokenWise Pricing Sources

Verification date: December 21, 2026

All rates are USD per million tokens.

## Official sources

- OpenAI: https://developers.openai.com/api/docs/pricing
- Anthropic: https://platform.claude.com/docs/en/about-claude/pricing
- Google Gemini Developer API: https://ai.google.dev/gemini-api/docs/pricing
- Mistral: https://docs.mistral.ai/inference/pricing
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing/
- Together AI: https://www.together.ai/pricing

## Pricing methodology

The catalog uses standard global API pricing, not subscription prices.

OpenAI:
- Uses short-context standard rates.
- Batch API rates are separately published.
- Prompt-cache write charges are not included.

Anthropic:
- Uses first-party Claude API rates.
- Batch API provides a 50% input/output discount.
- Cache-write fees are not included.
- Haiku 5.5 rates shown are for prompts up to 100,000 tokens.

Google:
- Uses Gemini Developer API pricing.
- Carbon and Neon use implicit caching.
- Gemini 3.8 Flash introductory rates expire December 31, 2026.
- Gemini 3.8 Flash standard rates double on January 1, 2027.
- Cache storage is billed separately.

Mistral:
- Uses published global standard rates.
- Mistral 5 Flash and Nano are preview models.
- No unverified batch discount is applied.

DeepSeek:
- Uses official API pricing.
- Peak and off-peak rates differ.
- The third catalog entry is an off-peak pricing profile, not a separate model.
- No batch discount is assumed.

Together AI:
- Uses Together AI serverless inference rates.
- Model prices are specific to Together AI hosting.
- No batch discount is assumed.

## Calculator limitations

The calculator currently supports:
- Input token pricing
- Output token pricing
- Cached input pricing
- Batch input/output pricing
- Model-specific feature support

It does not currently calculate:
- Cache-write charges
- Cache storage fees
- Regional pricing premiums
- Long-context pricing tiers
- Tool and grounding fees
- Taxes
- Dynamic DeepSeek peak/off-peak selection

The committed-capacity optimization must not be treated as a universal provider discount.

## Maintenance

Review the official links regularly. Update model IDs, prices, feature flags, verification date and this document whenever provider pricing changes.
