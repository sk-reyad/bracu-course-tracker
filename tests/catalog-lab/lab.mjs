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
} from "./model.mjs";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const titles = {
  student: "My catalog",
  admin: "Catalog sync",
  log: "Sync history",
  backup: "Backup & restore",
};
let { user, central } = sample();
let feed = central,
  tab = "student",
  page = 0,
  selected = 0,
  lastCheck = Date.now();
const modal = $("modal");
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
const info = (row) =>
  [
    row.department,
    row.email,
    row.credits != null ? row.credits + " credits" : null,
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
const button = (action, title, id = "", cls = "") =>
  '<button class="' +
  cls +
  '" data-action="' +
  action +
  '" data-id="' +
  esc(id) +
  '">' +
  esc(title) +
  "</button>";
const pairs = () => reconcile(user, central);
const queue = () =>
  pairs().filter((p) => !p.decision || p.decision === "later");
const compare = (a, b, left = "Personal", right = "Central") =>
  '<div class="compare">' +
  [a, b]
    .map(
      (r, i) =>
        "<div><small>" +
        [left, right][i] +
        "</small><h3>" +
        esc(r?.key || "—") +
        "</h3><p>" +
        esc(r?.name || "Not listed") +
        "</p><p>" +
        (r ? info(r) : "") +
        "</p></div>",
    )
    .join("") +
  "</div>";
function openDialog(title, body) {
  $("problem").textContent = "";
  $("dialogHeading").textContent = title;
  $("body").innerHTML = '<div class="stack">' + body + "</div>";
  if (!modal.open) modal.showModal();
  $("close").focus();
}
function message(text) {
  $("notice").textContent = text;
}
function report(err) {
  if (modal.open) $("problem").textContent = err.message;
  else message(err.message);
}
function checkUpdates() {
  if (modal.open) return;
  lastCheck = Date.now();
  try {
    const next = refresh(user, central, feed);
    if (next === user)
      return message("Up to date · Catalog v" + central.version);
    user = next;
    central = feed;
    render();
    message(
      "Loaded catalog v" +
        central.version +
        " · Saved semester data preserved.",
    );
  } catch (err) {
    report(err);
  }
}
function displayRow(row) {
  const mine = user.personal.includes(row);
  const pair = queue().find((x) => x.mine.id === row.id);
  const marker = mine
    ? '<span class="dot" role="img" aria-label="Added by me" tabindex="0"></span>'
    : "";
  const note =
    pair?.status === "match" ? "Central match found" : "Review needed";
  const flag = pair
    ? '<span class="flag"><button aria-label="' +
      note +
      '" aria-expanded="false" class="' +
      pair.status +
      '">' +
      (pair.status === "match" ? "ⓘ" : "⚠") +
      '</button><span hidden class="popup">' +
      note +
      button("review", "Review changes →", row.id) +
      "</span></span>"
    : "";
  return (
    '<div class="entry"><span class="code">' +
    esc(row.key) +
    '</span><div><div class="name"><strong>' +
    esc(row.name) +
    "</strong>" +
    marker +
    flag +
    "</div><small>" +
    [labels[row.kind], row.archived ? "Archived" : info(row)]
      .filter(Boolean)
      .join(" · ") +
    '</small></div><div class="tools">' +
    (mine && !row.archived ? button("review", "Manage", row.id) : "") +
    "</div></div>"
  );
}
function student() {
  const filter = $("source").value;
  const query = $("search").value.toLowerCase().trim();
  const rows = [...central.rows, ...user.personal]
    .filter((r) => {
      if (filter === "archived" ? !r.archived : r.archived) return false;
      if (
        (filter === "mine" && !user.personal.includes(r)) ||
        (filter === "central" && user.personal.includes(r))
      )
        return false;
      return (
        (!$("kind").value || r.kind === $("kind").value) &&
        [r.key, r.name, r.email, r.department]
          .join(" ")
          .toLowerCase()
          .includes(query)
      );
    })
    .sort((a, b) => a.key.localeCompare(b.key, "en"));
  const options = choices(user, central, "faculty")
    .map(
      (x) =>
        '<option value="' +
        esc(x.id) +
        '">' +
        esc(x.key + " — " + x.name) +
        "</option>",
    )
    .join("");
  const prior = history(user, central)
    .map(
      (a) =>
        "<div><small>" +
        esc(a.semester) +
        "</small><h3>" +
        esc(
          a.code + " · " + (a.credits ?? "Unknown") + " credits · " + a.grade,
        ) +
        "</h3><p>" +
        esc(a.title) +
        "</p><p>" +
        esc(a.faculty) +
        "</p></div>",
    )
    .join("");
  return (
    '<div class="split"><section class="panel"><h2>Directory · ' +
    rows.length +
    "</h2>" +
    (rows
      .slice(page * 10, page * 10 + 10)
      .map(displayRow)
      .join("") || "<p>No matching entries.</p>") +
    '<div class="tools">' +
    (page ? button("back", "Previous") : "") +
    ((page + 1) * 10 < rows.length ? button("next", "Next") : "") +
    "</div></section>" +
    '<aside><section class="panel stack"><h2>New selection</h2><label>Faculty preview<select>' +
    options +
    "</select></label><p>One active choice per initial. Archived entries stay in your history.</p></section>" +
    '<section class="panel stack"><h2>Semester history</h2>' +
    prior +
    "</section></aside></div>"
  );
}
function admin() {
  const items = reviewFeed(pending, feed);
  const current = items[selected];
  return (
    '<div class="split admin"><section class="panel stack"><h2>Pending review · ' +
    items.length +
    "</h2><p>Sample feed · Manual approval only</p>" +
    (items
      .map(
        ({ row, status }, i) =>
          '<div class="entry"><span class="code">' +
          esc(row.key || "—") +
          "</span><div>" +
          esc(row.name) +
          "<br><small>" +
          esc(status.replaceAll("_", " ")) +
          '</small></div><div class="tools">' +
          button("inspect", "Inspect", i, i === selected ? "primary" : "") +
          "</div></div>",
      )
      .join("") || "<p>Queue clear.</p>") +
    '</section><section id="proposal" tabindex="-1" class="panel stack"><h2>Review proposal</h2>' +
    (current
      ? compare(current.existing, current.row, "Current", "Proposed") +
        (!current.row.key
          ? '<label>Faculty initial<input required id="initial" maxlength="10" autocomplete="off"></label>'
          : "") +
        '<div class="tools">' +
        button("reject", "Reject") +
        button("defer", "Later") +
        button("approve", "Approve locally", "", "primary") +
        "</div>"
      : "<p>No pending proposals.</p>") +
    "<p>Source: local test fixture. No external publication.</p></section></div>"
  );
}
function render() {
  document
    .querySelectorAll("[data-tab]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", String(el.dataset.tab === tab)),
    );
  $("filters").hidden = tab !== "student";
  $("title").textContent = titles[tab];
  $("notifications").textContent =
    "Notifications · " + (queue().length + user.alerts.length);
  $("view").innerHTML =
    tab === "student"
      ? student()
      : tab === "admin"
        ? admin()
        : tab === "log"
          ? '<section class="panel stack"><h2>Review activity · v' +
            feed.version +
            "</h2>" +
            (log
              .map(
                (event) =>
                  "<div><strong>" +
                  esc(event.action + " · " + event.row.key) +
                  "</strong><p>" +
                  esc(event.time) +
                  "</p>" +
                  compare(event.previous, event.row, "Before", "Proposed") +
                  "</div>",
              )
              .join("") || "<p>No decisions this session.</p>") +
            "</section>"
          : '<section class="panel stack"><h2>Personal backup</h2><p>Only demo data · ' +
            new TextEncoder().encode(backup(user)).length +
            ' bytes. Shared directory omitted. Keep a copy before replacing any personal entry.</p><div class="tools">' +
            button("export", "Export JSON", "", "primary") +
            '<label>Restore demo export<input type="file" id="file" accept=".json"></label></div></section>';
}
function manage(id) {
  const row = user.personal.find((x) => x.id === id);
  const match = pairs().find((p) => p.mine.id === id);
  if (!row || row.archived) throw Error("No longer active");
  openDialog(
    "Review " + labels[row.kind].toLowerCase(),
    compare(row, match?.shared) +
      '<p>Only future selections change. Archived entries stay in previous semesters.</p><div class="tools">' +
      (match && !match.split
        ? button("later", "Review later", id) +
          button("mine", "Keep mine", id) +
          button("central", "Use Central", id, "primary")
        : "") +
      button("archive", "Archive", id) +
      button("delete", "Remove", id, "conflict") +
      "</div>",
  );
}
function decide(action) {
  const row = { ...pending[selected] };
  if ($("initial")) row.key = $("initial").value.trim().toUpperCase();
  const previous = feed.rows.find(
    (x) => x.kind === row.kind && x.key === row.key,
  );
  if (action === "approve") {
    if ($("initial") && (!/^[A-Z][A-Z0-9]{1,9}$/.test(row.key) || previous))
      throw Error("Choose a new, valid initial.");
    feed = publish(feed, row);
  }
  const [entry] = pending.splice(selected, 1);
  if (action === "defer") pending.push(entry);
  log.unshift({ row, previous, action, time: new Date().toLocaleString() });
  selected = 0;
  message(
    action === "approve"
      ? "Saved in demo feed · Check for updates to refresh the student view."
      : "Review list updated.",
  );
}
function actions(action, id) {
  if (action === "review") return manage(id);
  if (["central", "mine", "later", "archive", "delete"].includes(action)) {
    if (action === "delete" && !confirm("Remove this unused personal entry?"))
      return;
    user = resolve(
      user,
      central,
      id,
      action,
      pairs().find((p) => p.mine.id === id)?.shared.id,
    );
    modal.close();
    message("Preference saved for this simulation.");
  } else if (action === "inspect") {
    selected = Number(id);
    render();
    $("proposal").focus();
    $("proposal").scrollIntoView({ block: "nearest" });
    return;
  } else if (["approve", "defer", "reject"].includes(action)) decide(action);
  else if (action === "next") page++;
  else if (action === "back") page--;
  else if (action === "export") {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([backup(user)], { type: "application/json" }),
    );
    link.download = "catalog-lab.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return;
  }
  render();
}
function toggle(flag, show) {
  if (!flag) return;
  flag.querySelector(".popup").hidden = !show;
  flag.firstElementChild.setAttribute("aria-expanded", String(show));
}
function hideFlags(except) {
  document.querySelectorAll(".flag").forEach((flag) => {
    if (flag !== except) toggle(flag, false);
  });
}
document.addEventListener("click", (event) => {
  const el = event.target.closest("button");
  const flag = event.target.closest(".flag");
  hideFlags(flag);
  if (!el) return;
  if (flag && !el.dataset.action) toggle(flag, true);
  if (el.dataset.tab) {
    tab = el.dataset.tab;
    page = 0;
    render();
  }
  try {
    if (el.dataset.action) actions(el.dataset.action, el.dataset.id);
  } catch (err) {
    report(err);
  }
});
for (const type of ["mouseover", "focusin"])
  $("view").addEventListener(type, (e) => {
    const flag = e.target.closest(".flag");
    if (flag) {
      hideFlags(flag);
      toggle(flag, true);
    }
  });
for (const type of ["mouseout", "focusout"])
  $("view").addEventListener(type, (e) => {
    const flag = e.target.closest(".flag");
    if (
      flag &&
      !flag.contains(e.relatedTarget) &&
      (type === "focusout" || !flag.contains(document.activeElement))
    )
      toggle(flag, false);
  });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideFlags();
});
$("close").onclick = () => modal.close();
$("notifications").onclick = () =>
  openDialog(
    "Notifications",
    [
      ...queue().map(({ mine, status }) =>
        button(
          "review",
          mine.key +
            " · " +
            (status === "match" ? "Central match" : "Review needed"),
          mine.id,
        ),
      ),
      ...user.alerts.map(
        (a) =>
          "<p>" + esc(a.key + " · " + a.previous + " → " + a.current) + "</p>",
      ),
    ].join("") || "<p>You are up to date.</p>",
  );
$("theme").onclick = () => {
  const light = document.documentElement.dataset.theme === "dark";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  $("theme").textContent = light ? "Dark mode" : "Light mode";
};
$("add").onclick = () => {
  openDialog(
    "Add personal entry",
    '<form id="create"><label>Type<select name="kind">' +
      Object.entries(labels)
        .map(([k, v]) => '<option value="' + k + '">' + v + "</option>")
        .join("") +
      '</select></label><label>Initial or code<input name="key" maxlength="20" required></label><label>Name or title<input name="name" required maxlength="120"></label>' +
      '<label>Department code<input name="department" value="CSE"></label><label>Email<input type="email" name="email"></label>' +
      '<label>Credits<input type="number" name="credits" min="0" max="20" value="3" step=".5"></label><button class="primary">Save personal entry</button></form>',
  );
  const form = $("create");
  function adapt() {
    const kind = form.elements.kind.value;
    for (const field of ["department", "email", "credits"]) {
      const input = form.elements[field];
      input.disabled =
        field === "email"
          ? kind !== "faculty"
          : field === "credits"
            ? kind !== "course"
            : kind === "department";
      input.parentElement.hidden = input.disabled;
      input.required = field !== "email" && !input.disabled;
    }
  }
  form.elements.kind.onchange = adapt;
  adapt();
  form.onsubmit = (e) => {
    e.preventDefault();
    const row = Object.fromEntries(new FormData(form));
    if (row.kind === "course") row.credits = Number(row.credits);
    try {
      user = add(user, central, row);
      modal.close();
      page = 0;
      render();
      message("Added " + row.key + " to your demo catalog.");
    } catch (err) {
      report(err);
    }
  };
};
$("view").addEventListener("change", async (e) => {
  if (e.target.id !== "file") return;
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2097152) throw Error("Maximum file size: 2 MiB");
    const copy = restore(await file.text(), user.owner);
    if (copy.version > central.version)
      throw Error("Refresh the catalog first");
    if (
      !confirm("Replace this session’s demo records with the selected backup?")
    )
      return;
    const restored = refresh(
      copy,
      { ...central, version: copy.version },
      central,
    );
    const previous = user;
    try {
      user = restored;
      student();
      queue();
    } catch {
      user = previous;
      throw Error("Invalid catalog backup");
    }
    render();
    message("Demo backup restored.");
  } catch (err) {
    report(err);
  }
});
$("filters").oninput = () => {
  page = 0;
  render();
};
$("refresh").onclick = checkUpdates;
function checkIfDue() {
  if (!document.hidden && tab === "student" && Date.now() - lastCheck >= 30000)
    checkUpdates();
}
window.addEventListener("focus", checkIfDue);
document.addEventListener("visibilitychange", checkIfDue);
setInterval(checkIfDue, 30000);
render();
message("Catalog v1 · Compare your personal entries with Central.");
