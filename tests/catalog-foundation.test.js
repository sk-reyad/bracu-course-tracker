const test = require("node:test");
const assert = require("node:assert/strict");
const {
  projectCatalog,
  createRefresh,
  readVersion,
  historyFor,
} = require("../js/catalog-sync.js");
const person = (initial, recordId = initial, email = "") => ({
  initial,
  recordId,
  email,
  name: "Example",
  department: "CSE",
});
const base = {
  departments: [{ id: "CSE", name: "Computing", recordId: "dept" }],
  courses: [
    {
      code: "CSE220",
      title: "Data",
      recordId: "course",
      credits: 3,
      department: "CSE",
    },
  ],
  faculties: [person("AHON", "central", "a@example.org"), person("AAA")],
};
test("personal and central rows remain distinct, with one choice and explicit review", () => {
  const mine = person("AHON", "personal", " A@EXAMPLE.ORG ");
  const local = { faculties: [mine, person("AHO")] };
  const view = projectCatalog(base, local);
  assert.deepEqual(
    view.faculties.list.map((f) => f.initial),
    ["AAA", "AHO", "AHON", "AHON"],
  );
  assert.equal(view.faculties.choices.length, 3);
  assert.equal(view.faculties.exact(" aho ").recordId, "AHO");
  assert.equal(view.faculties.exact("AH"), null);
  assert.equal(view.faculties.exact("AHON").recordId, "personal");
  const [match] = view.faculties.reviews;
  assert.equal(match.status, "match");
  const decisions = new Map([[match.token, "central"]]);
  assert.equal(
    projectCatalog(base, local, decisions).faculties.exact("AHON").recordId,
    "central",
  );
  mine.name = "Someone else";
  const conflict = projectCatalog(base, local, decisions).faculties;
  assert.equal(conflict.exact("AHON"), null);
  assert.equal(conflict.reviews[0].status, "conflict");
  assert.equal(conflict.choices.length, 2);
  assert.equal(view.faculties.exact("AHON").name, "Example");
  assert.equal(mine.origin, undefined);
});
test("new duplicates blocked, name alone suggests, split email/key matches need review", () => {
  const central = {
    ...base,
    faculties: [...base.faculties, person("XYZ", "other", "x@example.org")],
  };
  const f = projectCatalog(central).faculties;
  assert.equal(f.checkAdd(person("ahOn")).status, "block");
  assert.equal(
    f.checkAdd(person("X", "id", " A@example.org ")).status,
    "block",
  );
  assert.equal(f.checkAdd(person("Y")).status, "suggest");
  assert.equal(f.checkAdd({ ...person("Y"), name: "New" }).status, "allow");
  const split = projectCatalog(central, {
    faculties: [person("AHON", "p", "x@example.org")],
  }).faculties;
  assert.equal(split.reviews[0].central.length, 2);
  assert.deepEqual(
    split.choices.map((r) => r.initial),
    ["AAA"],
  );
  assert.throws(
    () => projectCatalog(central, { faculties: [person("AHON", "central")] }),
    /identity/,
  );
  assert.throws(
    () =>
      projectCatalog(central, {
        faculties: [person("X", "1", "x@y.org"), person("Y", "2", "X@Y.ORG")],
      }),
    /Duplicate/,
  );
});
test("a changed catalog never rewrites the original attempt or its previously known credits", () => {
  const attempt = {
    code: "CSE220",
    grade: "A",
    facultyId: "legacy",
    creditsOverride: 0,
  };
  assert.throws(
    () => historyFor(attempt, base.courses[0], base.faculties[0]),
    /faculty/,
  );
  const pinned = historyFor(attempt, base.courses[0], {
    ...base.faculties[0],
    id: "legacy",
  });
  assert.equal(pinned.creditsOverride, 0);
  assert.equal(pinned.snapshot.facultyInitial, "AHON");
  assert.equal(pinned.snapshot.facultyName, "Example");
  assert.equal(pinned.snapshot.email, undefined);
  assert.equal(attempt.snapshot, undefined);
  assert.deepEqual(
    historyFor(pinned, { ...base.courses[0], credits: 4 }, null),
    pinned,
  );
  assert.equal(
    historyFor({ code: "CSE220" }, base.courses[0]).creditsOverride,
    3,
  );
  assert.throws(
    () => historyFor({ code: "CSE999" }, base.courses[0]),
    /course/,
  );
  assert.throws(() => historyFor({ code: "CSE999" }), /course/);
});
test("archive, visibility, prerequisites, department, personal decisions", () => {
  const central = {
    ...base,
    courses: [
      ...base.courses,
      {
        code: "CSE440",
        title: "Robotics",
        recordId: "cs",
        visibility: "search_only",
      },
    ],
  };
  const view = projectCatalog(central, {
    courses: [
      { ...base.courses[0], recordId: "pc", hardPrerequisites: ["CSE111"] },
    ],
    departments: [{ id: "CSE", name: "CS", recordId: "pd" }],
    faculties: [{ ...person("ABC"), archived: true }],
  });
  assert.equal(view.courses.reviews[0].status, "conflict");
  assert.equal(view.courses.list.length, 3);
  assert.equal(view.courses.choices.length, 0);
  assert.equal(view.departments.reviews[0].status, "conflict");
  assert.equal(view.faculties.exact("ABC"), null);
  assert.equal(view.faculties.archived.length, 1);
  assert.equal(view.courses.checkAdd({ code: "cse 440" }).status, "block");
  assert.equal(
    projectCatalog(central, { linkedCourseIds: ["cs"] }).courses.exact("CSE440")
      .recordId,
    "cs",
  );
  assert.throws(
    () => historyFor({ code: "CSE220", snapshot: {} }, base.courses[0]),
    /credits/,
  );
});
test("version gate coalesces refreshes and discards torn, stale and pending reads", async () => {
  let version = 1,
    loads = 0,
    owner = "user1",
    pending = false,
    revision = 0;
  const seen = [];
  const gate = createRefresh({
    context: () => ({ owner, pending, revision }),
    version: async () => version,
    load: async () => {
      loads++;
      if (loads === 1) version++;
      return base;
    },
    publish: (data, v) => seen.push(v),
  });
  await Promise.all(Array.from({ length: 100 }, () => gate.refresh()));
  assert.deepEqual(seen, [2]);
  await gate.refresh();
  assert.equal(loads, 2);
  version++;
  const stale = gate.refresh();
  revision++;
  await stale;
  pending = true;
  await gate.refresh();
  pending = false;
  assert.deepEqual(seen, [2]);
  await gate.refresh();
  assert.deepEqual(seen, [2, 3]);
  const late = gate.refresh();
  owner = "user2";
  await late;
  await gate.refresh();
  assert.deepEqual(seen, [2, 3, 3]);
  gate.stop();
});
test("failed or continuously changing loads never publish partial data; stop cancels", async () => {
  let v = 1,
    n = 0,
    fail = true;
  const gate = createRefresh({
    context: () => ({ owner: "A", revision: 1 }),
    version: async () => v,
    load: async () => {
      if (fail) throw Error("offline");
      v++;
      return base;
    },
    publish: () => n++,
  });
  await assert.rejects(gate.refresh(), /offline/);
  fail = false;
  await assert.rejects(gate.refresh(), /changed/);
  const late = gate.refresh();
  gate.stop();
  await late;
  assert.equal(n, 0);
  await assert.rejects(
    readVersion({
      from: () => ({
        select: () => ({ single: async () => ({ data: null, error: {} }) }),
      }),
    }),
    /version/,
  );
});
test("paged client: 5000 courses and 2000 faculties, stale pages, removals and stable identity", async () => {
  const data = {
    catalog_faculties: Array.from({ length: 2000 }, (_, i) => ({
      initial: "F" + String(i).padStart(4, "0"),
      record_id: "f" + i,
      name: "Person " + i,
      department: "CSE",
    })),
    catalog_departments: [{ id: "CSE", record_id: "d", name: "Computing" }],
    catalog_courses: Array.from({ length: 5000 }, (_, i) => ({
      code: "CS" + (1000 + i),
      record_id: "c" + i,
      title: "Title " + i,
      credits: 3,
      department: "CSE",
      hard_prerequisites: ["CSE111"],
    })),
  };
  let stamp = 1,
    reads = 0,
    partial = false,
    revision = 0;
  const client = {
    from: (table) => ({
      select: (cols, params) => {
        if (table === "catalog_version") {
          assert.equal(cols, "version");
          return { single: async () => ({ data: { version: stamp } }) };
        }
        assert.match(cols, /record_id/);
        assert.doesNotMatch(cols, /created_by|\*/);
        assert.equal(params.count, "exact");
        return {
          order: () => ({
            range: async (start, end) => {
              reads++;
              const rows = data[table];
              return {
                data: partial && start >= 500 ? [] : rows.slice(start, end + 1),
                count: rows.length,
              };
            },
          }),
        };
      },
    }),
  };
  const seen = [];
  const gate = createRefresh({
    client,
    context: () => ({ owner: "test", revision }),
    publish: (view) => seen.push(view),
  });
  await gate.refresh();
  assert.equal(reads, 15);
  const view = seen[0];
  assert.equal(view.faculties.exact("F1999").recordId, "f1999");
  assert.equal(view.courses.exact("CS5999").recordId, "c4999");
  assert.equal(view.courses.choices.length, 5000);
  assert.equal(view.faculties.choices.length, 2000);
  revision++;
  await gate.refresh();
  assert.equal(reads, 15);
  stamp++;
  partial = true;
  await assert.rejects(gate.refresh(), /load/);
  assert.equal(seen.length, 2);
  partial = false;
  data.catalog_faculties.pop();
  data.catalog_faculties[0].initial = "AA";
  data.catalog_courses[0].title = "Changed";
  data.catalog_departments[0].name = "Engineering";
  await gate.refresh();
  assert.equal(seen[2].faculties.exact("F1999"), null);
  assert.equal(seen[2].faculties.exact("AA").recordId, "f0");
  assert.equal(seen[2].departments.exact("CSE").name, "Engineering");
  assert.equal(seen[2].courses.exact("CS1000").title, "Changed");
  assert.equal(view.courses.exact("CS1000").title, "Title 0");
  stamp--;
  await assert.rejects(gate.refresh(), /regressed/);
  stamp = 3;
  delete data.catalog_faculties[0].record_id;
  await assert.rejects(gate.refresh(), /record ID/);
  assert.equal(seen.length, 3);
});
test("boot, hidden tab, interval, foreground, manual and logout lifecycle", async () => {
  const page = new EventTarget();
  let tick,
    checks = 0,
    published = 0,
    error,
    cleared = false;
  const clock = {
    setInterval(fn, ms) {
      assert.equal(ms, 300000);
      tick = fn;
      return 7;
    },
    clearInterval(id) {
      assert.equal(id, 7);
      cleared = true;
    },
  };
  const gate = createRefresh({
    context: () => ({ owner: "u", revision: 1 }),
    version: async () => {
      checks++;
      return 1;
    },
    load: async () => base,
    publish: () => published++,
    onError: (e) => (error = e),
  });
  gate.start({ page, clock });
  await gate.refresh();
  assert.equal(published, 1);
  assert.equal(checks, 2);
  page.hidden = true;
  tick();
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(checks, 2);
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  await gate.refresh();
  tick();
  await gate.refresh();
  assert.equal(checks, 4);
  gate.stop();
  page.dispatchEvent(new Event("visibilitychange"));
  await gate.refresh();
  assert.equal(checks, 4);
  assert.ok(cleared);
  assert.equal(error, undefined);
});
test("retakes, CGPA and credits survive catalog credit changes and removal", () => {
  const vm = require("node:vm");
  const fs = require("node:fs");
  const ctx = vm.createContext({
    DEFAULT_DATA: { program: { requiredCredits: 136 } },
  });
  vm.runInContext(
    fs.readFileSync(require.resolve("../js/gpa.js"), "utf8"),
    ctx,
  );
  const courses = [
    base.courses[0],
    { code: "CSE111", recordId: "course2", credits: 3 },
  ];
  const attempts = [
    { code: "CSE220", id: "1", status: "completed", gradePoint: 2 },
    { code: "CSE111", id: "2", status: "completed", gradePoint: 2 },
    { code: "CSE220", id: "3", status: "completed", gradePoint: 4 },
  ];
  const state = {
    courses,
    semesters: [
      { courses: attempts.slice(0, 2) },
      { courses: attempts.slice(2) },
    ],
  };
  const result = () =>
    ctx.calculateGpaForAttempts(state, ctx.getCountedAttempts(state));
  const before = result();
  assert.equal(before.gpa, 3);
  for (const semester of state.semesters)
    semester.courses = semester.courses.map((a) =>
      historyFor(
        a,
        courses.find((c) => c.code === a.code),
      ),
    );
  state.courses = [{ ...courses[0], credits: 4 }];
  assert.deepEqual(result(), before);
  assert.throws(
    () => historyFor(attempts[0], { ...courses[0], credits: null }),
    /credits/,
  );
});
