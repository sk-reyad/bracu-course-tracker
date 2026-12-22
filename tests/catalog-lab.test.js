const test = require("node:test");
const assert = require("node:assert/strict");
const lab = require("./catalog-lab/model.mjs");
const {
  sample,
  reconcile,
  choices,
  resolve,
  refresh,
  backup,
  restore,
  add,
  migrate,
  history,
  reviewFeed,
} = lab;
test("late publication: both rows visible; exact preference is scoped and never inferred from name", () => {
  const { user, central } = sample();
  const matches = reconcile(user, central);
  assert.deepEqual(matches.map((x) => x.status).sort(), [
    "conflict",
    "match",
    "match",
  ]);
  assert.equal(
    choices(user, central, "faculty").filter((x) => x.key === "AHON").length,
    1,
  );
  const { mine, shared } = matches.find((x) => x.mine.key === "AHON");
  assert.equal(
    choices(user, central, "faculty").find((x) => x.key === "AHON").id,
    mine.id,
  );
  const next = resolve(user, central, mine.id, "central", shared.id);
  assert.equal(
    choices(next, central, "faculty").find((x) => x.key === "AHON").id,
    shared.id,
  );
  assert.deepEqual(next.semesters, user.semesters);
  assert.match(history(next, central)[0].faculty, /AHON.*Archived/);
  assert.throws(() => resolve(user, central, mine.id, "delete"), /linked/i);
  assert.throws(
    () => resolve(user, central, shared.id, "archive"),
    /personal/i,
  );
});
test("backup stores personal rows and frozen history, survives offline, preserves zero and rejects invalid references", () => {
  const { user, central } = sample();
  const content = backup(user);
  assert.equal(content.includes("catalogRows"), false);
  assert.deepEqual(restore(content, user.owner), user);
  assert.throws(() => restore(content, "other"));
  const broken = structuredClone(user);
  broken.personal.push(broken.personal[0]);
  assert.throws(() => restore(JSON.stringify(broken), user.owner));
  assert.ok(
    history(restore(content, user.owner), { rows: [] })[0].faculty.includes(
      "AHON",
    ),
  );
  const changed = {
    version: 2,
    rows: central.rows.map((r) =>
      r.key === "CSE220" ? { ...r, credits: 0 } : r,
    ),
  };
  const next = refresh(user, central, changed);
  assert.deepEqual(next.semesters, user.semesters);
  assert.equal(history(next, changed)[0].credits, 3);
  assert.deepEqual(refresh(next, changed, changed), next);
  assert.throws(() => refresh(user, central, { ...changed, complete: false }));
  assert.throws(() => refresh(user, central, changed, { pending: true }));
  assert.throws(() => refresh(user, central, changed, { revision: 77 }));
});
test("legacy import never overwrites untagged rows or silently drops duplicate codes", () => {
  const { central } = sample();
  const legacy = {
    courses: [{ code: "CSE220", credits: 0, title: "Saved" }],
    faculties: [],
    departments: [],
    semesters: [
      {
        id: "s",
        courses: [
          { code: "CSE220", id: "a", grade: "A", facultyId: "missing" },
        ],
      },
    ],
  };
  const prev = structuredClone(legacy);
  const user = migrate(legacy, central, "demo");
  assert.deepEqual(legacy, prev);
  assert.equal(user.personal[0].name, "Saved");
  assert.equal(history(user, central)[0].credits, 0);
  assert.match(history(user, central)[0].faculty, /Review/);
  legacy.courses.push({ ...legacy.courses[0] });
  assert.throws(() => migrate(legacy, central, "demo"), /duplicate/i);
});
test("empty emails do not collide; matching emails and duplicate codes blocked; feed is review only", () => {
  const { central, user } = sample();
  const row = central.rows.find((x) => x.key === "AHON");
  assert.throws(
    () =>
      add(user, central, {
        ...row,
        key: "ZZZ",
        email: " " + row.email.toUpperCase(),
      }),
    /already/i,
  );
  assert.throws(() => add(user, central, { ...row, email: "" }), /already/i);
  assert.equal(
    add(user, central, { ...row, key: "ZZZ", email: "" }).personal.length,
    user.personal.length + 1,
  );
  assert.equal(
    reviewFeed([{ ...row, key: "" }], central)[0].status,
    "MISSING_INITIAL",
  );
  assert.equal(
    reviewFeed([{ ...row, key: "XYZ" }], central)[0].status,
    "CONFLICT",
  );
  assert.equal(reviewFeed([row], central)[0].status, "UNCHANGED");
  assert.equal(
    reviewFeed([{ kind: "course", key: "PHR207", department: "SOP" }], central)
      .length,
    0,
  );
});
test("used central records alert once; replacement never changes the historical zero or grade", () => {
  const { central } = sample();
  const user = migrate(
    {
      courses: [
        {
          code: "CSE220",
          title: "Data Structures",
          credits: 3,
          department: "CSE",
          catalogOrigin: "global",
        },
      ],
      semesters: [
        {
          id: "s",
          courses: [
            { id: "a", code: "CSE220", grade: "A", creditsOverride: 0 },
          ],
        },
      ],
    },
    central,
    "demo",
  );
  assert.equal(user.personal.length, 0);
  const incoming = lab.publish(central, {
    ...central.rows.find((x) => x.key === "CSE220"),
    credits: 4,
  });
  const next = refresh(user, central, incoming);
  assert.equal(next.alerts.length, 1);
  assert.equal(refresh(next, incoming, incoming).alerts.length, 1);
  assert.equal(history(next, incoming)[0].credits, 0);
  assert.equal(history(next, incoming)[0].grade, "A");
  assert.equal(backup(next).includes("Operating Systems"), false);
  const broken = structuredClone(next);
  broken.semesters[0].courses[0].courseRef = "p:lost";
  assert.throws(() => restore(backup(broken), "demo"), /reference/);
});
test("2k+ shared courses and 1k+ faculty do not scale the compact export or lose filtered entries", () => {
  const { central, user } = sample();
  const rows = [...central.rows];
  for (let i = 0; i < 2050; i++)
    rows.push({
      id: "extra" + i,
      kind: "course",
      key: "CSE" + (1000 + i),
      name: "Topic " + i,
      credits: 3,
      department: "CSE",
    });
  for (let i = 0; i < 1050; i++)
    rows.push({
      id: "extra-f" + i,
      kind: "faculty",
      key: "F" + (1000 + i),
      name: "Example " + i,
      department: "CSE",
    });
  const incoming = { rows, version: 2 };
  const next = refresh(user, central, incoming);
  assert.equal(choices(next, incoming, "faculty").length, 1052);
  assert.ok(choices(next, incoming, "course").some((x) => x.key === "CSE3049"));
  assert.equal(backup(next).length, backup(user).length);
});
test("keep and defer do not alter previous choices; removal requires an unused record", () => {
  const { central, user } = sample();
  const pair = reconcile(user, central).find((x) => x.mine.key === "AHON");
  const later = resolve(user, central, pair.mine.id, "later", pair.shared.id);
  const mine = resolve(later, central, pair.mine.id, "mine", pair.shared.id);
  assert.equal(choices(mine, central, "faculty")[0].id, pair.mine.id);
  const extra = add(mine, central, {
    kind: "faculty",
    key: "HAC",
    name: "Test",
    department: "CSE",
  });
  const removed = resolve(extra, central, extra.personal.at(-1).id, "delete");
  assert.deepEqual(removed.personal, mine.personal);
  assert.throws(() => lab.publish(central, { ...pair.shared, key: "TEST" }));
  assert.throws(
    () =>
      refresh(user, central, {
        version: 2,
        rows: [...central.rows, { ...pair.shared, id: "new", key: "TEST" }],
      }),
    /email/,
  );
});
