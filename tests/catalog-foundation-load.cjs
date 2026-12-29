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
const extended = process.argv.includes("--extended");
const clients = extended ? 64 : 32;
const rounds = extended ? 1000 : 100;
const writers = clients / 4;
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
    max: clients,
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
      Array.from({ length: clients }, (_, i) =>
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
      Array.from({ length: clients }, async (_, i) => {
        for (let n = 0; n < rounds; n++) {
          const t = performance.now();
          if (i < writers)
            await query(
              "update catalog_courses set title='Change " +
                n +
                "' where code='CS" +
                (i + 1) +
                "'",
            );
          else if (extended && n % 20 === 0) {
            const page = await pool.query(
              "select code,title,record_id from catalog_courses order by code limit 500 offset $1",
              [((i + n / 20) % 10) * 500],
            );
            assert.equal(
              new Set(page.rows.map((row) => row.record_id)).size,
              500,
            );
          } else {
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
    const writes = writers * rounds;
    assert.deepEqual(result.rows, [
      { version: String(writes + 2), logged: String(writes + 1) },
    ]);
    console.log({
      clients,
      operations: elapsed.length,
      elapsedMs: Math.round(total),
      p95ms: elapsed[Math.ceil(elapsed.length * 0.95) - 1].toFixed(2),
      p99ms: elapsed[Math.ceil(elapsed.length * 0.99) - 1].toFixed(2),
      writes,
      reads: elapsed.length - writes,
      pageReads: extended ? ((clients - writers) * rounds) / 20 : 0,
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
