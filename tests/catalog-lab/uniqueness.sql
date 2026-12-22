-- Isolated PostgreSQL rehearsal only. Never part of the production migration chain.
-- Existing conflicts must stop index creation; do not discard any rows.
create unique index catalog_lab_faculty_email
  on public.catalog_faculties (lower(btrim(email)))
  where nullif(btrim(email), '') is not null;
