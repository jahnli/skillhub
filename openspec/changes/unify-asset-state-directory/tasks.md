## 1. Implementation

- [x] 1.1 Change new user, workspace and installation state paths to `.asset`.
- [x] 1.2 Remove old-directory reads and migration; use only current state and ownership records.
- [x] 1.3 Update native consumers, reset snapshots, fingerprints and package protection.
- [x] 1.4 Update CLI/Agent guides and engineering conventions.

## 2. Verification

- [x] 2.1 Verify isolated command old-directory isolation and concurrent current-state writes.
- [x] 2.2 Run final CLI lint, typecheck, build and full tests after removing compatibility; report baseline lock-test timeout separately.
- [x] 2.3 Run affected guide, template and package checks; retain prior unchanged backend/web results with their limitations.
- [x] 2.4 Inspect final diff and document exclusive paths, local cleanup and release boundaries.

Final verification: CLI lint/typecheck/build and packaged Node install/upgrade/old-directory-isolation smoke passed. Full CLI run: 1092 passed, 9 skipped, 1 failed (1102 tests/95 files); the unchanged multi-process stale-lock test timed out. Its isolated rerun also failed, and an isolated copy of the test and source from HEAD reproduced the same failure, confirming a baseline issue. All changed behavior passed, including credential isolation, old inventory rejection, force adoption rejection, concurrent current writes, read-only health, current metadata and crash recovery. Web production build and 13 focused packaging/guide tests passed. Docs site build, deterministic 10-package builtin builds, guide/template identity, engineering-spec checks and diff checks passed. Prior backend/Web packaging source is unchanged in this follow-up; earlier targeted backend tests passed, while full Web tests exposed unchanged Windows glob/CRLF failures. DSH full check is blocked by unchanged staging build missing `../coordinate.js` and missing generated plugin/RPC types. OpenSpec CLI is unavailable; no CLI schema validation is claimed. Personal `.skillhub` cleanup is complete; no publication or deployment.
