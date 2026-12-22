# Catalog sync · Phase 01 source audit

**Phase 01 · 22 December 2026 (Dhaka) · bracu-course-tracker · local commit 9d86db4 · read-only study**

> Historical baseline. See [review decisions](REVIEW_DECISIONS.md) for the Pharmacy exclusion and ten accepted CSE corrections.

[Source audit](CATALOG_SOURCE_AUDIT.md) · [Field mapping](CATALOG_SOURCE_MAPPING.md) · [Feasibility](CATALOG_SYNC_FEASIBILITY.md) · [Faculty gaps](MISSING_FACULTY_REPORT.md) · [Course gaps](MISSING_COURSE_REPORT.md) · [Conflicts](CONFLICTING_RECORDS_REPORT.md) · [Coverage](VERIFIED_DATA_COVERAGE_REPORT.md)

**Decision: proceed to an offline, read-only prototype; do not enable unattended publishing.** The shared catalog is usable as a baseline. Official pages provide useful candidates, not a complete authoritative feed. No documented public university API or explicit permission for scheduled collection was verified. This is not proof that no API exists. No private portal access, scheduler, imports or production writes were used.

## Official sources and scope of measurement

| Key and source | Checked slice | Limit / reliability |
|---|---|---|
| [FD](https://www.bracu.ac.bd/faculty-directory) | All 682 person cards across 15 section headings | Group + name; email masked in retrieved view. Roles and leave vary. |
| [CF](https://cse.bracu.ac.bd/faculty_list) | 241 CSE teaching cards, dean and chair through adjuncts | Email and name, no explicit initial field. Excluded research assistants, coordinators and technical staff. |
| [S1](https://www.bracu.ac.bd/academics/schools-and-departments/school-pharmacy/department-pharmacy/pharmacy-faculty) | 32 Pharmacy faculty cards | Separate from FD; on-leave listings included. |
| [S2](https://www.bracu.ac.bd/academics/schools-and-departments/school-pharmacy/department-pharmacy/pharmacy-faculty?page=1) | 2 remaining Pharmacy cards | Both positions included for coverage. |
| [CS](https://cse.bracu.ac.bd/course/list) | 78 CSE course labels | UG and PG mixed. Exclude non-course link. |
| [UG](https://cse.bracu.ac.bd/undergraduate/program) | 32 UG CSE rows | Some hard/soft rules, no complete credit column. Not the CS plan. |
| [PG](https://cse.bracu.ac.bd/postgraduate/program) | 46 graduate rows | Separate program. CSE700 ambiguous. Not for automatic UG import. |
| [GE](https://www.bracu.ac.bd/academics/schools-and-departments/school-general-education/streams-and-courses) | Five streams; 72 label rows, 73 candidate codes | Split one slash pair for comparison only. Includes many departments. |
| [PH](https://www.bracu.ac.bd/avilable-program/bachelor-pharmacy-hons-phr) | Course Details: 7 general, 68 PHR, 6 outside-major | Check Spring 2023 syllabus, year outline disagrees with detail. |
| [BB](https://www.bracu.ac.bd/sites/default/files/uploads/2025/05/04/The%20course%20curriculum%20for%20students%20enrolling%20in%202021%20and%20onwards.pdf#page=2) | 2021-onward business curriculum PDF, §3.2, 19 rows incl. BUS201 | BUS201 counted in GenEd, not an extra core requirement. Table spans pages. |
| [EE](https://engineering.bracu.ac.bd/recommended-course-sequence-details/1) | Recommended sequence, version 3, example EEE101 and lab | Only two keys sampled; Spring 2020 onward. Combined lab/lecture hours are not individual credits. |
| [A](https://cse.bracu.ac.bd/advising) | CSE advising links to Spring 2024 routine | Dated consultation lead, not current identity proof. |
| [SC](https://www.bracu.ac.bd/class-schedule-fall-2026) | Fall 2026 announcement, published 3 October | PDF link and Architecture exception in indexed text; verification screen on direct read. |
| [SU](https://www.bracu.ac.bd/sites/default/files/uploads/2026/06/08/Class%20Schedule%20Summer%202026.pdf#page=88) | Summer 2026 schedule, indexed PDF excerpt | Section and initials, no reliable name join; direct read challenged. Not used in counts. |
| [AH](https://www.bracu.ac.bd/about/people/tasinul-islam-ahon) | University profile for AHON example | Name and department, not independent proof of initial. |

## Availability, attribution and permission

- Observed pages include cached/indexed renderings, not an uptime test. Most directories have no clear row-level effective date. The CSE course index and its two program subsets are not three independent votes. Directory pages and paginated lists have different formats. Do not bypass verification pages or contact masking.
- [Engineering offerings](https://engineering.bracu.ac.bd/course-offering) points to CONNECT for complete offerings. A semester offering is not a course definition. Public searches for a documented catalog feed, current name–initial mapping and automated reuse terms did not establish those permissions. robots.txt could not be verified through the research tool. [Privacy policy](https://www.bracu.ac.bd/privacy-policy) is not a data license.
- Ask [IT Systems Office](https://www.bracu.ac.bd/it-systems-office) or [Registrar contact](https://www.bracu.ac.bd/contact) for an authorized export/API, durable IDs, faculty-initial mappings, appointment status, program/cohort/version and permission to cache/redistribute, plus frequency limits. Until then use authorized exports or synthetic fixtures. No scheduled fetches; no student/advising rosters as identity sources.
- If approved later: conditional requests no more frequently than authorized, configurable 7/15/30-day or manual cadence, one run at a time, stop on challenge/schema drift/incomplete pagination, preserve last good snapshot, bounded retry for transient failures. Human approval first. Missing from one source never means delete.

## Review order

1. Review the [five prerequisite differences and other conflicts](CONFLICTING_RECORDS_REPORT.md), especially CSE461 and Pharmacy lab discrepancies.
2. Review [missing course keys](MISSING_COURSE_REPORT.md) separately from [faculty candidates](MISSING_FACULTY_REPORT.md). Confirm whether PG belongs in a separate catalog.
3. Use [mapping](CATALOG_SOURCE_MAPPING.md) and [coverage](VERIFIED_DATA_COVERAGE_REPORT.md) for reproduction, then [architecture gates](CATALOG_SYNC_FEASIBILITY.md) for Phase 02. Scope excludes private student comparisons until a verified baseline and consent exist.
