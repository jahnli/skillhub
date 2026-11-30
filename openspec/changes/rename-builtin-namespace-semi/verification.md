# Complete semi cleanup verification — 2026-11-30

Scope: the existing development UI at http://localhost:3002, backend at http://localhost:8001, and their configured aihub/public database/S3 bucket. User explicitly authorized completing this connected environment cleanup. No commit, push, image release, production rollout or service restart was performed.

## Executed and verified

- Flyway V130 remains unchanged and successful. Standalone Flyway validated applied checksums and applied only V131, success=true; no repair or hand-written migration-history row.
- Namespace ID 1 is semi/semi, type GLOBAL, ACTIVE. No global namespace. All 26 skills and 7 memberships remain.
- V131 corrected 26 historical notification namespace fields. Compared every notification against its private pre-maintenance snapshot: ID, category, target, status, timestamps and every other JSON field preserved.
- Content maintenance corrected four files in skillhub-hello@1.0.0 and skillhub-cli@2.0.2 plus both download ZIPs. Preserved version IDs/statuses/timestamps/ownership and file IDs/keys; synchronized parsed body, manifest sizes, total sizes and SHA-256. Added two successful maintenance audit events with before/after fingerprints. Operation: semi-content-29f8c435-b3ee-4499-b109-95bedeb3432b.
- Re-read all 103 built-in files and all 26 stored ZIPs. Every file hash, size, manifest and bundled byte sequence matches; no retired namespace coordinates remain.
- Scanned 101 public tables/views and 552 text/JSON fields (excluding Flyway history). Lowercase standalone global appears in four metadata bodies only as ordinary English/global npm installation instructions; no old namespace coordinate or notification target remains. Internal GLOBAL policy/type and npm --global are preserved deliberately.
- Actual API resolve and downloads return 200 for both repaired versions with the new fingerprints. Both old detail and CLI resolve routes return 400. Downloaded ZIP contents match file metadata. Live /registry/skill.md uses @semi and has no @global.
- Actual browser acceptance (authorized terra-fast subagent): home/search cards use semi, search has 26 results; both expanded instruction bodies and reference files use semi; actual copied install commands use @semi/skillhub-hello and @semi/skillhub-cli. Old detail route displays namespace-not-found. Notification UI remains unverified without an authenticated session; stored targets and link-construction code were checked without marking notices read.
- Repeat maintenance dry-run returns an empty versions list, demonstrating no remaining content correction work.

## Current checks

- Backend reactor, 63 affected test classes: 580 passed, 0 failures/errors/skips. Includes existing source/fixture changes and 3 new hash-pinned correction tests.
- V131 SQL: 9 isolated PostgreSQL notification fixtures plus repeat execution passed; rolled back test schema. Covers malformed JSON, scalar/array/null, other namespace, nested evidence and read-state preservation.
- Maintenance transaction check: two isolated PostgreSQL schemas with in-memory object storage. Injected second-object PUT failure restores all originals and rolls back relational updates/audit; successful commit produces consistent files/ZIP/metadata/audits and repeat preflight has no changes. Both test schemas removed; application rows/S3 untouched by fixtures.
- Built-in package build/check passed: 24 deterministic packages, pinned archive reversal verifies corrected reviewed bytes, 9 Zero Slop tests and symlink refusal. Windows checkout text was normalized to canonical LF; Git Bash used a task-local python3 executable link and stdout CRLF adapter. No test assertions were weakened.
- Web typecheck and ESLint for all six changed E2E fixture/helper files passed; actual browser checks passed. Current changes add no new frontend API shape.
- Design core check, engineering specs (39 documents/299 links), modified shell syntax checks and git diff --check passed.

## Boundaries

No authenticated notification-page interaction, full fresh-application initialization or production environment acceptance was performed. Earlier V130 populated Suite/Bundle Testcontainers tests still require Docker; those tables are empty in the connected environment, so live zero counts do not certify populated historical migration. Full Web/CLI suites were not rerun for this content/fixture follow-up; earlier Windows/full-suite issues remain recorded in the implementation-phase evidence.

## Evidence and recovery

Local task directory: .trellis/tasks/11-30-rename-builtin-namespace-semi/. Machine results: cleanup-final-verification.json, backend-cleanup-summary.json. Logs: backend-cleanup-all.log, builtin-cleanup.log, maintenance-transaction-check.log, flyway-cleanup.log, content-cleanup-repeat-preflight.log, web-cleanup-typecheck.log and web-cleanup-eslint.log. Screenshots: ui-cleanup-*.png.

Private recovery directory live-cleanup-backup/ contains snapshot.json, original six objects and COMMITTED journal.json; no configuration credentials. Restore must coordinate database fields and all objects; retain maintenance audit evidence. Future installs verify the original pinned CDN archive, then apply the same four hash-pinned file corrections before normal publication. Historical migrations, negative compatibility tests and private recovery evidence intentionally still refer to the retired name.

---

# Earlier implementation-phase verification

# Verification

Current requirement: built-in namespace `semi` only. The user explicitly removed old `global` compatibility. Earlier alias-version checks are superseded by this revision. Work is local on branch `v1`; no commit, push, publish, production migration or deployment was performed.

## Passed

- Backend reactor (`skillhub-app -am`): 267 focused tests, zero failures/errors. Covers namespace reservation/membership, resolution/access checks, startup initialization, compatibility mapping, Bundle parsing/planning/execution and Suite installation. Regressions reject old Bundle namespaces and unmigrated old Suite snapshots, verify semi coordinates and retain member content fingerprints. Suite fingerprints no longer use old-name hashing.
- Web: 121 tests across 8 files, including exact old-route requests with missing-resource responses, install coordinates, sharing, Suite detail/import/operation display and publisher display. Typecheck, lint and production build passed.
- CLI: 137 tests across parser, sync unit/integration, publish/dry-run and upgrade integration files. Bare names/default publishing use semi; explicit old input is not aliased; sync rejects the built-in namespace and retired name. Remote identity checks remain strict. Typecheck, lint and Node-target build passed.
- Analytics source manifest regenerated and checked; engineering specs passed (39 documents, 299 local links); `git diff --check` passed.

Backend command (from server):

```powershell
.\mvnw.cmd -pl skillhub-app -am test '-Dtest=GlobalNamespaceMembershipServiceTest,NamespaceServiceTest,SkillQueryServiceTest,CanonicalSlugMapperTest,ClawHubCompatAppServiceTest,BuiltinSkillInitializerTest,BootstrapAdminInitializerTest,LocalDevDataInitializerTest,SkillSuiteBundle*Test,SkillSuiteAppServiceTest,FlywayMigrationGuardrailTest,!SkillSuiteBundlePersistenceTest,!SkillSuiteBundleOperationQueryRepositoryTest' '-Dsurefire.failIfNoSpecifiedTests=false'
```

## Environment-blocked and not run

- PostgreSQL tests compile, but Testcontainers fails before execution because no valid Docker environment is available. `BuiltinNamespaceRenameMigrationTest` covers identity/membership/resource/content/audit preservation, Suite snapshots including deleted-member tombstones, coordinated Bundle manifest/plan/member changes, preview expiry, conflict rollback and fresh install. `BuiltinNamespaceLookupPostgresTest` requires old single/batch/ID lookups to return empty. Runtime assertions remain unverified; no shared database was used.
- Browser/E2E and deployed API acceptance were not run. The landing E2E expectation was updated to semi but not executed. API field shapes are unchanged; generated schema files were not edited and live schema generation was not run.
- Full Web and CLI suites were not rerun after removing aliases. The earlier Web run had 2065 passed and three Windows failures (ESLint temporary-path handling and two CRLF/LF comparisons). The earlier full CLI run had 1016 passed, 9 skipped and an unresolved stale-lock contention timeout; an isolated HEAD copy passed, so that concern is not proven pre-existing. Scoped passing results above do not certify a clean full suite.
- OpenSpec CLI is unavailable on PATH; artifacts were maintained directly. Toolchain differs from declarations: Bun 1.4.0 versus 1.3.13, Node 26.13.1 versus supported 22/24. Existing Web chunk-size/runtime-config/dashboard-import warnings remain.

## Rollout boundary

Before deployment, run the PostgreSQL tests and verify semi read/download/publish/permissions and old-name rejection with matching backend, Web and CLI. Back up the database/object storage and stop old writers before V130. The migration retains namespace ID/GLOBAL policy and rewrites application-owned Suite/Bundle coordinates, including confirmed operations; affected unconfirmed previews expire for fresh review. Package bytes, storage keys, member content fingerprints, audit evidence and local CLI files remain intact. Old installations need deliberate reinstallation under semi; old coordinates have no alias or redirect. Suite fingerprints change with their coordinates. Rollback requires the pre-upgrade database and corresponding application.

Execution logs are local in `.trellis/tasks/11-30-rename-builtin-namespace-semi/` (`backend-no-alias.log`, `backend-no-alias-db.log`, `web-no-alias*.log`, `cli-no-alias*.log`).
