# TokenWise Architecture

## Overview
TokenWise is a Next.js application for entering LLM workloads, estimating monthly model costs, and exploring optimization scenarios. The current implementation is a prototype/demo; its model price catalogue is illustrative and must not be treated as verified live pricing.

## Technology
- Next.js App Router and React (JavaScript/JSX)
- Google Gemini through `@google/genai` for natural-language workload extraction
- Zod for validating structured extraction output
- Supabase Auth and Postgres for per-user workload persistence
- Recharts for dashboard visualizations
- Vitest for cost-engine tests

## Main code areas
- `src/app/page.jsx`: dashboard, navigation, workload list/detail, analytics and settings UI.
- `src/components/WorkloadForm.jsx`: manual workload entry and AI-assisted extraction/review.
- `src/app/api/analyze-workload/route.js`: server-side Gemini extraction endpoint and request validation/rate limiting.
- `src/lib/cost/catalog.js`: model catalogue and illustrative rates.
- `src/lib/cost/calculate.js`: deterministic token-cost and optimization calculations.
- `src/lib/cost/recommend.js`: compares candidate optimization scenarios and produces recommendations.
- `src/lib/cost/index.js`: cost-engine exports.
- `src/lib/supabase/client.js`: Supabase browser client and anonymous sign-in helper.
- `tests/cost.test.js`: automated cost-engine tests.

## Data flow
1. A user enters workload values manually or describes a workload in plain English.
2. For AI intake, the browser sends the description to `/api/analyze-workload`.
3. The server asks Gemini to extract structured fields and validates the result with Zod.
4. The user reviews/edits the extracted values before using them.
5. The cost engine calculates baseline and scenario estimates deterministically in application code.
6. The dashboard displays estimates and recommendations.
7. Workloads are stored in the Supabase `workloads` table under the authenticated anonymous user ID, protected by row-level security.

## Security and privacy
- Gemini API credentials are server-side (`GEMINI_API_KEY`); do not expose them in client code.
- Supabase URL and publishable/anon key are public client configuration, not service-role credentials.
- The `workloads` table uses row-level security policies scoped to `auth.uid() = user_id`.
- `.env*`, `.next`, and `node_modules` are excluded by `.gitignore`. Never commit `.env.local`.
- Do not store private API keys in reports, screenshots, public URLs, or source control.

## Current limitations / not verified
- Catalogue rates are illustrative, not verified live provider prices.
- The current prototype does not establish that transactional email, lead capture, public shareable reports, dynamic OG images, or a production-grade daily LLM spend cap are implemented.
- In-memory API rate limiting is not a distributed production rate limiter and can reset when the server process restarts.
- Anonymous authentication is suitable for a demo flow but is not a substitute for a complete account lifecycle.
