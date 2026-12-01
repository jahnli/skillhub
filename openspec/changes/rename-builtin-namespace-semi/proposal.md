# Rename the built-in namespace to semi

## Why

This company deployment requires the existing built-in shared namespace and its skill coordinates to use `semi`, including `@semi/git-commit-push`, instead of `global`. Creating a TEAM namespace would change the requested system semantics.

## What Changes

- Rename the existing GLOBAL namespace in place to slug/display name `semi`, retaining its primary key, members, resources, versions, permissions and audit history.
- Use semi in current UI, copied coordinates, generated installation instructions and default CLI publishing/resolution.
- Remove the old global namespace completely from public lookup: no aliases, route redirects or fingerprint compatibility. Migrate application-owned Suite/Bundle coordinates and notification targets to semi; preserve audit evidence. The full-cleanup follow-up permits backed-up, audited corrections to four hash-pinned files in two built-in packages, updating their metadata, ZIPs and content fingerprints together; ordinary publishing remains immutable.
- Keep GLOBAL as the internal namespace type and its current management/authorization rules.
- Fail migration on a conflicting semi namespace rather than merge or overwrite it.

## Impact

Flyway, namespace persistence and reserved slugs, startup initializers, compatibility coordinate mapping, web presentation and links, CLI defaults and explicit upgrade break, documentation and focused regressions. Deployment is separate from implementing and testing this change.
