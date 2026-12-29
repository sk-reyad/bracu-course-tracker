// Optional Windows-only disposable PostgreSQL 17 stress run. No hosted connection string.
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const {
  readFileSync,
  mkdtempSync,
  writeFileSync,
  unlinkSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { resolve, join } = require("node:path");
const { Pool } = require("pg");
const bin = resolve(process.argv[2]);
const scratch = mkdtempSync(join(tmpdir(), "bracu-local-load-"));
const dir = join(scratch, "cluster");
const password = randomBytes(32).toString("hex");
const port = 56438;
const run = (tool, args, input) => {
  const result = spawnSync(join(bin, tool + ".exe"), args, {
    windowsHide: true,
    stdio: tool === "pg_ctl" ? "ignore" : "pipe",
    input,
    encoding: "utf8",
    timeout: 35000,
  });
  if (result.status !== 0)
    throw Error(
      result.stderr || result.stdout || "Cannot start local database",
    );
};
async function main() {
  console.log("Synthetic local cluster:", dir);
  const input = join(scratch, "init.pw");
  writeFileSync(input, password + "\n", { flag: "wx", mode: 0o600 });
  try {
    run("initdb", [
      "-D",
      dir,
      "-U",
      "lab",
      "--no-locale",
      "-E",
      "UTF8",
      "-A",
      "scram-sha-256",
      "--pwfile=" + input,
    ]);
  } finally {
    unlinkSync(input);
  }
  run("pg_ctl", [
    "-D",
    dir,
    "-l",
    join(dir, "run.log"),
    "-o",
    "-h 127.0.0.1 -p " + port,
    "-w",
    "start",
  ]);
  const pool = new Pool({
    host: "127.0.0.1",
    port,
    database: "postgres",
    user: "lab",
    password,
    max: 32,
    connectionTimeoutMillis: 10000,
  });
  try {
    const query = (sql) => pool.query(sql);
    await query(`create role anon; create role authenticated;create role service_role bypassrls;create role supabase_auth_admin;
 create schema auth;create function auth.uid() returns uuid language sql as 'select null::uuid';
 create function public.current_account_active(uuid) returns boolean language sql as 'select true';
 create table catalog_courses(code text primary key,title text);
 create table catalog_departments(id text primary key,name text);
 create table catalog_faculties(initial text primary key,email text);
 insert into catalog_courses select 'CS'||n,'Course '||n from generate_series(1,5000)n;
 insert into catalog_faculties select 'F'||n,'f'||n||'@example.org' from generate_series(1,2000)n;`);
    await query(
      readFileSync(
        join(
          __dirname,
          "../supabase/migrations/202612260028_catalog_foundation.sql",
        ),
        "utf8",
      ),
    );
    const race = await Promise.allSettled(
      Array.from({ length: 32 }, (_, i) =>
        query(
          "insert into catalog_faculties(initial,email) values ('Z" +
            i +
            "','" +
            (i % 2 ? " Race" : "race") +
            "@example.org')",
        ),
      ),
    );
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    assert.ok(
      race.every((r) => r.status === "fulfilled" || r.reason.code === "23505"),
    );
    const elapsed = [],
      start = performance.now();
    await Promise.all(
      Array.from({ length: 32 }, async (_, i) => {
        for (let n = 0; n < 100; n++) {
          const t = performance.now();
          if (i < 8)
            await query(
              "update catalog_courses set title='Change " +
                n +
                "' where code='CS" +
                (i + 1) +
                "'",
            );
          else {
            const result = await query(
              "select version,(select max(version) from catalog_internal.changes) as last from catalog_version",
            );
            assert.equal(result.rows[0].version, result.rows[0].last);
          }
          elapsed.push(performance.now() - t);
        }
      }),
    );
    const total = performance.now() - start;
    elapsed.sort((a, b) => a - b);
    const result = await query(
      "select version,(select count(*) from catalog_internal.changes) as logged from catalog_version",
    );
    assert.deepEqual(result.rows, [{ version: "802", logged: "801" }]);
    console.log({
      clients: 32,
      operations: elapsed.length,
      elapsedMs: Math.round(total),
      p95ms: elapsed[3039].toFixed(2),
      p99ms: elapsed[3167].toFixed(2),
      writes: 800,
      reads: 2400,
      raceWinners: 1,
    });
  } finally {
    await pool.end();
    run("pg_ctl", ["-D", dir, "-m", "fast", "-w", "stop"]);
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
