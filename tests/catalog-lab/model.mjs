// A simulation, not a persistence adapter. No network, credentials or tracker storage.
const clean = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const key = (value) => clean(value).toUpperCase().replace(/\s/g, "");
const kinds = ["faculty", "course", "department"];
const same = (a, b) =>
  ["key", "name", "department", "email", "credits"].every(
    (f) => clean(a[f]) === clean(b[f]),
  );
const collision = (a, b) =>
  a.kind === b.kind &&
  (key(a.key) === key(b.key) ||
    (a.kind === "faculty" &&
      clean(a.email) &&
      clean(a.email) === clean(b.email)));
const outside = (row) =>
  ["SOP", "PHR"].includes(
    key(row.kind === "department" ? row.key : row.department),
  ) ||
  (row.kind === "course" && /^PHR\d/.test(key(row.key)));
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function validate(row) {
  check(
    kinds.includes(row.kind) && clean(row.name) && key(row.key),
    "Missing record details",
  );
  check(row.kind === "department" || key(row.department), "Missing department");
  check(
    !row.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(row.email)),
    "Invalid email",
  );
  if (row.kind === "course")
    check(
      Number.isFinite(row.credits) && row.credits >= 0 && row.credits <= 20,
      "Invalid credits",
    );
}
function validateCatalog(source) {
  check(
    source.complete !== false &&
      Number.isSafeInteger(source.version) &&
      source.rows?.length,
    "Incomplete catalog",
  );
  const ids = new Set(),
    keys = new Set(),
    emails = new Set();
  for (const row of source.rows) {
    validate(row);
    const code = row.kind + ":" + key(row.key);
    check(
      row.id && !ids.has(row.id) && !keys.has(code) && !outside(row),
      "Duplicate or excluded entry",
    );
    ids.add(row.id);
    keys.add(code);
    if (row.kind === "faculty" && clean(row.email)) {
      check(!emails.has(clean(row.email)), "Duplicate email");
      emails.add(clean(row.email));
    }
  }
  for (const row of source.rows) {
    if (row.kind !== "department")
      check(
        keys.has("department:" + key(row.department)),
        "Unknown department",
      );
  }
}
function personalId() {
  return "p:" + crypto.randomUUID();
}
export function migrate(legacy, central, owner) {
  validateCatalog(central);
  const copy = structuredClone(legacy);
  const {
    courses = [],
    faculties = [],
    departments = [],
    semesters = [],
    ...rest
  } = copy;
  const personal = [],
    refs = new Map();
  for (const [kind, items] of [
    ["course", courses],
    ["faculty", faculties],
    ["department", departments],
  ]) {
    for (const raw of items) {
      const code = key(
        kind === "course"
          ? raw.code
          : kind === "faculty"
            ? raw.initial
            : raw.id,
      );
      const ref = kind + ":" + (kind === "faculty" ? raw.id : code);
      check(
        !refs.has(ref),
        "Duplicate legacy reference; manual review required",
      );
      const row = {
        kind,
        key: code,
        name: raw.name ?? raw.title,
        department: raw.department,
        email: raw.email,
        credits: raw.credits,
      };
      const shared = central.rows.find(
        (x) => x.kind === kind && x.key === code,
      );
      // Retain all uncertain copies, even those with identical labels. Never infer ownership.
      let id = shared?.id;
      if (
        !shared ||
        !["global", "bundled"].includes(raw.catalogOrigin) ||
        raw.catalogOverridden ||
        !same(row, shared)
      ) {
        id = personalId();
        personal.push({ ...row, id, original: raw });
      }
      refs.set(ref, id);
    }
  }
  for (const semester of semesters)
    for (const a of semester.courses) {
      const course =
        courses.find((x) => key(x.code) === key(a.code)) ??
        central.rows.find((x) => x.kind === "course" && x.key === key(a.code));
      const faculty = faculties.find((x) => x.id && x.id === a.facultyId);
      a.courseRef = refs.get("course:" + key(a.code)) ?? course?.id ?? null;
      a.facultyRef = refs.get("faculty:" + a.facultyId) ?? null;
      a.snapshot = {
        title: course?.title ?? course?.name,
        department: course?.department,
        facultyInitial: faculty?.initial,
        facultyName: faculty?.name,
        ...a.snapshot,
      };
      // A current central value cannot establish what an absent legacy course used to cost.
      a.creditsOverride ??= course?.code ? (course.credits ?? null) : null;
    }
  return JSON.parse(
    JSON.stringify({
      format: 2,
      owner,
      revision: 0,
      version: central.version,
      personal,
      semesters,
      rest,
      decisions: [],
      alerts: [],
    }),
  );
}
export function sample() {
  const central = {
    version: 1,
    rows: [
      {
        id: "d1",
        kind: "department",
        key: "CSE",
        name: "Computer Science and Engineering",
      },
      {
        id: "d2",
        kind: "department",
        key: "MPS",
        name: "Mathematics and Physical Sciences",
      },
      {
        id: "f1",
        kind: "faculty",
        key: "AHON",
        name: "Tasinul Islam Ahon",
        email: "ahon@example.org",
        department: "CSE",
      },
      {
        id: "f2",
        kind: "faculty",
        key: "RAN",
        name: "Rana Ahmed",
        email: "rana@example.org",
        department: "CSE",
      },
      {
        id: "c1",
        kind: "course",
        key: "CSE220",
        name: "Data Structures",
        credits: 3,
        department: "CSE",
      },
      {
        id: "c2",
        kind: "course",
        key: "CSE321",
        name: "Operating Systems",
        credits: 3,
        department: "CSE",
      },
    ],
  };
  const user = migrate(
    {
      departments: [{ id: "MPS", name: "Mathematics and Physical Sciences" }],
      faculties: [
        {
          id: "personal1",
          initial: "AHON",
          name: "Tasinul Islam Ahon",
          email: "ahon@example.org",
          department: "CSE",
        },
      ],
      courses: [
        {
          code: "CSE220",
          title: "Data Structures & Algorithms",
          department: "CSE",
          credits: 3,
        },
      ],
      semesters: [
        {
          id: "spring",
          name: "Spring 2026",
          courses: [
            {
              id: "a1",
              code: "CSE220",
              facultyId: "personal1",
              grade: "A",
              status: "completed",
            },
          ],
        },
      ],
    },
    central,
    "demo",
  );
  return { central, user };
}
export function reconcile(user, central) {
  return user.personal
    .filter((x) => !x.archived)
    .flatMap((mine) => {
      const matches = central.rows.filter((shared) => collision(mine, shared));
      return matches.map((shared) => ({
        mine,
        shared,
        status: same(mine, shared) ? "match" : "conflict",
        split: matches.length > 1,
        decision: user.decisions.find(
          (d) =>
            d.id === mine.id &&
            d.shared === shared.id &&
            d.fingerprint === JSON.stringify(shared),
        )?.action,
      }));
    });
}
export function choices(user, central, kind) {
  const own = user.personal.filter((x) => !x.archived && x.kind === kind);
  const active = own.filter(
    (x) => own.filter((y) => collision(x, y)).length === 1,
  );
  return [
    ...active,
    ...central.rows.filter(
      (x) => x.kind === kind && !own.some((y) => collision(x, y)),
    ),
  ].sort((a, b) => key(a.key).localeCompare(key(b.key), "en"));
}
export function add(user, central, row) {
  validate(row);
  check(!outside(row), "Pharmacy excluded");
  const active = [...central.rows, ...user.personal.filter((x) => !x.archived)];
  check(
    !active.some((x) => collision(x, row)),
    "Initial, code or email already in use",
  );
  check(
    row.kind === "department" ||
      active.some(
        (x) => x.kind === "department" && x.key === key(row.department),
      ),
    "Unknown department",
  );
  const item = {
    kind: row.kind,
    id: personalId(),
    key: key(row.key),
    name: row.name.trim(),
  };
  if (row.department) item.department = key(row.department);
  if (row.email) item.email = clean(row.email);
  if (row.kind === "course") item.credits = row.credits;
  return {
    ...user,
    personal: [...user.personal, item],
    revision: user.revision + 1,
  };
}
export function resolve(user, central, id, action, sharedId) {
  const next = structuredClone(user);
  const mine = next.personal.find((x) => x.id === id);
  check(mine && !mine.archived, "Only active personal records may be changed");
  check(
    ["central", "mine", "archive", "delete", "later"].includes(action),
    "Invalid decision",
  );
  if (["central", "mine", "later"].includes(action)) {
    const pair = reconcile(user, central).find(
      (x) => x.mine.id === id && x.shared.id === sharedId,
    );
    check(
      pair && (!pair.split || action === "later"),
      "Conflicting identities require review",
    );
    next.decisions = next.decisions.filter((d) => d.id !== id);
    next.decisions.push({
      id,
      shared: sharedId,
      action,
      version: central.version,
      fingerprint: JSON.stringify(pair.shared),
    });
  }
  if (["archive", "central", "delete"].includes(action)) {
    if (mine.kind === "department")
      check(
        !next.personal.some((x) => !x.archived && x.department === mine.key),
        "Reassign linked entries first",
      );
    if (action === "delete") {
      check(
        !next.semesters.some((s) =>
          s.courses.some(
            (a) =>
              a.courseRef === id ||
              a.facultyRef === id ||
              (mine.kind === "department" &&
                a.snapshot.department === mine.key),
          ),
        ),
        "Record linked to history; archive instead",
      );
      next.personal = next.personal.filter((x) => x.id !== id);
      next.decisions = next.decisions.filter((d) => d.id !== id);
    } else {
      mine.archived = true;
      if (action === "central") mine.replacement = sharedId;
    }
  }
  next.revision++;
  return next;
}
export function history(user, central) {
  return user.semesters.flatMap((s) =>
    s.courses.map((a) => {
      const row = [...user.personal, ...central.rows].find(
        (x) => x.id === a.facultyRef,
      );
      const { facultyInitial, title } = a.snapshot;
      return {
        semester: s.name,
        code: a.code,
        title,
        credits: a.creditsOverride,
        grade: a.grade,
        faculty: facultyInitial
          ? facultyInitial + (row?.archived ? " · Archived" : "")
          : a.facultyId
            ? "Needs Review"
            : "No Faculty",
      };
    }),
  );
}
export function refresh(
  user,
  current,
  incoming,
  { revision = user.revision, pending = false } = {},
) {
  check(
    revision === user.revision && !pending && current.version === user.version,
    "Save or resolve pending changes before refresh",
  );
  validateCatalog(incoming);
  check(incoming.version >= user.version, "Outdated catalog");
  if (incoming.version === user.version) return user;
  const used = new Set(
    user.semesters.flatMap((s) =>
      s.courses.flatMap((a) => [a.facultyRef, a.courseRef]),
    ),
  );
  const next = structuredClone(user);
  for (const row of current.rows) {
    const updated = incoming.rows.find((x) => x.id === row.id);
    if (used.has(row.id) && (!updated || !same(row, updated)))
      next.alerts.push({
        id: row.id,
        version: incoming.version,
        key: row.key,
        previous: row.name,
        current: updated?.name ?? "Unavailable",
        credits: updated?.credits,
      });
  }
  next.version = incoming.version;
  next.revision++;
  return next;
}
export function backup(user) {
  const {
    format,
    owner,
    revision,
    version,
    semesters,
    personal,
    rest,
    decisions,
    alerts,
  } = user;
  const result = JSON.stringify({
    format,
    owner,
    revision,
    version,
    semesters,
    personal,
    rest,
    decisions,
    alerts,
  });
  check(new TextEncoder().encode(result).length <= 2097152, "Backup too large");
  return result;
}
export function restore(content, owner) {
  check(
    new TextEncoder().encode(content).length <= 2097152,
    "Backup too large",
  );
  const user = JSON.parse(content);
  check(
    user.format === 2 &&
      user.owner === owner &&
      owner &&
      Number.isSafeInteger(user.revision) &&
      Number.isSafeInteger(user.version) &&
      Array.isArray(user.personal) &&
      Array.isArray(user.semesters) &&
      Array.isArray(user.decisions) &&
      Array.isArray(user.alerts),
    "Invalid or different owner backup",
  );
  const ids = new Map();
  for (const row of user.personal) {
    check(
      row.id?.startsWith("p:") &&
        !ids.has(row.id) &&
        kinds.includes(row.kind) &&
        row.key &&
        row.name,
      "Invalid or duplicate record",
    );
    ids.set(row.id, row.kind);
  }
  const attempts = new Set();
  for (const s of user.semesters)
    for (const a of s.courses) {
      check(
        a.id &&
          !attempts.has(a.id) &&
          a.code &&
          a.snapshot &&
          (a.creditsOverride === null ||
            (Number.isFinite(a.creditsOverride) && a.creditsOverride >= 0)),
        "Invalid attempt snapshot",
      );
      attempts.add(a.id);
      for (const [ref, kind] of [
        [a.facultyRef, "faculty"],
        [a.courseRef, "course"],
      ])
        check(
          !ref?.startsWith("p:") || ids.get(ref) === kind,
          "Broken personal reference",
        );
    }
  return user;
}
export function reviewFeed(rows, central) {
  return rows
    .filter((row) => !outside(row))
    .map((row) => {
      const existing = central.rows.find(
        (x) => x.kind === row.kind && key(x.key) === key(row.key),
      );
      let status;
      if (row.kind === "faculty" && !key(row.key)) status = "MISSING_INITIAL";
      else if (
        !clean(row.name) ||
        !key(row.key) ||
        (row.kind === "course" && row.credits == null)
      )
        status = "MISSING_DATA";
      else {
        try {
          validate(row);
        } catch {
          status = "INVALID";
        }
        if (
          !status &&
          central.rows.some((x) => x !== existing && collision(x, row))
        )
          status = "CONFLICT";
        if (!status && existing)
          status = same(existing, row) ? "UNCHANGED" : "UPDATED";
        if (!status)
          status = central.rows.some(
            (x) => x.kind === row.kind && clean(x.name) === clean(row.name),
          )
            ? "POSSIBLE_DUPLICATE"
            : "NEW";
      }
      return { row, existing, status };
    });
}
export function publish(central, row) {
  const [result] = reviewFeed([row], central);
  check(
    result && ["UPDATED", "NEW"].includes(result.status),
    "Resolve missing or conflicting fields first",
  );
  const existing = result.existing;
  const rows = existing
    ? central.rows.map((x) => (x === existing ? { ...row, id: x.id } : x))
    : [...central.rows, { ...row, id: "c:" + crypto.randomUUID() }];
  const next = { version: central.version + 1, rows };
  validateCatalog(next);
  return next;
}
