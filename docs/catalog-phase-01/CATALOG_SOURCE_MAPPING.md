# Source-to-catalog mapping

**Phase 01 · 22 December 2026 (Dhaka) · bracu-course-tracker · local commit 9d86db4 · read-only study**

> Historical baseline. See [review decisions](REVIEW_DECISIONS.md) for the Pharmacy exclusion and ten accepted CSE corrections.

[Source audit](CATALOG_SOURCE_AUDIT.md) · [Field mapping](CATALOG_SOURCE_MAPPING.md) · [Feasibility](CATALOG_SYNC_FEASIBILITY.md) · [Faculty gaps](MISSING_FACULTY_REPORT.md) · [Course gaps](MISSING_COURSE_REPORT.md) · [Conflicts](CONFLICTING_RECORDS_REPORT.md) · [Coverage](VERIFIED_DATA_COVERAGE_REPORT.md)

See [source keys and URLs](CATALOG_SOURCE_AUDIT.md). Match against Central, not the historical default bundle. Normalize for comparison only. Never publish values by transforming the old key in-place.

## Department crosswalk

| Central ID | Central name | Directory evidence / routing |
|---|---|---|
| ARC | Department of Architecture | FD department only; not the umbrella school |
| BBS | BRAC Business School | FD + BB; retain course-specific department |
| BIL | BRAC Institute of Languages | FD section by name |
| BTE | Department of Biotechnology | FD section by name |
| CSE | Department of Computer Science and Engineering | FD + CF; UG and PG are separate |
| DMES | Department of Disaster Management and Environmental Studies | FD section by name |
| EEE | Department of Electrical & Electronic Engineering | FD spells out and; EE is a program sample |
| ENH | Department of English and Humanities | FD section by name |
| ESS | Department of Economics and Social Sciences | FD section by name |
| GENED | School of General Education | FD; GED/SGE legacy aliases. GE stream is not ownership. |
| MIC | Department of Microbiology | FD section by name |
| MPS | Department of Mathematics & Physical Sciences | FD; MNS legacy alias |
| OTH | Other / Custom | Internal fallback only; do not map failures here |
| SOL | School of Law | FD section by name |
| SOP | School of Pharmacy | S1/S2; course prefix PHR |

Aliases MNS → MPS and GED/SGE → GENED follow migration 025. They are tracker history, not evidence of a formal university reorganization. Do not invent IDs for the umbrella architecture school or public health. Record proposed units for approval. Never infer department solely by prefix or curriculum inclusion.

## Comparison rules used for these reports

- FD: person headings inside each directory section, not repeated text, pictures, footer or details links. Pharmacy pages: linked person headings. CF: linked cards through Adjunct Lecturers; extract listed email. Source positions can change. Not deduplicated across sites.
- Faculty candidate: trim and lowercase nonblank email without removing dots or aliases. Compare names after Unicode NFKC, lowercase, removal of one leading courtesy title and trailing PhD, then retain ASCII letters/digits only. This lossy key is a screening aid only. Preserve script, honorifics and spelling in original records. No name-only merge. Treat a shared address, name mismatch, missing initial, reused key or contradictory match as review.
- Course: uppercase and remove spaces from code, keep suffixes and lab keys. Compare labels using lowercase ASCII alphanumerics, excluding HP/SP annotations and footnote marks. Compare explicit HP/SP separately as sets. Never convert omissions to empty requirements. No title similarity to infer a rename.
- CS split by program pages. GE slash pair produces two candidate keys. PH details cover general, core, lab and outside-major sections; outline used only to cross-check. BB includes BUS201 once. EE split only the two codes/labels. No combined or block credits allocated to individual courses.

## Proposed candidate fields, not deployed

| Field | Destination or decision |
|---|---|
| Source URL, document section, timestamp, effective term, program, source key, raw value, normalized value | Review evidence; retain minimal permitted fields, no student data |
| Unit | Match canonical catalog_departments.id; review unknowns |
| Name, initial, email, department | catalog_faculties after verified identity. Uppercase whitespace-free initial. Blank email remains null. Never generate an initial. |
| Code, title, credits, department | catalog_courses after review. Null ≠ zero. Verify credit units, lab, intake and course identity. |
| Hard/soft prerequisites, alternatives, visibility, category, roadmap | Preserve curated values unless separately approved. No template defaults from a scrape. |
| Staff role, leave, missing/returned listing | Review status only, no automatic deletion or deactivation |
| Run ID, previous version, diff, reviewer, timestamp, decision | Proposed review history; private notes excluded from student notifications |

Classify malformed input as INVALID, missing required evidence as MISSING_INITIAL or MISSING_DATA, competing identities as CONFLICT or POSSIBLE_DUPLICATE. Otherwise NEW, UPDATED or UNCHANGED by verified key and fields. NOT_FOUND requires a successful complete comparable source run; a failed run is not a record-level result. Repeated identical input must not create new candidates or notifications.
