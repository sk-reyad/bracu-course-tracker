// Optional: run with a locally provided @electric-sql/pglite module path.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { PGlite } = await import(
  process.argv[2]
    ? pathToFileURL(resolve(process.argv[2]))
    : "@electric-sql/pglite"
);
const db = new PGlite();
const policy = readFileSync(new URL("uniqueness.sql", import.meta.url), "utf8");
const insert = (initial, email) =>
  db.query("insert into public.catalog_faculties values ($1,$2)", [
    initial,
    email,
  ]);
try {
  await db.exec(
    "create table public.catalog_faculties (initial text primary key, email text)",
  );
  await insert("AAA", "faculty@example.org");
  await insert("BBB", " FACULTY@EXAMPLE.ORG ");
  await assert.rejects(db.exec(policy), { code: "23505" });
  assert.equal(
    (await db.query("select * from public.catalog_faculties")).rows.length,
    2,
  );
  await db.exec(
    "update public.catalog_faculties set email = null where initial='BBB'",
  );
  await db.exec(policy);
  await insert("CCC", null);
  await insert("DDD", " ");
  await insert("EEE", "");
  await assert.rejects(insert("FFF", " fAculty@example.org "), {
    code: "23505",
  });
  await assert.rejects(
    db.exec(
      "update public.catalog_faculties set email='FACULTY@example.org' where initial='BBB'",
    ),
    { code: "23505" },
  );
  const outcomes = await Promise.allSettled([
    insert("GGG", "x@example.org"),
    insert("HHH", "X@example.org"),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    outcomes.find((x) => x.status === "rejected").reason.code,
    "23505",
  );
  console.log(
    "Isolated PostgreSQL: duplicate preflight, insert, update, nulls and competing writes passed.",
  );
} finally {
  await db.close();
}
