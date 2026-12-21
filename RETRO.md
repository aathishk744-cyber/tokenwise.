# Project Retrospective

## What went well
- The application was built with a modular cost-engine structure, separating catalogue data, calculations, and recommendations.
- AI extraction is separated from deterministic cost calculations.
- Zod validation provides a boundary between untrusted model output and application data.
- Supabase persistence was integrated with anonymous authentication and row-level security.
- The dashboard provides multiple views and visual analytics.
- The project has an automated Vitest test command and a successful production build was reported during development.

## Challenges
- Supabase authentication and table permissions required debugging.
- API model availability changed during development, requiring a model update.
- Dashboard navigation and some interactions needed iterative correction.
- The first GitHub push was rejected because the commit used a private email; the author identity was corrected and the push succeeded.

## What I would improve
1. Verify every provider price against official pricing pages and record effective dates, currencies, tiers, and cache/batch conditions.
2. Expand tests to cover every optimization lever, edge case, and combined scenario.
3. Replace in-memory rate limiting with a persistent distributed limiter.
4. Add proper user account management and production-grade authorization.
5. Add transactional email, private lead storage, public report links with explicit data minimization, and dynamic social preview images if these remain product requirements.
6. Add end-to-end tests for the full browser workflow.
7. Add CI checks and deployment monitoring.

## Lessons
- Keep AI responsible for extraction, not arithmetic.
- Make assumptions visible in the interface.
- Test persistence and deletion after refresh.
- Never represent illustrative pricing or uncompleted product requirements as production-ready.
