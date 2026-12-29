(function expose(root, factory) {
  if (typeof module === "object" && module.exports)
    module.exports = factory(require("./catalog.js"));
  else root.BracuCatalogSync = factory(root.BracuCatalog);
})(globalThis, function buildCatalogSync(catalog) {
  "use strict";
  // Central and owner-scoped data never share a persistence container here.
  const collections = ["departments", "courses", "faculties"];
  const norm = catalog.normalizeCatalogKey;
  const text = (value) =>
    String(value ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  function identifiers(kind, row) {
    const key = norm(kind, row);
    if (!key) throw Error("Missing catalog key");
    const ids = ["key:" + key];
    if (kind === "faculties" && text(row.email))
      ids.push("email:" + text(row.email));
    return ids;
  }
  function comparable(kind, row) {
    const key = norm(kind, row);
    if (kind === "departments") return [key, text(row.name), text(row.color)];
    if (kind === "faculties")
      return [
        key,
        text(row.name),
        text(row.email),
        norm("departments", row.department),
      ];
    const prereqs = (items) =>
      (items ?? []).map((code) => norm("courses", code)).sort();
    return [
      key,
      text(row.title),
      row.credits,
      norm("departments", row.department),
      text(row.category),
      prereqs(row.hardPrerequisites),
      prereqs(row.softPrerequisites),
      row.visibility || "curriculum",
      row.roadmapLevel ?? null,
      row.roadmapOrder ?? null,
      !!row.isRoadmapSlot,
      text(row.sourceNote),
    ];
  }
  function projection(kind, central, personal, decisions, linkedCourses) {
    const index = new Map(),
      names = new Map(),
      seen = new Set(),
      archived = [],
      active = [];
    function collect(map, key, row) {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    }
    function ingest(rows, origin) {
      for (const item of rows) {
        const row = { ...structuredClone(item), origin };
        if (
          typeof row.recordId !== "string" ||
          !row.recordId.trim() ||
          seen.has(row.recordId)
        )
          throw Error("Invalid catalog identity");
        seen.add(row.recordId);
        if (origin === "personal" && row.archived) {
          archived.push(row);
          continue;
        }
        for (const id of identifiers(kind, row)) {
          if (index.get(id)?.some((other) => other.origin === origin))
            throw Error("Duplicate active " + kind);
          collect(index, id, row);
        }
        collect(names, text(row.name ?? row.title), row);
        active.push(row);
      }
    }
    ingest(central, "central");
    ingest(personal, "personal");
    const matches = (row) => [
      ...new Set(identifiers(kind, row).flatMap((id) => index.get(id) ?? [])),
    ];
    const excluded = new Set(),
      reviews = [];
    for (const row of active) {
      if (row.origin !== "personal") continue;
      const others = matches(row).filter((r) => r.origin === "central");
      if (!others.length) continue;
      // A row can hit one person's initial and a different person's email.
      // A one-to-many match in either direction is never auto-resolved.
      const split = others.length !== 1 || matches(others[0]).length !== 2;
      const signature = (r) => [r.recordId, comparable(kind, r)];
      const token = JSON.stringify([
        kind,
        signature(row),
        ...others.map(signature),
      ]);
      const same =
        !split &&
        JSON.stringify(comparable(kind, row)) ===
          JSON.stringify(comparable(kind, others[0]));
      const choice = split ? null : decisions.get(token);
      if (choice !== "central" && choice !== "personal")
        reviews.push({
          token,
          personal: row,
          central: others,
          status: same ? "match" : "conflict",
          split,
        });
      if (choice === "central") excluded.add(row);
      else {
        others.forEach((r) => excluded.add(r));
        if (!same && choice !== "personal") excluded.add(row);
      }
    }
    const list =
      kind === "faculties" ? catalog.sortFacultiesByInitial(active) : active;
    const available = list.filter((row) => !excluded.has(row));
    // A search-only or alternative course enters the semester picker only
    // through an explicit owner reference, never by code coincidence.
    const choices =
      kind === "courses"
        ? available.filter((row) => {
            if (row.origin === "personal") return true;
            if (
              !["curriculum", "search_only", "alternative"].includes(
                row.visibility ?? "curriculum",
              )
            )
              throw Error("Invalid course visibility");
            return (
              !row.visibility ||
              row.visibility === "curriculum" ||
              linkedCourses.has(row.recordId)
            );
          })
        : available;
    const selected = new Map(choices.map((row) => [norm(kind, row), row]));
    return {
      list,
      choices,
      reviews,
      archived,
      exact: (value) => selected.get(norm(kind, value)) ?? null,
      checkAdd(row) {
        const collisions = matches(row);
        if (collisions.length) return { status: "block", rows: collisions };
        const name = text(row.name ?? row.title);
        const suggestions = name && names.get(name);
        return suggestions
          ? { status: "suggest", rows: [...suggestions] }
          : { status: "allow", rows: [] };
      },
    };
  }
  function projectCatalog(central, personal = {}, decisions = new Map()) {
    const result = {};
    const linkedCourses = new Set(personal.linkedCourseIds ?? []);
    for (const kind of collections) {
      if (!Array.isArray(central[kind]))
        throw Error("Incomplete central catalog");
      result[kind] = projection(
        kind,
        central[kind],
        personal[kind] ?? [],
        decisions,
        linkedCourses,
      );
    }
    return result;
  }

  // Pass the previously assigned rows, never guesses from a newer catalog.
  function historyFor(attempt, course, faculty) {
    if (attempt.snapshot) {
      if (
        !Number.isFinite(attempt.creditsOverride) ||
        attempt.creditsOverride < 0
      )
        throw Error("Review historical course credits");
      return structuredClone(attempt);
    }
    if (
      !course?.recordId ||
      !norm("course", course) ||
      norm("course", course) !== norm("course", attempt) ||
      (attempt.courseRecordId && attempt.courseRecordId !== course.recordId)
    )
      throw Error("Review course reference");
    const credits = attempt.creditsOverride ?? course.credits;
    if (!Number.isFinite(credits) || credits < 0)
      throw Error("Review course credits");
    if (
      (faculty && !faculty.recordId) ||
      (attempt.facultyRecordId &&
        attempt.facultyRecordId !== faculty?.recordId) ||
      (attempt.facultyId &&
        attempt.facultyId !== (faculty?.id ?? faculty?.recordId))
    )
      throw Error("Review faculty reference");
    const snapshot = {
      title: course.title,
      department: course.department,
      courseRecordId: course.recordId,
    };
    if (faculty)
      Object.assign(snapshot, {
        facultyInitial: faculty.initial,
        facultyName: faculty.name,
        facultyRecordId: faculty.recordId,
      });
    return { ...attempt, creditsOverride: credits, snapshot };
  }

  function validVersion(value) {
    if (!Number.isSafeInteger(value) || value < 1)
      throw Error("Invalid catalog version");
    return value;
  }
  async function readVersion(client) {
    const { data, error } = await client
      .from("catalog_version")
      .select("version")
      .single();
    if (error) throw Error("Cannot read catalog version");
    return validVersion(data?.version);
  }
  // One instance per dashboard. publish must synchronously swap the complete view;
  // a stale or failed fetch must never write to the tracker.
  function createRefresh({
    client,
    context,
    publish,
    version = () => readVersion(client),
    load = () => catalog.fetchGlobalCatalog(client, { includeRecordIds: true }),
    onError = () => {},
  }) {
    let cache,
      flight,
      stopped = false,
      detach;
    async function check() {
      const { owner, revision, pending } = context();
      if (!owner || pending || stopped) return false;
      const current = () => {
        const now = context();
        return (
          !stopped &&
          !now.pending &&
          now.owner === owner &&
          now.revision === revision
        );
      };
      for (let tries = 0; tries < 3; tries++) {
        const stamp = validVersion(await version());
        if (!current()) return false;
        const previous = cache?.owner === owner ? cache : null;
        if (previous && stamp < previous.stamp)
          throw Error("Catalog version regressed");
        let data = previous?.data;
        if (previous?.stamp !== stamp) {
          data = await load();
          if (!current()) return false;
          const after = validVersion(await version());
          if (!current()) return false;
          if (after !== stamp) continue;
        } else if (previous.revision === revision) return false;
        const { personal, decisions } = context();
        const next = projectCatalog(data, personal, decisions);
        if (!current()) return false;
        publish(next, stamp);
        cache = { data, stamp, owner, revision };
        return true;
      }
      throw Error("Catalog changed during refresh");
    }
    function refresh() {
      if (stopped) return Promise.resolve(false);
      if (!flight)
        flight = check().finally(() => {
          flight = null;
        });
      return flight;
    }
    function start({
      page = globalThis.document,
      interval = 300000,
      clock = globalThis,
    } = {}) {
      if (stopped || detach) throw Error("Refresh already started or stopped");
      if (
        !Number.isInteger(interval) ||
        interval < 1000 ||
        interval > 2147483647
      )
        throw Error("Invalid refresh interval");
      const visible = () => {
        if (!page.hidden) refresh().catch(onError);
      };
      page.addEventListener("visibilitychange", visible);
      const timer = clock.setInterval(visible, interval);
      detach = () => {
        clock.clearInterval(timer);
        page.removeEventListener("visibilitychange", visible);
      };
      visible();
    }
    function stop() {
      stopped = true;
      detach?.();
      detach = null;
      cache = null;
    }
    return Object.freeze({ refresh, start, stop });
  }
  return Object.freeze({
    projectCatalog,
    historyFor,
    readVersion,
    createRefresh,
  });
});
