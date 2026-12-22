# Architecture verification and Phase 02 gates

**Phase 01 · 22 December 2026 (Dhaka) · bracu-course-tracker · local commit 9d86db4 · read-only study**

> Historical baseline. See [review decisions](REVIEW_DECISIONS.md) for the Pharmacy exclusion and ten accepted CSE corrections.

[Source audit](CATALOG_SOURCE_AUDIT.md) · [Field mapping](CATALOG_SOURCE_MAPPING.md) · [Feasibility](CATALOG_SYNC_FEASIBILITY.md) · [Faculty gaps](MISSING_FACULTY_REPORT.md) · [Course gaps](MISSING_COURSE_REPORT.md) · [Conflicts](CONFLICTING_RECORDS_REPORT.md) · [Coverage](VERIFIED_DATA_COVERAGE_REPORT.md)

**Conditional go for a local simulation. No production integration yet.** BRACU data can suggest edits; an authorized reviewer, not the scraper, decides what becomes Central. No schedule or live publishing is enabled.

## Verified implementation

- Repo: vanilla JS; definitions in js/data.js and js/degree-plan-data.js; scripts/catalog-source-config.mjs and catalog-import.mjs deduplicate workbook/supplement rows and set visibility. catalog-workbook-reader.mjs uses an external workbook, fixed All Courses A1:G993 and @oai/artifact-tool. Not an API. The importer was not run.
- Reviewed migration order 001–027: 018 introduces the catalog, 019 and 021 seed, 020 revises course visibility/credits and mutation, 022 versions tracker saves, 023/024 address visibility, 025 consolidates aliases and alternatives, 026/027 tighten truncate grants. Later aliases supersede older seed assumptions. Catalog-only seeds and UI deployment differ. No schema or permission changes proposed for immediate execution.
- js/app-boot.js:185 merges at startup. js/catalog.js:422 partitions curriculum, search-only and alternatives; it does not put every shared course into every course list. Untouched global records can refresh. Local rows may take precedence. js/admin-catalog.js uses admin-access; catalog-actions.mjs validates and lists, mutate_global_catalog performs privileged mutation/audit. Existing successful mutation audits are not a run history or a candidate inbox.
- js/catalog.js:565 and supabase/functions/admin-access/catalog-actions.mjs:181 do not page results. [Supabase default cap](https://supabase.com/docs/reference/javascript/v1/select) is configurable, not a measured live setting. Adding all 55 candidates to 965 would give 1,020; adding only 9 gives 974. Use [ordered ranges](https://supabase.com/docs/reference/javascript/range) or keysets for both paths; verify page totals and catalog version before swapping caches. Never interpret an incomplete page as a deletion.
- js/storage.js:236 backup caps include 1,000 courses, 2,000 faculty, 100 departments, 100 semesters and 500 attempts/semester. Backup file and server serialized tracker have separate 2 MiB checks. A 1,020-row Central catalog is not automatically a 1,020-course private backup. Export uses pretty JSON; check actual byte sizes independently.

## Local evidence, not student observations

| Probe | Observed on the unchanged checkout |
|---|---|
| Initial bundled data | 79 courses, 193 faculty and 6 departments with no catalogOrigin. First-row synthetic Central renames for all three did not replace defaults. |
| Quick Add | js/app.js:266 finds the first substring or exact match. Direct initial-only input selected a wrong ID for 9/193 in default order and 14/193 reversed. Semester select already carries IDs. |
| Conflict | Same-initial Personal + Central: merge kept personal, migration of a forced pair kept only the last row (js/storage.js:443). Different initial with same email survived merge. Current initial key alone is insufficient. |
| Credits | js/gpa.js:77 synthetic 4- and 2-point attempts at 3 credits each: GPA 3.00. First catalog credit changed to 4: 3.142857. Explicit 3 override restored 3.00. Override 0 fell through to 4; avoid truthiness-based historical fallback. |
| Deletion | js/app.js:2143 clears matching faculty assignments. It must not be the archive path. |
| Tests | node --test tests/catalog.test.js tests/catalog-import.test.js tests/faculty-data.test.js tests/prerequisites.test.js: 44 passed. Full node --test tests/*.test.js: 365 passed. Additional in-memory probes above are not existing assertions. No hosted policy, browser or concurrent migration test. |

## Storage experiment

Fresh authenticated state with empty synthetic profile: 46,163 UTF-8 bytes compact, 64,961 pretty. Catalog arrays wrapped as an object: 44,989 compact bytes. Initial demo state with sample semesters is a different 52,226 bytes. First 50 default courses paired by index with 50 faculty: adding title, department, facultyInitial and facultyName inside an attempt snapshot adds 6,083 compact bytes, excluding any new ID or credit fields. 1,000 such users ≈5.80 MiB extra raw JSON; current + 20 full historical revisions ≈121.8 MiB if every copy has 50 snapshots. Not a billed PostgreSQL size; JSONB, compression, row overhead and export formatting differ. Keep retention. Measure complete new payloads before migration.

## Approved design to simulate, not current behavior

1. Central is shared and read-only to students. Use last complete authorized catalog; bundled data only for fallback. Separate versioned personal collections/preferences within owner state from runtime projections. Preserve old customizations as review candidates. No new Customized workflow. Never authorize mutations by a client-supplied origin. Use immutable internal record IDs with crosswalk for old initial/code references, not display text; course code stays academic grouping for retakes unless verified equivalent mapping. Preserve attempt IDs. Do not merge by name.
2. Block new duplicate normalized initials or nonempty emails within Central and within each user's active Central + own selection scope. Exclude self on edits. Recheck server-side and on import, restore, offline reconnect and concurrent saves. No checking another student's private list. Prior personal rows never block a legitimate Central publish. Show matching details and Use This Faculty or Different Person (keep draft, correct key/report). Name alone suggests only. If initial and email point to different rows, require review.
3. For later collisions show both records in management/search. In Quick Add and semester dropdowns expose one preferred active choice; preserve personal preference until decision. Ambiguous identity requires explicit selection. Exact normalized initial or chosen ID only, invalidate stale selection on edit, partial text only suggests. Preserve lexicographic order. Blue ownership dot, amber match, red conflict, text equivalents. Hover/focus/tap opens a persistent popover; its link opens that comparison, not the general notification list. Deduplicate alerts by user, object and version. Keep Mine / Use Central / Review Later / Report; notify relevant changes only.
4. Snapshot historical values per attempt before catalog refresh, with explicit credits including zero; unknown stays unresolved. Archive used entries, hide from new picks, show archived context in past and prompt in current. No Faculty only for unassigned/cleared, broken references need review. Selected assignment changes require confirmation. Never cascade into grades or attempts. Require explicit reassignment of linked departments. No auto-promotion or silent replacements.
5. Compare official evidence → admin-approved Central → separate owner-authorized dry run and backup → discrepancy review before any action. No unattended removal, archive, link or migration. Preserve original exports, unresolved data and recovery history. Compare GPA/CGPA, totals, prerequisites, degree progress, retakes and references before/after; abort on unexpected differences. Support offline restore with referenced snapshots and version metadata. Refuse destructive save on stale revision or incomplete data.
6. Prototype run history, review/edit, manual vs automatic diff, source health and retry, settings and simulated approvals only. Simulate repeated runs, partial reads, 1k/2k+ courses, 1k+ faculty, multi-device pending conflicts, stale sessions, mobile/desktop, keyboard and both themes. Check catalog version on boot and throttled return without disturbing drafts. Verify filtered searches across page boundaries.

Production gates: authorized source feed, program/cohort sign-off, identity and credit conflicts resolved, pagination and export round-trip tests, independent authorization review, recovery rehearsal and separate deployment approval. No student records were opened, copied, edited or reconciled.
