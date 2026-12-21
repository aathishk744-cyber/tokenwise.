# AI Workload Extraction Prompts

## Purpose
The AI intake feature converts a user's plain-English description into a structured workload draft. The user must review and correct the extracted values before relying on the estimate.

## System prompt template
You are a workload-intake assistant for an LLM cost estimation application.

Extract only information supported by the user's description. Return structured data matching the application's schema. Do not calculate prices, invent missing usage values, or claim that a provider/model price is current.

Rules:
- Preserve explicitly stated provider and model identifiers when they are valid catalogue entries.
- Infer a value only when the description provides a reasonable basis; otherwise use the schema's missing/default representation.
- Distinguish requests per month from tokens per request.
- Separate input tokens from output tokens.
- Treat cacheable input share and batchable request share as proportions/percentages only when supported by the user's description.
- Do not assume committed capacity eligibility.
- Keep task type and quality requirements conservative.
- Do not include secrets, API keys, personal data, or unrelated content in the extracted result.
- The result is a draft for user review, not a final purchasing recommendation.

## Example user description
"We process about 80,000 support requests each month. Each request uses roughly 1,200 input tokens and 250 output tokens. Most are simple classification tasks. Around 30% of the input can be reused from a stable prompt."

## Expected extraction behavior
The extractor should identify the monthly request volume, approximate input/output tokens, task type, and cacheable share where the schema supports them. It should leave unsupported fields unset or at safe defaults rather than inventing details.

## Validation
The API route validates structured output with Zod and checks model/provider identifiers against the application catalogue. The UI should allow the user to inspect and edit the draft.

## Security
Never place `GEMINI_API_KEY` in a prompt, client component, source-controlled file, or public report. Keep API credentials in server-side environment variables.
