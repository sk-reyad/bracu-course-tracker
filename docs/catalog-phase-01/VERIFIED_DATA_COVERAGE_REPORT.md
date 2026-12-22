# Coverage — denominators and limits

**Phase 01 · 22 December 2026 (Dhaka) · bracu-course-tracker · local commit 9d86db4 · read-only study**

> Historical baseline. See [review decisions](REVIEW_DECISIONS.md) for the Pharmacy exclusion and ten accepted CSE corrections.

[Source audit](CATALOG_SOURCE_AUDIT.md) · [Field mapping](CATALOG_SOURCE_MAPPING.md) · [Feasibility](CATALOG_SYNC_FEASIBILITY.md) · [Faculty gaps](MISSING_FACULTY_REPORT.md) · [Course gaps](MISSING_COURSE_REPORT.md) · [Conflicts](CONFLICTING_RECORDS_REPORT.md) · [Coverage](VERIFIED_DATA_COVERAGE_REPORT.md)

Central supply was read only from catalog_departments, catalog_faculties and catalog_courses. Four ordered pages of 250/250/250/215 matched the separate 965-code inventory in order. Counts describe this observation, not a transaction spanning the remote pages. No tracker, profile, audit or account records were queried.

## Central inventory

| Unit | Faculty | Courses | Credits unknown | Curriculum | Alternative | Search only |
|---|---|---|---|---|---|---|
| ARC | 0 | 58 | 58 | 0 | 0 | 58 |
| BBS | 0 | 99 | 99 | 2 | 0 | 97 |
| BIL | 5 | 5 | 0 | 5 | 0 | 0 |
| BTE | 0 | 50 | 50 | 0 | 0 | 50 |
| CSE | 182 | 52 | 4 | 17 | 2 | 33 |
| DMES | 0 | 66 | 66 | 0 | 0 | 66 |
| EEE | 0 | 186 | 186 | 0 | 10 | 176 |
| ENH | 0 | 72 | 72 | 8 | 0 | 64 |
| ESS | 1 | 89 | 88 | 9 | 0 | 80 |
| GENED | 5 | 40 | 37 | 29 | 0 | 11 |
| MIC | 0 | 29 | 29 | 0 | 0 | 29 |
| MPS | 9 | 118 | 107 | 11 | 0 | 107 |
| OTH | 0 | 0 | 0 | 0 | 0 | 0 |
| SOL | 0 | 34 | 34 | 0 | 0 | 34 |
| SOP | 0 | 67 | 67 | 0 | 0 | 67 |

202 faculty; 202 distinct initial keys; 201 nonempty emails, all distinct after trim/lowercase. 15 catalog buckets including OTH, not 15 academic departments. 965 course codes: 81 curriculum, 12 alternative and 872 search-only. 68 known credits, **897 unknown**, of which 44 are curriculum rows. Unknown does not mean zero.

## What the checked official course lists cover

| Source | Observations | Code present | Title equivalent by rule | Title differs | Code absent |
|---|---|---|---|---|---|
| UG | 32 | 28 | 23 | 5 | 4 |
| PG | 46 | 0 | 0 | 0 | 46 |
| GE | 73 | 73 | 64 | 9 | 0 |
| PH | 81 | 76 | 67 | 9 | 5 |
| BB | 19 | 19 | 19 | 0 | 0 |
| EE | 2 | 2 | 2 | 0 | 0 |

253 source-code observations, 244 distinct normalized keys; nine keys occur in two sources. 189/244 present in Central (77.5% of source union); 189/965 Central codes touched (19.6%). 55 absent including 46 PG; excluding PG, 189/198 present (95.5%). The other 776 Central codes are untested, NOT missing. The sample is not random or university-wide. Of the 189, 22 have at least one title discrepancy. Presence does not verify credits, cohort, ownership or equivalence.

UG: 24 of 28 overlapping rows make a hard or soft claim; 5 have explicit discrepancies. PH: 81 rows including two non-credit entries (ENG091 and PHR406); 5 absent, 5 known-credit matches (non-credit compared to explicit zero), 71 Central nulls. Of those 71, 65 also match title by rule. No automatic credit replacement.

## Faculty evidence

241 CSE teaching rows: 156/241 (64.7%) exact email hits. Across 682 university cards and 34 Pharmacy cards, 113/716 name-and-unit hits. These methods overlap; 170 of 202 Central rows have at least one such signal, 32 have neither. No independent current initial-to-person mapping verified. Name matches are weak signals, not identity verification. Candidate counts and review locators are in the faculty report.

## Recheck protocol

Repeat same source sections, record retrieval date and cohort, reject partial or challenge pages, verify page boundaries and key uniqueness, then compare in memory. Inspect changed, conflicting and unobserved records separately. Recompute the union by code, not row totals. Review only; no imports, scheduling or automatic retirement.
