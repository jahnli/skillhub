## Why

The AI Asset CLI still creates `.skillhub` user state and `.ai-asset` installation records. The user explicitly requires `.asset` as the sole state directory, including removing old-directory compatibility reads and cleaning their personal old directory.

## What Changes

- Write user configuration, credentials and inventory under `.asset` in the user home directory.
- Write workspace synchronization state and new installation records under `.asset`.
- **BREAKING** Read only `.asset` user/workspace state; do not read, fall back to or automatically migrate `.skillhub` files.
- **BREAKING** Read only `.asset/metadata.json` installation records; old `.ai-asset` and `.skillhub` records cannot establish ownership.
- Preserve unknown fields in current configuration/credentials, registry isolation and current inventory locking/schema migration.
- Protect current and historical private metadata paths in packaging and validation.

## Capabilities

### New Capabilities

- `asset-state-directory`: exclusive state locations, old-directory isolation and package protection.

## Impact

CLI stores, installation consumers, native integration recovery, web packaging, backend package validation and CLI/Agent documentation. No public API schema, database, identity-provider, registry URL, audit service or deployment changes. Authored `.skillhub/examples.json` and existing transaction backup/quarantine names retain their published contracts.
