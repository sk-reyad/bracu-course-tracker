# Phase 03-A — catalog foundation

## Document contract

- Purpose: explain the isolated engine, migration rehearsal and handoff.
- Read before connecting the dashboard or applying 028; update when the contract or checks change.
- Sources: [engine](../js/catalog-sync.js), [catalog](../js/catalog.js), [migration](../supabase/migrations/202612260028_catalog_foundation.sql), [deployment](DEPLOYMENT.md).

## Activation boundary

This branch stages code, not a hosted rollout. The existing boot path still reads its original columns and uses mergeGlobalCatalog. The new reader opts into record_id only after 028. Do not feed a mixed legacy tracker into the personal input. Reconcile provenance with the owner's consent first; untagged copies, invalid IDs, duplicate keys and broken links must be reviewed, not dropped.

Load catalog.js before catalog-sync.js. Use BracuCatalogSync.createRefresh with the signed-in client, context, publish and onError. Each dashboard owns one instance:

- context() returns owner, revision (advance on every relevant local edit or decision too), pending, personal and decisions. Stop on logout, clear the previous view and create a new instance on sign-in. Never run against preview or an unresolved tracker conflict.
- start() checks on visible boot, visibility return and every five minutes while visible. refresh() also works manually. stop() detaches listeners and invalidates late results. Unchanged versions reuse the central cache. A changed version requires consistent ordered pages between two matching stamps. Retry torn reads up to three attempts; keep the prior view on failure. Before first success use a separately identified read-only bundled fallback, never upload it.
- publish(view, version) must synchronously swap the complete in-memory projection. It is not a tracker save. Use onError for a retry notice; do not log personal rows or review tokens.
- projectCatalog(central, personal, decisions) expects normalized departments, courses and faculties with stable recordId per kind. Use a separate personal UUID at creation, never derive one from a name. Only an explicitly linked central record in personal.linkedCourseIds enables noncurriculum semester selection. Continue to validate credits at enrollment.
- list includes both owners. Filter with the existing catalog helpers. choices excludes archived and unresolved conflicts. exact uses the normalized key, never partial text. checkAdd detects active key/email collisions; names only suggest. Recheck at save. No browser result grants database permission.
- reviews distinguishes matches from conflicts. A Map from the current review token to central or personal chooses future selections only. Changed compared fields invalidate old choices. A split identity needs manual repair. Keep decision state owner-private. historyFor takes verified **previous** assignments, preserving known credits (including zero) before a change. Missing references or unknown credits require review. Never reconstruct a missing old credit from an updated row.

## Isolated verification

Run node --test tests/catalog-foundation.test.js and the [full suite](TESTING.md). Optional test-only dependencies may be installed outside the deployment tree. Example Windows PowerShell from repository root:

```powershell
node tests/catalog-foundation-postgres.mjs .tmp/catalog-verification/node_modules/@electric-sql/pglite/dist/index.js
$env:NODE_PATH=(Resolve-Path '.tmp/foundation-pg/node_modules').Path
node tests/catalog-foundation-load.cjs .tmp/foundation-pg/node_modules/@embedded-postgres/windows-x64/native/bin --extended
```

The first command uses PGlite 0.6.4 in memory with catalog DDL, the existing RPC, stub auth and audit dependencies. Optional second argument: a trusted private snapshot directory containing public-schema.json and departments/courses/faculties JSON exports with rows, n and ordered digest. It checks saved columns, round-trips every field and compares the original server digest. No production connection. Never commit exports or diagnostic dumps. Keep private files outside any web root.

The load command uses pg 8.16.3 and PostgreSQL 17.12 Windows binaries. It creates a fresh loopback-only synthetic cluster on port 56438, stops it after testing and leaves the printed test directory for inspection. Extended mode exercises 64 clients, concurrent uniqueness, version/log consistency and 500-row pages; omit --extended for a short 32-client run. Neither test measures hosted API, network, Auth or browser capacity.

## Recovery and release gates

Git tag pre-phase-03a restores a code baseline only. The separate pre-028 catalog exports and public schema inventory are not a transactional database dump. Per-table counts and checksums are not a substitute for a consistent provider backup. No student rows were exported. Rehearsal covers the catalog subset, not restoration of managed Auth, Storage, unrelated schemas or all migration history.

Before any hosted change: verify an independent restorable backup, rehearse on a staging clone, confirm role grants and live policies including inactive users, concurrent legacy admin writes, normalized email uniqueness and lock duration. The migration is one-shot and takes exclusive locks for UUID backfill. Schedule a quiet window. Follow [rollback guidance](DEPLOYMENT.md); never drop assigned UUIDs or log tables as a routine rollback. Keep publication, UI, reconciliation and scheduled imports disabled until separately reviewed.
