# Catalog review decisions

## Document contract

- Purpose: record approved scope after the Phase 01 baseline; this is not a deployment log.
- Read this when: reviewing catalog diffs or coordinating a release.
- Update this when: scope, approval or verification changes.
- Primary sources: [Phase 01](CATALOG_SOURCE_AUDIT.md), [CSE undergraduate program](https://cse.bracu.ac.bd/undergraduate/program), [CSE list](https://cse.bracu.ac.bd/course/list), [regressions](../../tests/catalog-review.test.js).

## Accepted scope

The seven reports describe the original scan. This page supersedes their review recommendations for the entries below. Do not import the Pharmacy department (SOP), PHR courses or Pharmacy faculty. Do not propose ECO103, HUM111 or SOC401 solely from the Pharmacy syllabus. Do not infer deletions for unrelated departments or for personal copies. Of the original 55 missing candidates, 50 remain for review (four undergraduate and 46 postgraduate); none is approved for insertion.

| Code | Approved field change |
| --- | --- |
| CSE320 | Data Communications |
| CSE341 | Microprocessors |
| CSE360 | Computer Interfacing |
| CSE400 | Final Year Design Project |
| CSE461 | Introduction to Robotics |
| CSE220 | Hard: CSE111, CSE230 |
| CSE321 | Hard: CSE221, CSE340; remove CSE340 from soft |
| CSE423 | Hard: CSE221, CSE330, MAT216 |
| CSE427 | Soft: CSE422 |
| CSE471 | Hard: CSE470 instead of CSE370 |

This is a product choice for the tracker. Do not infer university-wide retroactive equivalence, change credits or rewrite historical attempts. CSE461 in particular has a substantially different label. Preserve old personal values for comparison.

## Execution record · 22 December 2026

- Operator: Codex via the project owner's authorized Supabase connection, target bracu-course-tracker. The reviewed 77 courses and SOP department were exported locally with timestamps before mutation. No student tracker was inspected. The forward and reverse scripts were exercised against an isolated PGlite database with these 78 records and synthetic dependencies. Recovery preserved business fields; changed input aborted the rehearsal.
- The owner-authorized transaction removed exactly 67 PHR search-only courses and SOP. It updated five CSE titles and five prerequisite sets. A separate post-commit read verified 965 → 898 courses, 15 → 14 departments, 202 → 202 faculty, no remaining SOP/PHR rows, and all ten proposed business records matched. No private cleanup, schema migration or Edge deployment was included.
- The [operator script](../../supabase/operations/catalog_review_20261222.sql) is versioned outside automatic migrations and defaults to ROLLBACK. Only the approved execution used COMMIT. Do not run forward again. Recovery is a separate, explicitly authorized operation; reverting Git alone does not restore data. The timestamped preimage stays in the operator's ignored supabase/manual directory.
- Recheck target and schema/history, take a verified export including timestamps, exercise forward and recovery in isolation, then obtain explicit operator approval. Use the whole reviewed transaction, never individual DELETE statements. It locks the three reference tables briefly, fails on changed inputs and checks postconditions. Manual SQL does not invoke the app audit RPC: record operator, target, decision and counts separately. Restore mode requires unchanged reviewed post-state and recreates business fields, not timestamps. If the state differs, stop and review the export.
- Coordinate the shared correction with admin-access and client deployment. Existing historical seeds can recreate old rows on a fresh installation; don't replay them over a live project. The workbook generator is not a repair tool for existing titles/prerequisites. Verify student and admin reads, existing academic history with consent and fresh-account defaults after rollout. See [Deployment](../DEPLOYMENT.md).
- [Phase 02 simulation](../../tests/catalog-lab/README.md) covers synthetic reconciliation, archive and snapshots, conflict review, notifications, email uniqueness rehearsal, catalog refresh and compact backup. Not integrated into production. No automated publication or personal cleanup.

## Optional permission request (not sent)

Use the [IT Department / Registrar directory](https://www.bracu.ac.bd/request-information). Ask for routing to the catalog owner if necessary.

**Subject: Request for approved read-only academic catalog data – student project**

Dear IT Systems Office,

I am a BRAC University student building BRACU Course Tracker, an independent student project. Could you advise whether an approved CSV/JSON export of public course codes, titles, departments, credits and prerequisites is available? If permitted, we would also like public faculty names, official initials, departments and published university email addresses. A one-time sample or course-only export would be helpful.

May we display and cache these fields in the tracker, with attribution and an option to report corrections? If an approved read-only feed exists, could we refresh it every 15 days under your terms? We do not need student records, credentials or access to internal systems. Please let me know what approvals, retention limits or sponsorship are required.

Regards,
[Name, program and university email]
