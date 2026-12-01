## ADDED Requirements

### Requirement: Sole semi namespace
The existing built-in GLOBAL namespace SHALL use slug and display name semi without changing identity, members, ownership or policy.

#### Scenario: Existing deployment upgrade
- WHEN the migration runs on a database containing the built-in global namespace
- THEN the same namespace ID SHALL be available as semi and resource foreign keys SHALL remain unchanged
- AND another namespace occupying semi SHALL cause migration failure
- AND application-owned Suite/Bundle namespace coordinates SHALL change to semi, preserving content fingerprints and audit records
- AND unconfirmed previews SHALL expire for fresh review

### Requirement: No old namespace compatibility
The system SHALL NOT resolve global as semi, redirect old namespace routes or retain legacy coordinate hashing.

#### Scenario: Old coordinate request
- WHEN a client requests a resource using global after upgrade
- THEN the old namespace SHALL be unavailable
- AND it SHALL NOT resolve to a semi resource
- AND user installation files SHALL NOT be silently renamed

### Requirement: Presentation and defaults
Names, generated coordinates, copied commands and bare CLI defaults SHALL use semi, retaining GLOBAL lifecycle restrictions.

#### Scenario: Copying a skill coordinate
- WHEN a user visits a semi skill
- THEN its copied coordinate SHALL be @semi/<slug>

### Requirement: Complete stored navigation and built-in instructions
Historical notification targets SHALL use semi without changing their identity, read status,
timestamps or unrelated payload fields. Malformed or unrelated notification bodies SHALL remain unchanged.

#### Scenario: Old published-skill notification
- WHEN V131 upgrades a notification whose JSON body has top-level namespace global
- THEN only that namespace SHALL become semi and its existing skill target SHALL open the new coordinate

### Requirement: Bounded built-in content maintenance
The full-cleanup follow-up SHALL correct only four hash-pinned files in builtin-publisher-owned
skillhub-hello@1.0.0 and skillhub-cli@2.0.2. Ordinary published versions SHALL remain immutable.

#### Scenario: Existing built-in package cleanup
- WHEN the original file hashes, owner and unbound content fingerprints match the approved policy
- THEN maintenance SHALL back up original rows and objects, update files, body metadata, manifest,
  sizes, hashes and download ZIPs consistently, and append old/new fingerprint audit evidence
- AND unknown content, ownership conflicts, Suite/Bundle fingerprint bindings and concurrent changes SHALL abort maintenance
- AND an object-write failure before commit SHALL roll back relational updates and restore original objects

#### Scenario: Fresh initialization
- WHEN a pinned original CDN archive passes checksum validation
- THEN the initializer SHALL apply the same exact file-hash corrections before standard publication
- AND other archives, versions and ordinary global-install command flags SHALL remain unchanged
