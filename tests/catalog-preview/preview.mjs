import {
  sample,
  reconcile,
  choices,
  resolve,
  refresh,
  add,
  history,
  backup,
  restore,
  reviewFeed,
  publish,
} from "../catalog-lab/model.mjs";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let { user, central } = sample();
central.rows.push(
  {
    kind: "department",
    key: "ESS",
    name: "Economics and Social Sciences",
    id: "d3",
  },
  ...[
    ["AFQ", "Afia Qadir", "MPS"],
    ["ALM", "Aminul Mahmud", "ESS"],
    ["FAR", "Farah Rahman", "CSE"],
    ["NZA", "Nazia Alam", "CSE"],
    ["PSD", "Priya Das", "MPS"],
  ].map(([key, name, department]) => ({
    id: "demo:" + key,
    kind: "faculty",
    key,
    name,
    department,
    email: key.toLowerCase() + "@example.org",
  })),
);
user = add(user, central, {
  kind: "faculty",
  key: "TSR",
  name: "Tahsin Rahman",
  department: "CSE",
  email: "tahsin@example.org",
});
let feed = central,
  kind = "faculty",
  view = "student",
  page = 0,
  selected = 0,
  lastCheck = Date.now();
const log = [];
const pending = [
  {
    kind: "faculty",
    name: "Samira Khan",
    key: "",
    department: "CSE",
    email: "samira@example.org",
  },
  {
    ...central.rows.find((r) => r.key === "CSE220"),
    name: "Data Structures and Applications",
    credits: 4,
  },
  {
    kind: "course",
    key: "CSE999",
    name: "Special Topics",
    department: "CSE",
    credits: 3,
  },
  { ...central.rows.find((r) => r.key === "RAN"), name: "Rana A. Ahmed" },
];
const labels = {
  faculty: "Faculty",
  department: "Department",
  course: "Course",
};

const modal = $("sheet"),
  root = document.documentElement,
  tabs = {
    faculty: ["users-round", "Faculties"],
    course: ["book-open", "Courses"],
    department: ["building-2", "Departments"],
  };
const queue = () =>
  reconcile(user, central).filter((p) => !p.decision || p.decision === "later");
const icon = (n) =>
  `<svg class="glyph" aria-hidden="true"><use href="./icons.svg#${n}"/></svg>`;
const btn = (act, text, ic = "", c = "plain", attr = "") =>
  `<button type="button" data-act="${act}" class="${c}" ${attr}>${ic ? icon(ic) : ""}${text}</button>`;
const square = (act, ic, label) =>
  btn(
    act,
    "",
    ic,
    "square",
    `aria-label="${esc(label)}" title="${esc(label)}"`,
  );
const reset = () => {
  page = 0;
  render();
};
const isAdmin = () => ["admin", "log"].includes(view);
let timer, trigger;
function motion() {
  return (
    !root.classList.contains("keyboard") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
function animate(node, frames, duration = 200) {
  if (motion())
    node.animate(frames, {
      duration,
      easing: getComputedStyle(root).getPropertyValue("--ease-out").trim(),
    });
}
function toggleTheme(b) {
  const old = b.firstElementChild;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  b.innerHTML = icon(root.dataset.theme === "dark" ? "sun" : "moon");
  if (!motion()) return;
  const next = b.firstElementChild;
  old.style.position = "absolute";
  b.append(old);
  const soft = { opacity: 0, transform: "scale(.9)", filter: "blur(1px)" },
    sharp = { opacity: 1, transform: "scale(1)", filter: "blur(0)" };
  animate(next, [soft, sharp], 160);
  animate(old, [sharp, soft], 160);
  setTimeout(() => old.remove(), 160);
}
function tell(text, success = true) {
  clearTimeout(timer);
  const message = $("message");
  message.replaceChildren();
  if (success) {
    message.innerHTML = icon("circle-check");
    animate(
      message.firstElementChild,
      [
        { transform: "scale(.92)" },
        { transform: "scale(1.14)" },
        { transform: "scale(1)" },
      ],
      240,
    );
  }
  message.append(document.createTextNode(text));
  timer = setTimeout(() => ($("message").textContent = ""), 3500);
}
function dialog(title, html) {
  const opening = !modal.open;
  if (opening) {
    trigger =
      document.activeElement.closest(".marker")?.querySelector(".flag") ||
      document.activeElement;
    modal.showModal();
  }
  modal.innerHTML = `<div class="spread"><h2 id="heading" tabindex="-1">${title}</h2>${square("close", "x", "Close")}</div>${html}<div role="alert" id="error"></div>`;
  $("heading").focus();
  if (opening && trigger?.matches("button") && motion()) {
    const from = trigger.getBoundingClientRect(),
      to = modal.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2,
      y = from.top + from.height / 2 - to.top - to.height / 2;
    animate(
      modal,
      [
        {
          transform:
            "translate(" + x * 0.12 + "px," + y * 0.12 + "px) scale(.94)",
          opacity: 0,
        },
        { transform: "none", opacity: 1 },
      ],
      220,
    );
  }
}
function finish(text) {
  modal.close();
  render();
  tell(text);
}
modal.addEventListener("close", () => {
  if (trigger?.isConnected) trigger.focus();
  else document.querySelector("h1").focus({ preventScroll: true });
});

const badge = (p) =>
  p.status === "match"
    ? '<span class="amber">' + icon("link-2") + "</span>"
    : '<span class="red">' + icon("triangle-alert") + "</span>";
const rowButton = (act, ic, title, sub, attr = "") =>
  btn(
    act,
    `${ic}<span class="grow"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${icon("chevron-right")}`,
    "",
    "lineItem",
    attr,
  );
const count = () => queue().length + user.alerts.length;
function render() {
  const admin = isAdmin();
  root.classList.toggle("staff", admin);
  $("student-css").media = admin ? "not all" : "all";
  $("admin-css").media = admin ? "all" : "not all";
  $("top").innerHTML = `<div class="wrap mast">
 <div class="${admin ? "admin-brand" : "brand"}"><span class="${admin ? "admin-" : ""}brand-mark">CS</span><span><strong>BRACU Course Tracker</strong><small>Phase 2.5 preview · Sample data</small></span></div>
 <nav aria-label="Preview views">${[
   ["student", "Student", "graduation-cap"],
   ["admin", "Admin", "shield-check"],
   ["backup", "Backup", "database"],
 ]
   .map(([id, text, ic]) =>
     btn(
       id,
       text,
       ic,
       "navbtn",
       `aria-pressed="${id === "admin" ? admin : view === id}"`,
     ),
   )
   .join("")}</nav>
 <div class="tools">${!admin ? btn("notices", count() ? `<span class="bubble">${count()}</span>` : "", "bell", "square", `aria-label="Notifications (${count()})"`) : ""}${square("theme", root.dataset.theme === "dark" ? "sun" : "moon", "Toggle theme")}</div></div>`;
  $("workspace").className = "wrap";
  if (!admin) notices();
  if (view === "student") student();
  else if (admin) dashboard();
  else backups();
}
const options = (values) =>
  values.map((v) => `<option>${esc(v)}</option>`).join("");
const search = (hint) =>
  `<label class="find">${icon("search")}<input type="search" id="search" aria-label="Search" placeholder="${hint}"></label>`;
const departments = () =>
  choices(user, central, "department").map((r) => r.key);
const activity = () =>
  queue()
    .map((p) =>
      rowButton(
        "review:" + user.personal.indexOf(p.mine),
        badge(p),
        p.mine.key +
          " · " +
          (p.status === "match" ? "Central match" : "Details differ"),
        p.decision === "later" ? "Review later" : p.mine.name,
      ),
    )
    .join("") || "<p>No records need review.</p>";
function student() {
  $("workspace").innerHTML =
    `<div class="spread headline"><h1 tabindex="-1">My catalog</h1>${btn("new", "Add " + labels[kind].toLowerCase(), "plus", "primary-btn")}</div>
 <div class="layout"><section class="paper">
 <div class="switches">${Object.entries(tabs)
   .map(([id, [ic, label]]) =>
     btn("kind:" + id, label, ic, "tabkey", `aria-pressed="${id === kind}"`),
   )
   .join("")}</div>
 <div class="filters">${search(kind === "faculty" ? "Initial, name or email" : "Search code or name")}<select id="source" aria-label="Source">${options(["All sources", "My entries", "Central catalog", "Archived"])}</select>${kind === "department" ? "" : `<select aria-label="Department" id="dept">${options(["All departments", ...departments()])}</select>`}</div>
 <div id="rows"></div>
 </section>
 <aside><section class="paper pad"><div class="spread"><h2>Needs review</h2><strong class="num">${queue().length}</strong></div>${activity()}</section>
 <section class="paper pad"><h2>Semester history</h2>${history(user, central)
   .map(
     (a, i) =>
       `<div class="attempt"><small>${esc(a.semester)}</small><div class="spread"><b>${esc(a.code)}</b><strong class="grade">${esc(a.grade)}</strong></div>${esc(a.title)}<p>${esc(a.credits ?? "Unknown")} credits · ${esc(a.faculty)} ${a.faculty.includes("Archived") ? square("past:" + i, "info", "Review archived assignment") : ""}</p></div>`,
   )
   .join("")}</section>
 <label class="future">New semester selection<select id="future" aria-label="New semester selection"><option value="">Select a ${labels[kind].toLowerCase()}</option>${choices(
   user,
   central,
   kind,
 )
   .map(
     (r) =>
       `<option value="${esc(r.id)}">${esc(r.key + " · " + r.name)}</option>`,
   )
   .join(
     "",
   )}</select><small id="choice">Preview only. Past semesters won’t change.</small></label>
  <div class="spread sync">Central v${central.version} ${btn("sync", feed.version !== central.version ? "Update available" : "Check for updates", "refresh-cw", "link")}</div></aside></div>`;
  $("future").onchange = (e) => {
    const r = choices(user, central, kind).find((x) => x.id === e.target.value);
    $("choice").textContent = r
      ? (user.personal.includes(r) ? "Personal" : "Central") + " · " + r.name
      : "Preview only. Past semesters won’t change.";
  };
  for (const id of ["search", "source", "dept"])
    $(id)?.addEventListener("input", () => {
      page = 0;
      list();
    });
  list();
}

function marker(i, p) {
  const warning = (p && !p.decision) || p?.decision === "later";
  return `<span class="marker">${btn("tip", `<i class="dot"></i>${warning ? badge(p) : ""}`, "", "flag", `aria-label="Added by me${warning ? ", review changes" : ""}" aria-expanded="false"`)}
 <span class="hint" hidden>Added by me${warning ? `<small>${p.status === "match" ? "Matches the central catalog" : "Central details differ"}</small>${btn("review:" + i, "Review changes", "arrow-right", "link")}` : ""}</span></span>`;
}
function list() {
  const s = $("source").selectedIndex,
    q = $("search").value.trim().toLowerCase(),
    d = $("dept");
  const rows = [...central.rows, ...user.personal]
    .filter(
      (r) =>
        r.kind === kind &&
        (s === 3
          ? r.archived
          : !r.archived &&
            (s === 0 ||
              (s === 1 ? user.personal : central.rows).includes(r))) &&
        (!d?.selectedIndex || r.department === d.value) &&
        [r.name, r.key, r.email].some((x) => x?.toLowerCase().includes(q)),
    )
    .sort((a, b) => a.key.localeCompare(b.key, "en"));
  const pairs = reconcile(user, central);
  const slice = rows.slice(page * 8, page * 8 + 8);
  $("rows").innerHTML =
    `<div class="columns headrow"><span>${kind === "faculty" ? "Initial" : "Code"}</span><span>${labels[kind]}</span><span>${kind !== "department" ? "Department" : ""}</span></div>${
      slice
        .map((r) => {
          const i = user.personal.indexOf(r);
          return `<div class="columns entry"><b class="code">${esc(r.key)}</b><div class="person"><div class="name"><b>${esc(r.name)}</b>${
            i >= 0
              ? marker(
                  i,
                  pairs.find((p) => p.mine === r),
                )
              : ""
          }</div><small>${esc(r.email || (r.credits != null ? r.credits + " credits" : ""))}</small></div><span class="department">${esc(r.department)}</span>${i >= 0 ? square("manage:" + i, "ellipsis", "Manage " + r.key) : ""}</div>`;
        })
        .join("") ||
      `<div class="empty">No results. ${btn("clear", "Clear filters", "", "link")}</div>`
    }
 <div class="spread paging"><span role="status">${rows.length ? page * 8 + 1 : 0}–${page * 8 + slice.length} of ${rows.length}</span>${rows.length > 8 ? `<div>${btn("prev", "", "chevron-left", "square", 'aria-label="Previous page" ' + (!page ? "disabled" : ""))}${btn("next", "", "chevron-right", "square", 'aria-label="Next page" ' + ((page + 1) * 8 >= rows.length ? "disabled" : ""))}</div>` : ""}</div>`;
}

const actions = (html) => `<div class="actions">${html}</div>`;
const cancel = btn("close", "Cancel", "", "ghost-btn");
function compare(a, b, left = "Personal", right = "Central") {
  const fields = {
    key: b.kind === "faculty" ? "Initial" : "Code",
    name: "Name",
    department: "Department",
    email: "Email",
    credits: "Credits",
  };
  return `<table class="compare"><thead><tr><th>Field</th><th>${left}</th><th>${right}</th></tr></thead><tbody>${Object.entries(
    fields,
  )
    .filter(([k]) => a?.[k] != null || b[k] != null)
    .map(
      ([k, label]) =>
        `<tr class="${a && a[k] !== b[k] ? "changed" : ""}"><th>${label}</th><td>${esc(a?.[k] ?? "—")}</td><td>${esc(b[k] || (b[k] === 0 ? 0 : "Missing"))}</td></tr>`,
    )
    .join("")}</tbody></table>`;
}
function review(i) {
  const pairs = reconcile(user, central).filter(
    (p) => p.mine === user.personal[i],
  );
  const p = pairs[0];
  if (!p) return;
  dialog(
    "Review " + labels[p.mine.kind].toLowerCase(),
    `<p>${p.split ? "Multiple records match. Check the initial and email before continuing." : p.status === "match" ? "Your entry matches the central catalog." : "Your entry differs from the central catalog."}</p>
 ${pairs.map((pair) => compare(pair.mine, pair.shared)).join("")}
 <p>Using Central archives your copy for future selections. Past semesters stay as recorded.</p>
 ${actions(btn("later:" + i, "Review later", "", "plain") + (p.split ? "" : btn("mine:" + i, "Keep mine", "", "ghost-btn") + btn("central:" + i, "Use Central", "check", "primary-btn")))}`,
  );
}
function manage(i) {
  const r = user.personal[i],
    pair = reconcile(user, central).find((p) => p.mine === r);
  dialog(
    esc(r.key) + " · " + esc(r.name),
    `<p>${esc([r.department, r.email, r.credits != null ? r.credits + " credits" : null].filter(Boolean).join(" · "))}</p>${
      r.archived
        ? "<p>Archived. Previous assignments are preserved.</p>"
        : (pair
            ? rowButton(
                "review:" + i,
                icon("replace"),
                "Compare with Central",
                "Choose which version to use next",
              )
            : "") +
          rowButton(
            "confirm:" + i,
            icon("archive"),
            "Archive",
            "Hide from future selections. Keep history.",
          ) +
          rowButton(
            "remove:" + i,
            icon("trash-2"),
            "Remove",
            "Only available for unused records.",
          )
    }`,
  );
}
function past(i) {
  const a = user.semesters.flatMap((s) => s.courses)[i];
  const faculty = central.rows
    .filter((r) => r.kind === "faculty")
    .sort((a, b) => a.key.localeCompare(b.key));
  dialog(
    "Replace archived faculty",
    `<p>${esc(a.code)} · ${esc(a.snapshot.facultyInitial)} is archived. Only this past assignment will change. Grades and credits stay the same.</p>
 <form id="pastForm"><label>Central faculty<select name="faculty" required><option value="">Choose a faculty</option>${faculty.map((r) => `<option value="${esc(r.id)}">${esc(r.key + " · " + r.name)}</option>`).join("")}</select></label>${actions(cancel + '<button class="primary-btn">Confirm replacement</button>')}</form>`,
  );
  $("pastForm").onsubmit = (e) => {
    e.preventDefault();
    const r = faculty.find((r) => r.id === e.target.elements.faculty.value);
    a.facultyId = a.facultyRef = r.id;
    a.snapshot.facultyInitial = r.key;
    a.snapshot.facultyName = r.name;
    user.revision++;
    finish("Assignment updated.");
  };
}
function create() {
  const faculty = kind === "faculty";
  dialog(
    "Add " + labels[kind].toLowerCase(),
    `<p>Only you will see this personal entry.</p>
 <form id="addForm">
 <label>${faculty ? "Initial" : "Code"}<input name="key" required maxlength="18" pattern="[a-zA-Z0-9]+" autocomplete="off"></label>
 <label>Name<input name="name" required maxlength="120"></label>
 ${kind !== "department" ? `<label>Department<select name="department">${options(departments())}</select></label>` : ""}
 ${faculty ? '<label>Email (optional)<input type="email" name="email" maxlength="140"></label>' : kind === "course" ? '<label>Credits<input name="credits" type="number" min="0" max="20" step="0.5" required></label>' : ""}
 <div id="collision" role="status"></div>
 ${actions(cancel + '<button class="primary-btn">Save entry</button>')}</form>`,
  );
  const form = $("addForm");
  form.oninput = () => {
    const f = form.elements;
    const matches = [...central.rows, ...user.personal].filter(
      (r) =>
        !r.archived &&
        r.kind === kind &&
        (r.key === f.key.value.trim().toUpperCase() ||
          (r.email &&
            r.email.toLowerCase() === f.email?.value.trim().toLowerCase())),
    );
    form.querySelector(".primary-btn").disabled = !!matches.length;
    $("collision").innerHTML = matches.length
      ? "Already in your catalog: " +
        matches
          .map((r) =>
            rowButton(
              "existing:" + encodeURIComponent(r.key),
              icon("search"),
              r.key + " · " + r.name,
              [r.department, r.email].filter(Boolean).join(" · "),
            ),
          )
          .join("")
      : "";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const row = { kind, ...Object.fromEntries(new FormData(form)) };
    if (kind === "course") row.credits = Number(row.credits);
    try {
      user = add(user, central, row);
      page = 0;
      finish("Personal entry added.");
      find(row.key.toUpperCase());
    } catch (e) {
      $("error").textContent = e.message;
    }
  };
}
function find(key) {
  $("search").value = key;
  page = 0;
  list();
}

function notices() {
  const bell = document.querySelector('[data-act="notices"]');
  bell.setAttribute("popovertarget", "notifications");
  const panel = document.createElement("section");
  panel.id = "notifications";
  panel.setAttribute("popover", "auto");
  panel.setAttribute("aria-label", "Notifications");
  panel.innerHTML =
    "<h2>Notifications</h2>" +
    activity() +
    user.alerts
      .map(
        (a) => `<p>${esc(a.key)}: ${esc(a.previous)} → ${esc(a.current)}</p>`,
      )
      .join("") +
    (user.alerts.length ? btn("read", "Mark updates read", "", "link") : "");
  bell.after(panel);
}
function sync(manual) {
  if (
    view !== "student" ||
    modal.open ||
    $("notifications")?.matches(":popover-open")
  )
    return;
  lastCheck = Date.now();
  if (central.version === feed.version) {
    if (manual) tell("Your catalog is up to date.");
    return;
  }
  const q = $("search").value,
    s = $("source").selectedIndex,
    d = $("dept")?.value;
  user = refresh(user, central, feed);
  central = feed;
  page = 0;
  render();
  $("source").selectedIndex = s;
  if (d) $("dept").value = d;
  find(q);
  tell("Central catalog updated.");
}
function dashboard() {
  $("workspace").innerHTML =
    `<div class="spread headline"><h1 tabindex="-1">Catalog sync</h1><span class="muted">Simulated feed · v${feed.version}</span></div>
 <section class="paper">
 <div class="switches">${btn("admin", "Pending review (" + pending.length + ")", "inbox", "tabkey", `aria-pressed="${view === "admin"}"`)}${btn("log", "Sync history", "history", "tabkey", `aria-pressed="${view === "log"}"`)}</div>
 ${view === "log" ? `<div class="pad">${log.map((entry) => `<details><summary>${esc(entry.title)}</summary>${compare(entry.before, entry.row, "Before", "Proposed")}</details>`).join("") || "<p>No decisions yet. Review a pending entry to see its history here.</p>"}</div>` : `<div class="split"><div class="inbox">${search("Search pending records")}<div id="queue"></div></div><section class="detail" id="detail"></section></div>`}</section>`;
  if (view === "admin") {
    $("search").oninput = drawQueue;
    drawQueue();
  }
}

const deferred = new Set();
function drawQueue() {
  const q = $("search").value.toLowerCase().trim();
  const entries = reviewFeed(pending, feed).filter(({ row: r }) =>
    [r.name, r.key, r.department, r.email].some((x) =>
      x?.toLowerCase().includes(q),
    ),
  );
  if (!entries.some((p) => p.row === pending[selected]))
    selected = pending.indexOf(entries[0]?.row);
  $("queue").innerHTML =
    entries
      .map(({ row: r, status }) => {
        const i = pending.indexOf(r);
        return rowButton(
          "pick:" + i,
          icon(tabs[r.kind][0]),
          r.key || r.name,
          deferred.has(r)
            ? "Deferred"
            : status === "MISSING_INITIAL"
              ? "Missing initial"
              : status === "NEW"
                ? "New " + r.kind
                : "Update · " + r.name,
          `aria-pressed="${i === selected}"`,
        );
      })
      .join("") || "<p>No pending entries found.</p>";
  const current = entries.find((e) => e.row === pending[selected]);
  if (!current) {
    $("detail").innerHTML =
      "<h2>Nothing to review</h2><p>Check your search or open Sync history.</p>";
    return;
  }
  const { row, existing } = current;
  $("detail").innerHTML =
    `<h2>${esc(row.name)}</h2><p>${existing ? "Update" : "New entry"} · ${labels[row.kind]} · ${esc(row.department)}</p>
 ${compare(existing, row, "Current", "Proposed")}
 ${!row.key ? '<label class="initial">Missing faculty initial<input id="initial" placeholder="Enter initial" maxlength="12"></label>' : row.credits !== existing?.credits && existing ? '<p class="amber">Credits change for future selections only.</p>' : ""}
 <div id="problem" role="alert"></div>
 ${actions(btn("reject", "Reject", "x", "danger-btn") + btn("defer", "Review later", "clock-3", "ghost-btn") + btn("approve", "Approve locally", "check", "primary-btn"))}`;
}

function decide(action) {
  const item = pending[selected],
    row = { ...item };
  const before = feed.rows.find(
    (r) => r.kind === row.kind && r.key === row.key,
  );
  if (action === "approve") {
    if (!row.key) {
      row.key = $("initial").value.trim().toUpperCase();
      if (!/^[A-Z]{1,12}$/.test(row.key))
        throw Error("Enter a faculty initial using letters.");
      if (feed.rows.some((r) => r.kind === "faculty" && r.key === row.key))
        throw Error("Initial already in use. Check the existing faculty.");
    }
    feed = publish(feed, row);
  }
  const verb = { approve: "Approved", reject: "Rejected", defer: "Deferred" }[
    action
  ];
  log.unshift({
    title: [
      row.key || row.name,
      verb,
      "v" + feed.version,
      new Date().toLocaleTimeString(),
    ].join(" · "),
    row,
    before,
  });
  pending.splice(selected, 1);
  if (action === "defer") {
    deferred.add(item);
    pending.push(item);
  }
  const query = $("search").value;
  selected = Math.min(selected, pending.length - 1);
  render();
  $("search").value = query;
  drawQueue();
  (
    document.querySelector('#queue [aria-pressed="true"]') || $("search")
  ).focus();
  tell(verb + " locally.");
}
function backups() {
  const content = backup(user);
  $("workspace").innerHTML =
    `<div class="headline"><h1 tabindex="-1">Backup &amp; restore</h1></div>
 <section class="paper pad backup">
 <h2>Download a compact backup</h2><p>Includes your personal entries, semester history and review decisions. The central catalog stays separate.</p>
 <div class="summary">${icon("file-json")}<span>catalog-demo.json<small>${user.personal.length} personal entries · ${(new Blob([content]).size / 1024).toFixed(1)} KB</small></span></div>
 ${btn("download", "Download backup", "download", "primary-btn")}
 <hr><h2>Restore a backup</h2><p>Use a demo JSON file from this preview only. Check the summary before replacing the current sample.</p>
 <label>Demo backup (max 2 MiB)<input type="file" id="file" accept=".json,application/json"></label>
 <div role="alert" id="problem"></div>
 </section>`;
  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 2097152) throw Error("Backup too large.");
      const content = await file.text();
      if (!e.target.isConnected || e.target.files[0] !== file) return;
      const next = restore(content, user.owner);
      if (next.version > central.version)
        throw Error("This backup requires a newer demo catalog.");
      for (const r of next.personal) {
        if (
          !["key", "name", "email", "department"].every(
            (k) => r[k] == null || typeof r[k] === "string",
          ) ||
          !/^p:[\w-]+$/.test(r.id)
        )
          throw Error("Invalid entry.");
      }
      reconcile(next, central);
      history(next, central);
      choices(next, central, "faculty");
      if (next.alerts.some((a) => !a) || next.decisions.some((d) => !d))
        throw Error("Invalid review data.");
      const restored = refresh(
        next,
        { ...central, version: next.version },
        central,
      );
      backup(restored);
      dialog(
        "Restore demo backup?",
        `<p>Replace this session with ${next.personal.length} personal entries and ${next.semesters.length} semesters? Changes since the export will be lost.</p>${actions(cancel + '<button id="restore" class="primary-btn">Restore backup</button>')}`,
      );
      $("restore").onclick = () => {
        user = restored;
        finish("Demo backup restored.");
      };
    } catch (err) {
      $("problem").textContent =
        "Cannot restore this file. Choose a valid demo backup.";
    }
    e.target.value = "";
  };
}
function download() {
  const a = document.createElement("a");
  a.download = "catalog-demo.json";
  a.href = URL.createObjectURL(
    new Blob([backup(user)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function toggleTip(anchor) {
  for (const el of document.querySelectorAll(".marker")) {
    const open = anchor === el,
      hint = el.querySelector(".hint");
    hint.hidden = !open;
    el.querySelector("button").setAttribute("aria-expanded", String(open));
    if (open) {
      const box = el.getBoundingClientRect();
      hint.classList.toggle(
        "above",
        box.bottom + hint.offsetHeight > innerHeight &&
          box.top > hint.offsetHeight,
      );
      hint.style.left =
        Math.min(
          innerWidth - hint.offsetWidth - 12,
          Math.max(12, box.left - hint.offsetWidth / 2),
        ) -
        box.left +
        "px";
    }
  }
}
document.addEventListener("pointerover", (e) => {
  if (
    e.pointerType === "mouse" &&
    !modal.open &&
    !document.activeElement.closest(".marker")
  )
    toggleTip(e.target.closest(".marker"));
});
document.addEventListener("focusin", (e) =>
  toggleTip(e.target.closest(".marker")),
);
document.addEventListener("keydown", (e) => {
  root.classList.add("keyboard");
  if (e.key === "Escape") toggleTip(null);
  if (!["ArrowUp", "ArrowDown"].includes(e.key) || !e.target.closest("#queue"))
    return;
  e.preventDefault();
  const next =
    e.key === "ArrowDown"
      ? e.target.nextElementSibling
      : e.target.previousElementSibling;
  next?.focus();
  next?.click();
});
document.addEventListener("pointerdown", (e) => {
  root.classList.remove("keyboard");
  if (!e.target.closest(".marker")) toggleTip(null);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const [act, val] = b.dataset.act.split(":"),
    i = Number(val);
  try {
    switch (act) {
      case "theme":
        return toggleTheme(b);
      case "tip":
        return toggleTip(b.closest(".marker"));
      case "notices":
        return;
      case "close":
        return modal.close();
      case "new":
        return create();
      case "past":
        return past(i);
      case "existing":
        modal.close();
        return find(decodeURIComponent(val));
      case "download":
        return download();
      case "review":
        if (b.closest("#notifications")) {
          $("notifications").hidePopover();
          document.querySelector('[data-act="notices"]').focus();
        }
        return review(i);
      case "manage":
        return manage(i);
      case "confirm":
      case "remove": {
        const remove = act === "remove";
        return dialog(
          (remove ? "Remove " : "Archive ") + esc(user.personal[i].key) + "?",
          `<p>${remove ? "This permanently removes an unused personal entry." : "Your semester history stays intact. This entry will no longer appear in selections."}</p>${actions(cancel + btn((remove ? "delete:" : "archive:") + i, remove ? "Remove" : "Archive", "", "danger-btn"))}`,
        );
      }
      case "archive":
      case "delete":
      case "later":
      case "mine":
      case "central": {
        const row = user.personal[i],
          pair = reconcile(user, central).find((p) => p.mine === row);
        user = resolve(user, central, row.id, act, pair?.shared.id);
        page = 0;
        return finish(
          {
            archive: "Entry archived.",
            delete: "Unused entry removed.",
            later: "Kept in notifications.",
            mine: "Personal entry kept.",
            central: "Central selected. History preserved.",
          }[act],
        );
      }
      case "read":
        user.alerts = [];
        return finish("Updates marked read.");
      case "pick":
        selected = i;
        drawQueue();
        document
          .querySelector("#queue [aria-pressed=true]")
          ?.focus({ preventScroll: true });
        return;
      case "approve":
      case "reject":
      case "defer":
        return decide(act);
      case "sync":
        return sync(true);
      case "prev":
      case "next":
        page += act === "prev" ? -1 : 1;
        list();
        return;
      case "kind":
        kind = val;
        break;
      case "clear":
        break;
      default:
        view = act;
    }
    reset();
    const target = document.querySelector(
      '[data-act="' + b.dataset.act + '"].' + b.classList[0],
    );
    if (target) target.focus({ preventScroll: true });
  } catch (error) {
    const dest = modal.open ? $("error") : $("problem");
    if (dest) dest.textContent = error.message;
    else tell(error.message, false);
  }
});
function due() {
  if (!document.hidden && Date.now() - lastCheck >= 30000) sync(false);
}
setInterval(due, 30000);
document.addEventListener("visibilitychange", due);
root.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches
  ? "dark"
  : "light";
render();
