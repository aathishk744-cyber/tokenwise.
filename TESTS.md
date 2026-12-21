# Testing

## Test commands
```bash
npm test
npm run build
npm run lint
```

## Automated tests
- Test runner: Vitest (`vitest run`).
- Test location: `tests/`.
- Current visible test file: `tests/cost.test.js`.
- The development session previously reported 16/16 tests passing. Rerun `npm test` before submission and update this document if the result differs.

## Manual checks reported
- Dashboard loads.
- Workloads can be created and saved to Supabase.
- Saved workloads remain after browser refresh.
- Workloads can be deleted and remain deleted after refresh.
- Dashboard navigation sections open.
- Workload details open.
- Optimization recommendations display.
- Analytics charts display.

## Known testing gaps
- No end-to-end browser test suite is currently documented.
- No production deployment smoke test is documented.
- No live provider price validation test is implemented.
- AI extraction quality should be evaluated with a labeled set of representative prompts.
- Rate-limit behavior should be tested across multiple server instances before production use.

## Submission checklist
- [ ] Run `npm test` and record the current count.
- [ ] Run `npm run build`.
- [ ] Run `npm run lint` and address or document any failures.
- [ ] Test create, refresh, open, and delete flows in the browser.
