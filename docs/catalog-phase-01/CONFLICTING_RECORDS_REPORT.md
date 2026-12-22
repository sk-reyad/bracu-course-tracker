# Conflicts and manual decisions

**Phase 01 · 22 December 2026 (Dhaka) · bracu-course-tracker · local commit 9d86db4 · read-only study**

> Historical baseline. See [review decisions](REVIEW_DECISIONS.md) for the Pharmacy exclusion and ten accepted CSE corrections.

[Source audit](CATALOG_SOURCE_AUDIT.md) · [Field mapping](CATALOG_SOURCE_MAPPING.md) · [Feasibility](CATALOG_SYNC_FEASIBILITY.md) · [Faculty gaps](MISSING_FACULTY_REPORT.md) · [Course gaps](MISSING_COURSE_REPORT.md) · [Conflicts](CONFLICTING_RECORDS_REPORT.md) · [Coverage](VERIFIED_DATA_COVERAGE_REPORT.md)

Read-only. Keep Central values until a reviewer identifies program, intake, effective term and authority. A label change is not necessarily a correction; a code may have changed meaning. No edits or proposed deletions.

## Priority 1: academic rules

- CSE461: Central **Digital System Design** vs [departmental course page](https://cse.bracu.ac.bd/course/view/CSE461) on robotics. Decide whether this is reuse or a rename before touching prerequisites, equivalence, retakes or existing assignments.
- CSE400: program-specific final project wording vs broader Central label; do not overwrite CS requirements from a CSE page.
- [CSE undergraduate](https://cse.bracu.ac.bd/undergraduate/program) vs Central: compare only explicitly published hard (HP) and soft (SP) lists as unordered sets. NA/N/A means an explicit empty claim here; omission is unknown. [CSE220 detail](https://cse.bracu.ac.bd/course/view/CSE220) also lists CSE230. Review these five differences, not just the names.

| Code | Central HP | Central SP | Published HP | Published SP |
|---|---|---|---|---|
| CSE220 | CSE111 | empty | CSE111, CSE230 | not stated |
| CSE321 | CSE221 | CSE340 | CSE221, CSE340 | not stated |
| CSE423 | MAT216 | empty | CSE221, CSE330, MAT216 | not stated |
| CSE427 | empty | empty | not stated | CSE422 |
| CSE471 | CSE370 | empty | CSE470 | not stated |

## Title review: 23 source differences on 22 distinct codes

| Source | Code | Central label | What to check |
|---|---|---|---|
| UG | CSE320 | Data Communication | Compare title on linked source |
| UG | CSE341 | Microprocessor | Compare title on linked source |
| UG | CSE360 | Computer Interface | Compare title on linked source |
| UG | CSE400 | Final-Year Project / Internship / Thesis | Program scope |
| UG | CSE461 | Digital System Design | Subject identity |
| GE | ENG102 | English Composition I | Also compare other program source |
| GE | BIO101 | Biology | Compare title on linked source |
| GE | CHE101 | Chemistry | Compare title on linked source |
| GE | ENV103 | Introduction to Environmental Science | Compare title on linked source |
| GE | STA201 | Elements of Statistics and Probability | Compare title on linked source |
| GE | ENG115 | Introduction to English Prose | Compare title on linked source |
| GE | ENG333 | Globalization and Media | Compare title on linked source |
| GE | ANT351 | Gender and Development | Compare title on linked source |
| GE | BUS201 | Business Communication | Also compare other program source |
| PH | DEV101 | Bangladesh Studies / Development Studies | Compare title on linked source |
| PH | ENG091 | Foundation Course in English | Compare title on linked source |
| PH | ENG102 | English Composition I | Also compare other program source |
| PH | PHR401 | Medicinal Chemistry III | Compare title on linked source |
| PH | PHR414 | Thesis or Project | Compare title on linked source |
| PH | PHR306 | Medicinal Chemistry I Lab | Compare title on linked source |
| PH | PHR317 | Medicinal Chemistry II Lab | Compare title on linked source |
| PH | PHR407 | Medicinal Chemistry III Lab | Compare title on linked source |
| PH | HUM101 | World Civilization & Culture | Compare title on linked source |

Central blanks with program-level credit evidence (not schema updates): MAT101, CSE101, PHR101, PHR102, PHR103, PHR107, PHR108, PHR109, PHR110, PHR111, PHR112, PHR201, PHR202, PHR203, PHR204, PHR205, PHR210, PHR211, PHR212, PHR213, PHR214, PHR215, PHR301, PHR302, PHR303, PHR304, PHR310, PHR311, PHR312, PHR313, PHR314, PHR315, PHR401, PHR402, PHR403, PHR404, PHR405, PHR406, PHR410, PHR411, PHR412, PHR413, PHR414, PHR415, PHR104, PHR105, PHR106, PHR113, PHR114, PHR115, PHR116, PHR206, PHR209, PHR216, PHR217, PHR218, PHR219, PHR306, PHR307, PHR308, PHR309, PHR316, PHR317, PHR318, PHR407, PHR408, PHR409, PHR416, BTE401, HUM101, HUM102. Recheck the course title, cohort and independent syllabus before using any of the 71 values.

Consult [CSE](https://cse.bracu.ac.bd/undergraduate/program), [GenEd](https://www.bracu.ac.bd/academics/schools-and-departments/school-general-education/streams-and-courses), [Pharmacy](https://www.bracu.ac.bd/avilable-program/bachelor-pharmacy-hons-phr) and [business core](https://www.bracu.ac.bd/sites/default/files/uploads/2025/05/04/The%20course%20curriculum%20for%20students%20enrolling%20in%202021%20and%20onwards.pdf#page=2). BUS201 has different labels across business and GenEd. ENG102 differs in wording/numbering. Outside-major course listings do not establish ownership.

## Source inconsistencies

- Pharmacy: PHR207 and PHR208 are in the detailed lab section but absent from the year outline; PHR305 occurs in the outline but not the detailed credit list. The parsed PHR-only details total 137 credits against the page's 140 core headline. Do not infer the missing three credits or silently correct spellings such as Medical vs Medicinal. Check syllabus for Spring 2023 onward.
- Postgraduate CSE700 / CSE700A: verify key and thesis variants. GenEd SOC201/ANT202: keep both as candidate keys, never infer a new equivalence.
- CSE [teaching list](https://cse.bracu.ac.bd/faculty_list): same email with differing name text for Central SAS and AIB; review suffix/nickname before editing. MZW has one same-name candidate and WBH has two, without matching Central email. These may be aliases, stale addresses, or different people. No automatic merge. PRCK has no Central email.
- School of Architecture and Design and James P Grant School of Public Health do not have exact Central unit IDs. Keep separate pending scope review. No automatic assignment to ARC or OTH.

For each review keep evidence URL, source location, date, cohort, current and proposed fields, previous version, reason, reviewer and outcome. Re-check current version before approval. This report contains no user conflicts; those require a separate owner-authorized comparison.
