// Isolated rehearsal. No hosted URL, API keys, or personal trackers.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import sync from "../js/catalog-sync.js";
const { PGlite } = await import(
  process.argv[2]
    ? pathToFileURL(resolve(process.argv[2]))
    : "@electric-sql/pglite"
);
const db = new PGlite();
const migration = (name) =>
  readFileSync(
    new URL("../supabase/migrations/" + name + ".sql", import.meta.url),
    "utf8",
  );
const foundation = migration("202612260028_catalog_foundation");
const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
const version = async () =>
  Number((await rows("select version from catalog_version"))[0]?.version);
const rpc = migration("202608280020_catalog_course_visibility");
try {
  await db.exec(`create role authenticated;create role anon;create role supabase_auth_admin;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as 'select null::uuid';
grant usage on schema auth to authenticated;
create function public.current_account_active(uuid) returns boolean language sql as $$ select current_setting('test.active',true)='yes' $$;
create function public.admin_effective_access(uuid) returns jsonb language sql as $$ select '{"status":"active","role":"admin","permissions":["catalog.manage"]}'::jsonb $$;
create table admin_audit_log(actor_id uuid,target_id uuid,action text,succeeded boolean,before_values jsonb,after_values jsonb,request_id uuid);
`);
  await db.exec(
    migration("202608260018_global_catalog").split(
      "insert into public.app_permissions",
    )[0] + "commit;",
  );
  await db.exec(rpc);
  await db.exec(migration("202608290023_catalog_visibility_read_grant"));
  await db.exec(migration("202608290024_catalog_alternative_visibility"));
  if (process.argv[3]) {
    const load = (k) =>
      JSON.parse(readFileSync(resolve(process.argv[3], k + ".json"), "utf8"));
    const schema = load("public-schema");
    for (const [kind, key] of [
      ["departments", "id"],
      ["courses", "code"],
      ["faculties", "initial"],
    ]) {
      const t = "catalog_" + kind,
        data = load(kind);
      assert.equal(data.rows.length, data.n);
      assert.deepEqual(
        schema.columns.filter((x) => x.tbl === t).map((x) => x.col),
        Object.keys(data.rows[0]),
      );
      const raw = JSON.stringify(data.rows);
      const source =
        "jsonb_populate_recordset(null::public." + t + ",$1::jsonb)";
      await rows(
        "insert into auth.users select distinct created_by from " +
          source +
          " where created_by is not null on conflict do nothing",
        [raw],
      );
      await rows("insert into " + t + " select * from " + source, [raw]);
      const [result] = await rows(
        "select count(*) as n from " +
          t +
          " a join " +
          source +
          " b using (" +
          key +
          ") where to_jsonb(a)=to_jsonb(b)",
        [raw],
      );
      assert.equal(Number(result.n), data.n);
      const [check] = await rows(
        "select md5(string_agg(to_jsonb(t)::text,',' order by " +
          key +
          ")) as digest from " +
          t +
          " t",
      );
      assert.equal(check.digest, data.digest, kind + " backup integrity");
      console.log(kind, result.n, "restored, every field matched");
    }
  }
  await db.exec(
    "insert into catalog_departments(id,name) values('XTEST','Sample');insert into catalog_faculties(initial,name,department,email) values ('XX01','Demo','XTEST','demo@example.org'), ('XX02','Other','XTEST','demo@example.org')",
  );
  await assert.rejects(db.exec(foundation), { code: "23505" });
  await db.exec("rollback");
  assert.equal(
    (await rows("select to_regclass('public.catalog_version') v"))[0].v,
    null,
  );
  await db.exec("update catalog_faculties set email=null where initial='XX02'");
  await db.exec(foundation);
  assert.equal(await version(), 1);
  await db.exec("set role anon");
  await assert.rejects(version(), { code: "42501" });
  await db.exec("set role supabase_auth_admin");
  await assert.rejects(version(), { code: "42501" });
  await db.exec("set role authenticated");
  assert.ok(Number.isNaN(await version()));
  await db.exec("set test.active='yes'");
  assert.equal(await version(), 1);
  await rows("select record_id from catalog_faculties");
  // Exercise actual column grants and the engine together, without PostgREST.
  const client = {
    from(table) {
      assert.ok(
        [
          "catalog_faculties",
          "catalog_departments",
          "catalog_courses",
          "catalog_version",
        ].includes(table),
      );
      return {
        select(columns) {
          assert.match(columns, /^[a-z_, ]+$/);
          const select = "select " + columns + " from public." + table;
          return {
            single: async () => ({ data: (await rows(select))[0] }),
            order: (key) => ({
              range: async (start, end) => {
                assert.ok(["code", "initial", "id"].includes(key));
                const data = await rows(
                  select + " order by " + key + " limit $1 offset $2",
                  [end - start + 1, start],
                );
                const [{ n }] = await rows(
                  "select count(*) n from public." + table,
                );
                return { data, count: Number(n) };
              },
            }),
          };
        },
      };
    },
  };
  let view;
  const refresh = sync.createRefresh({
    client,
    context: () => ({ owner: "test", revision: 0 }),
    publish: (next) => {
      view = next;
    },
  });
  await refresh.refresh();
  const original = view.faculties.exact("XX01");
  assert.ok(original.recordId);
  assert.equal(view.faculties.exact("XX03"), null);
  for (const kind of ["departments", "courses", "faculties"]) {
    const [{ n }] = await rows("select count(*) n from public.catalog_" + kind);
    assert.equal(view[kind].list.length, Number(n));
  }
  for (const sql of [
    "select * from catalog_internal.changes",
    "select * from catalog_internal.reviews",
    "select created_by from catalog_faculties",
    "update catalog_version set version=100",
    "delete from catalog_courses",
  ])
    await assert.rejects(rows(sql), { code: "42501" });
  await db.exec("reset role");
  const actor = (
    await rows("insert into auth.users values(gen_random_uuid()) returning id")
  )[0].id;
  await db.exec("set role service_role");
  await rows(
    "select mutate_global_catalog('upsert','faculty',$1::jsonb,$2,gen_random_uuid())",
    [
      JSON.stringify({ initial: "XX03", name: "Test", department: "XTEST" }),
      actor,
    ],
  );
  await db.exec("reset role");
  assert.equal(await version(), 2);
  const getId = async () =>
    (
      await rows("select record_id from catalog_faculties where initial='XX03'")
    )[0].record_id;
  const id = await getId();
  await db.exec("set role authenticated");
  await refresh.refresh();
  assert.equal(view.faculties.exact("XX03").recordId, id);
  assert.equal(view.faculties.exact("XX01").recordId, original.recordId);
  await db.exec("reset role");
  await db.exec(
    "update catalog_faculties set updated_at=now() where initial='XX03'",
  );
  assert.equal(await version(), 2);
  await db.exec(
    "update catalog_faculties set name='Updated' where initial='XX03'",
  );
  assert.equal(await getId(), id);
  await assert.rejects(
    db.exec(
      "update catalog_faculties set record_id=gen_random_uuid() where initial='XX03'",
    ),
    /Immutable/,
  );
  await assert.rejects(
    db.exec(
      "update catalog_faculties set email='demo@example.org' where initial='XX03'",
    ),
    { code: "23505" },
  );
  await db.exec(
    "begin;delete from catalog_faculties where initial='XX03';rollback",
  );
  assert.equal(await version(), 3);
  await db.exec("delete from catalog_faculties where initial='XX03'");
  assert.equal(await version(), 4);
  await db.exec("set role authenticated");
  await refresh.refresh();
  assert.equal(view.faculties.exact("XX03"), null);
  refresh.stop();
  await db.exec("reset role");
  assert.deepEqual(
    (
      await rows(
        "select operation from catalog_internal.changes order by version",
      )
    ).map((r) => r.operation),
    ["INSERT", "UPDATE", "DELETE"],
  );
  await db.exec("set role service_role");
  await assert.rejects(db.exec("truncate catalog_faculties"), {
    code: "42501",
  });
  await db.exec(
    "update catalog_departments set name='Changed' where id='XTEST'",
  );
  await assert.rejects(rows("select * from catalog_internal.changes"), {
    code: "42501",
  });
  await db.exec("reset role");
  assert.equal(await version(), 5);
  await db.exec(
    "insert into catalog_courses(code, title, credits, department, category) values('XT989','Demo',3,'XTEST','core')",
  );
  assert.equal(await version(), 6);
  assert.equal(
    (
      await rows(
        "select after_row->>'code' as code from catalog_internal.changes where version=6",
      )
    )[0].code,
    "XT989",
  );
  console.log(
    "Migration, rollback, RLS, permissions, existing RPC, immutable identity and transactional history passed.",
  );
} finally {
  await db.close();
}
