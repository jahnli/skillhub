## ADDED Requirements

### Requirement: Managed state exclusively uses the asset directory

The CLI SHALL read and write user configuration, credentials and inventory only in `.asset` in the user home directory, workspace sync state only at `.asset/namespace-sync.json`, and installation records only at `.asset/metadata.json`. It SHALL NOT read, fall back to or automatically migrate old `.skillhub` state or `.ai-asset` installation records.

#### Scenario: Only old state exists

- **WHEN** old configuration, credentials and inventory exist but current files are absent
- **THEN** reads return current defaults/empty state, no old token or installation is imported, and no state file is created

#### Scenario: Login and logout with old credentials present

- **WHEN** a user explicitly logs in and logs out while old credentials also exist
- **THEN** only `.asset` credentials are updated and subsequent commands do not use the old token

### Requirement: Current state retains its integrity guarantees

Updates SHALL preserve unknown fields in current configuration/credentials and unrelated registry tokens. Inventory mutations SHALL retain current locking and schema migration. Invalid or unreadable current files SHALL fail without using old data.

#### Scenario: Concurrent inventory writes

- **WHEN** concurrent new clients mutate current inventory while old inventory is corrupt
- **THEN** successful current updates are preserved and old corruption does not block or populate them

### Requirement: Read-only inspection does not migrate state

Ordinary reads and health diagnosis SHALL NOT create or migrate state, and SHALL inspect only current paths.

#### Scenario: Diagnose with only old state

- **WHEN** offline health runs while only old user state exists
- **THEN** it reports current paths as missing without importing old credentials, creating files or contacting a registry

### Requirement: Only current installation records establish ownership

Consumers SHALL recognize only `.asset/metadata.json` and exclude only that installer record from fingerprints. Old records or inventory alone SHALL NOT authorize installation ownership, including with force.

#### Scenario: Force upgrade with only an old installation record

- **WHEN** current inventory points at an installation containing only `.ai-asset/metadata.json` or `.skillhub/metadata.json`
- **THEN** upgrade is rejected and existing files/records remain unchanged even with force

#### Scenario: Reset current installation files

- **WHEN** native reset operates on an enabled or disabled `.asset` installation
- **THEN** metadata bytes, version and activation state are preserved, including crash recovery

### Requirement: Private installation records cannot be published

Publishing SHALL exclude root installer records under `.asset`, `.ai-asset` and `.skillhub`; ingestion SHALL reject these records and portable aliases. Authored `.skillhub/examples.json` SHALL retain its package protocol.

#### Scenario: Package contains private and author files

- **WHEN** a local directory is packaged
- **THEN** root private records are omitted while author examples and nested resources retain their bytes
