# Catalog lab — Phase 02

## Document contract

- Purpose: Local simulation and verification for the [catalog review](../../docs/catalog-phase-01/REVIEW_DECISIONS.md).
- Read this when: testing owner reconciliation, conflicts and backup handling.
- Update this when: fixtures, controls, model or integration gates change.
- Primary sources: [model](model.mjs), [UI](lab.mjs), [tests](../catalog-lab.test.js), [SQL](uniqueness.sql).

From the repository root run `node scripts/dev-server.js 4176` and open [the lab](http://127.0.0.1:4176/tests/catalog-lab/index.html). Use a local HTTP server for ES modules. The files are excluded from Vercel under tests/. No login, external feed, network writes, production integration, persistent accounts or real admin rights. Use the included demo only. Never load a real student export here.

1. In My catalog compare the two AHON entries. Hover, tap or focus the status icon. Follow Review changes; try Keep mine, Review later or Use Central. Use Central archives the personal record for future choices. Inspect Archived and semester history. Used records cannot be removed. Linked departments require reassignment first.
2. Inspect the sample CSE220 conflict. Compare credit and grade before and after choosing Central. The sample is fictional; no university policy is inferred.
3. Admin review simulates a local feed. Fill the missing initial with SAM and approve locally. Check Sync history, return to My catalog and check for updates. The student view also polls on a 30-second interval and on return if due. A modal defers refresh. Search for SAM. Reload resets the simulation.
4. Export a demo JSON file, make a change and restore the file. Only format 2 demo backups are accepted by the UI. The separate migrate function handles synthetic legacy tracker objects in tests. Uncertain rows remain personal, ambiguous course codes stop migration, and missing values stay unresolved. The compact backup assumes a separate shared directory and is not interchangeable with production backups.
5. Run `node --test tests/catalog-lab.test.js`. For the optional in-memory PostgreSQL rehearsal use Node with @electric-sql/pglite 0.6.4 available: `node tests/catalog-lab/postgres-check.mjs` or pass the absolute path of its dist/index.js as the first argument. No connection strings. The partial email index is a rehearsal, not a production migration.

## Limits

For the separate Phase 2.5 design preview using this same model, see [preview and browser checks](../../docs/TESTING.md#optional-browser-check). The original lab remains available for comparison.

In-memory identities, simulated revisions and a demo owner check are not access controls. A versioned snapshot source, verified crosswalk for legacy IDs, authenticated tenant isolation, full prerequisite/retake and cross-device tests, direct edit/reassignment UI, server-side validation, a reviewed schema rollout and explicit consent for individual migrations remain required. No API request, automated scrape, scheduler or live email constraint is enabled. Git rollback does not reverse database writes.
