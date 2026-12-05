## ADDED Requirements

### Requirement: Group-qualified asset coordinates
The system SHALL format public namespace assets as `@semi/slug` and department assets as `@semi/namespace/slug`, resolving each to the existing namespace and slug.

#### Scenario: Department installation
- **WHEN** a user installs `@semi/eed/git-commit-push`
- **THEN** the CLI requests namespace `eed`, slug `git-commit-push`, and records the same internal identity

#### Scenario: Public installation
- **WHEN** a user installs `@semi/git-commit-push`
- **THEN** namespace `semi` is selected

#### Scenario: Rejection of legacy and malformed coordinates
- **WHEN** native CLI input is `@eed/git-commit-push`, `eed/git-commit-push`, `@semi/semi/git-commit-push`, or contains empty or excess segments
- **THEN** parsing fails with usage exit code 5 before a registry mutation

#### Scenario: Consistent presentation
- **WHEN** a department asset is copied, shared, listed, upgraded, removed, or used in a suite
- **THEN** its public coordinate includes both `@semi` and its actual department namespace

#### Scenario: Suite manifest coordinates
- **WHEN** a suite manifest references `@semi/hr/skill`
- **THEN** it resolves to namespace `hr` and slug `skill`, and old department coordinates are rejected

#### Scenario: Existing identities
- **WHEN** an already installed department asset is addressed with its new coordinate
- **THEN** existing inventory namespace/slug and suite ownership keys still identify the asset without moving its directory
