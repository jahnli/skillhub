## Context

User state previously used `.skillhub`; installation records used `.ai-asset`. Shared stores are consumed by CLI commands and native integrations. The user explicitly rejected legacy directory compatibility: code and their personal state must use `.asset` only.

## Decisions

1. User configuration, credentials and inventory only read/write the home `.asset` directory. Workspace sync only reads/writes `.asset/namespace-sync.json`. Remove the legacy resolver and copy-on-write migration; absent current files have normal empty/default behavior regardless of old files.
2. Configuration/credential updates preserve unknown fields in current files and isolate registry tokens. No old fields, tokens or installation claims are imported. Current invalid/unreadable files still fail. Credential files retain restrictive permissions.
3. Inventory keeps current-file schema migration, durable writes and locking. Concurrent writes use only current records; a corrupt old inventory is irrelevant. Update scans bind only current inventory.
4. Health and ordinary reads create no state. Health inspects only current paths, without old-file probes or migration.
5. Installation consumers only recognize `.asset/metadata.json`; neither `.ai-asset/metadata.json` nor `.skillhub/metadata.json` establishes ownership. Inventory alone does not authorize old installations and force cannot adopt them. Only current installer metadata is excluded from fingerprints. Source stays `ai-asset`, with original registry coordinates and local-import rules.
6. Native projection, doctor, sync, reset snapshots and backup cleanup use the current metadata path. Remove legacy metadata-path alternatives from raw snapshots. Existing transaction backup/staging/quarantine suffixes remain unchanged because they identify journal-bound operations, not the state directory.
7. Publication excludes all three root private record paths and ingestion rejects their portable aliases. This prevents publishing private state and does not provide legacy reading. Authored `.skillhub/examples.json` remains a published package protocol, with paths and bytes unchanged.

## Transition

Clients do not migrate or delete arbitrary old user files automatically. Users who need old state must explicitly back it up and reconcile it into `.asset` before use. Old installations require explicit reinstallation after backing up local changes. Complete pending operations with the original client before switching. Old and new clients do not share state directories.

For the explicitly authorized local cleanup, both personal directories were inspected: each held only an empty `inventory.json.lock.acquire` directory, with no configuration, credentials or inventory. Removed the old empty gate and `.skillhub` using nonrecursive deletion; `.asset` remains. No user data needed copying.

## Verification

Use isolated homes and fake registries to prove old credentials are ignored, current login/logout use only `.asset`, old inventory cannot establish installs and force cannot adopt `.ai-asset` records. Test current unknown fields, corruption, concurrent writes, read-only health, workspace state, native reset/recovery and snapshot I/O counts. Check package protection and guide consistency. Run CLI lint/typecheck/build/full tests and affected documentation/template checks. Prior backend/Web packaging results remain applicable because that source is unchanged in this follow-up.
