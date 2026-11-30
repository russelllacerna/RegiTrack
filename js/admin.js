// Administrator pages.
const ROLE_LABEL = { student: "Student", registrar: "Registrar Staff", office: "Clearance Office", admin: "Administrator" };
const OFFICES_UI = [["Accounting", "Accounting Office"], ["OSA", "Office of Student Affairs"], ["Library", "Library"], ["Department", "Department / College"]];
boot("admin", [
  { id: "overview", icon: "home", label: "Overview", tab: "Home" },
  { id: "staff", icon: "users", label: "Staff Accounts", tab: "Staff" },
  { id: "documents", icon: "doc", label: "Document Types", tab: "Docs" },
  { id: "holidays", icon: "cal", label: "Holiday Calendar" },
  { id: "activity", icon: "clock", label: "Activity Log", tab: "Log" },
  { id: "profile", icon: "user", label: "My Profile" },
], {
  overview: { render: overview }, staff: { render: staffPage }, documents: { render: docsPage },
  holidays: { render: holidaysPage }, activity: { render: activityPage }, profile: { render: renderProfile },
}, "Admin");

function roleCell(u) { return esc(ROLE_LABEL[u.role]) + (u.office ? `<br><small style="color:var(--muted)">${esc(u.office)}</small>` : ""); }
function statusCell(u) { return u.locked ? badge("Locked") : badge(u.status); }

async function overview(v) {
  setTitle("Overview", ["Overview"]);
  const [{ users }, { activity }, { documentTypes }] = await Promise.all([api("users.php"), api("activity.php"), api("document_types.php")]);
  const staff = users.filter(u => u.role !== "student");
  v.innerHTML = `<div class="head"><div><h2>System overview</h2><p>Accounts, document settings and the audit trail.</p></div><a class="btn primary" href="#/staff" id="addQuick">${ic("plus")}Add staff account</a></div>
  <div class="stats">${stat("Staff accounts", staff.filter(u => u.status === "Active").length, `${staff.length} total`, "users", "blue")}${stat("Students", users.filter(u => u.role === "student").length, "Registered accounts", "user", "violet")}${stat("Document types", documentTypes.filter(d => d.active).length, `${documentTypes.length} configured`, "doc", "teal")}${stat("Locked accounts", users.filter(u => u.locked).length, "After 5 wrong passwords", "lock", "red")}</div>
  <div class="grid g2"><div>${card("Staff accounts", "", `<div class="tw"><table><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Last sign-in</th></tr></thead><tbody>${staff.slice(0, 8).map(u => `<tr><td><b>${esc(u.name)}</b><br><small style="color:var(--muted)">${esc(u.email)}</small></td><td>${roleCell(u)}</td><td>${statusCell(u)}</td><td>${u.lastSignIn ? ago(u.lastSignIn) : "Never"}</td></tr>`).join("")}</tbody></table></div>`, '<a href="#/staff" style="font-size:13px;font-weight:600">Manage</a>')}</div>
  <div>${card("Recent activity", "", `<ul class="feed">${activity.slice(0, 8).map(a => `<li><span class="d"></span><div><b>${esc(a.user)}</b> ${esc(a.action.toLowerCase())}${a.target ? ` <span style="color:var(--muted)">${esc(a.target)}</span>` : ""}<small>${ago(a.at)}</small></div></li>`).join("")}</ul>`, '<a href="#/activity" style="font-size:13px;font-weight:600">View log</a>')}</div></div>`;
  addQuick.onclick = e => { e.preventDefault(); location.hash = "#/staff"; setTimeout(() => staffDrawer(null), 300); };
}

let staffState = { q: "", role: "", status: "" }, staffCache = [];
async function staffPage(v) {
  setTitle("Staff Accounts", ["Staff Accounts"]);
  staffCache = (await api("users.php")).users.filter(u => u.role !== "student");
  v.innerHTML = `<div class="head"><div><h2>Staff accounts</h2><p>Registrar staff, clearance offices and administrators. Students create their own accounts.</p></div><button class="btn primary" id="add">${ic("plus")}Add staff account</button></div>
  <div class="toolbar" style="margin-bottom:16px"><div class="search">${ic("search")}<input class="ctl" id="q" placeholder="Search name, username or email" value="${esc(staffState.q)}"></div>
  <select class="ctl" id="fr"><option value="">All roles</option>${["registrar", "office", "admin"].map(r => `<option value="${r}" ${staffState.role === r ? "selected" : ""}>${ROLE_LABEL[r]}</option>`).join("")}</select>
  <select class="ctl" id="fs"><option value="">Any status</option>${["Active", "Inactive", "Locked"].map(s => `<option ${staffState.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
  <section class="card"><div class="tw"><table><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Can approve</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section>
  ${alertBox("warn", "", "Deactivating an account signs the person out on their next request. Their past actions stay in the activity log.")}`;
  const draw = () => {
    const s = staffState, list = staffCache.filter(u => (!s.role || u.role === s.role) && (!s.status || (s.status === "Locked" ? u.locked : u.status === s.status)) && `${u.name} ${u.username} ${u.email}`.toLowerCase().includes(s.q.toLowerCase()));
    rows.innerHTML = list.map(u => `<tr><td><b>${esc(u.name)}</b><br><small style="color:var(--muted)">${esc(u.email)}</small></td><td>${esc(u.username)}</td><td>${roleCell(u)}</td>
    <td>${u.role === "registrar" ? `<label class="switch" aria-label="Can approve ${esc(u.name)}"><input type="checkbox" data-appr="${u.id}" ${u.canApprove ? "checked" : ""}><span></span></label>` : '<span style="color:var(--muted)">—</span>'}</td>
    <td>${statusCell(u)}</td><td>${u.lastSignIn ? ago(u.lastSignIn) : "Never"}</td>
    <td class="num" style="white-space:nowrap"><button class="btn sm" data-edit="${u.id}">Edit</button> <span class="more"><button class="btn sm" data-more="${u.id}" aria-label="More actions">${ic("more")}</button></span></td></tr>`).join("") || '<tr><td colspan="7" class="empty">No accounts match.</td></tr>';
    rows.querySelectorAll("[data-appr]").forEach(c => (c.onchange = () => update({ id: +c.dataset.appr, canApprove: c.checked }, c.checked ? "Approval enabled." : "Approval removed.")));
    rows.querySelectorAll("[data-edit]").forEach(b => (b.onclick = () => staffDrawer(staffCache.find(u => u.id === +b.dataset.edit))));
    rows.querySelectorAll("[data-more]").forEach(b => (b.onclick = e => {
      e.stopPropagation(); document.querySelectorAll(".more-menu").forEach(m => m.remove());
      const u = staffCache.find(x => x.id === +b.dataset.more), m = document.createElement("div"); m.className = "more-menu";
      m.innerHTML = `${u.status === "Active" ? '<button data-a="deact">Deactivate</button>' : '<button data-a="act">Activate</button>'}${u.locked ? '<button data-a="unlock">Unlock sign-in</button>' : ""}`;
      b.parentElement.appendChild(m);
      m.onclick = ev => { const a = ev.target.dataset.a; m.remove();
        if (a === "deact") update({ id: u.id, status: "Inactive" }, "Account deactivated."); if (a === "act") update({ id: u.id, status: "Active" }, "Account activated."); if (a === "unlock") update({ id: u.id, unlock: true }, "Account unlocked."); };
      document.addEventListener("click", () => m.remove(), { once: true });
    }));
  };
  q.oninput = () => { staffState.q = q.value; draw(); }; fr.onchange = () => { staffState.role = fr.value; draw(); }; fs.onchange = () => { staffState.status = fs.value; draw(); };
  add.onclick = () => staffDrawer(null);
  draw();
}
async function update(body, msg) { try { await api("users.php", { body: { action: "update", ...body } }); toast(msg); route(); } catch (x) { toast(x.message); route(); } }
function staffDrawer(u) {
  const isNew = !u;
  drawer(isNew ? "Add staff account" : "Edit staff account", isNew ? "A temporary password is emailed to the new user." : esc(u.username),
    isNew ? `<div style="display:grid;gap:14px">
      <div class="f"><label for="sn">Full name *</label><input id="sn" maxlength="150"></div>
      <div class="f"><label for="su">Username *</label><input id="su" maxlength="50"><div class="hint">4–50 letters, numbers, dots, dashes or underscores.</div></div>
      <div class="f"><label for="se">Email *</label><input id="se" type="email" maxlength="150"></div>
      <div class="f"><label for="sr">Role *</label><select id="sr"><option value="registrar">Registrar Staff</option><option value="office">Clearance Office</option><option value="admin">Administrator</option></select></div>
      <div class="f hidden" id="soF"><label for="so">Clearance office *</label><select id="so">${OFFICES_UI.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></div>
      <label class="sw" id="saF"><span class="switch"><input type="checkbox" id="sa"><span></span></span>Can give final approval (University Registrar or delegate)</label>
      ${alertBox("info", "", "The user must change the temporary password after signing in. Two-step sign-in applies to every account.")}</div>`
    : `<div style="display:grid;gap:14px"><div class="dl" style="grid-template-columns:1fr"><div><span>Name</span><b>${esc(u.name)}</b></div><div><span>Email</span><b>${esc(u.email)}</b></div><div><span>Role</span><b>${esc(ROLE_LABEL[u.role])}${u.office ? " · " + esc(u.office) : ""}</b></div></div>
      <div class="f"><label for="es">Status</label><select id="es"><option ${u.status === "Active" ? "selected" : ""}>Active</option><option ${u.status === "Inactive" ? "selected" : ""}>Inactive</option></select></div>
      ${u.role === "registrar" ? `<label class="sw"><span class="switch"><input type="checkbox" id="ea" ${u.canApprove ? "checked" : ""}><span></span></span>Can give final approval</label>` : ""}
      ${u.locked ? `<label class="check"><input type="checkbox" id="eu"> Unlock sign-in now</label>` : ""}</div>`,
    `<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn primary" id="dSave">${isNew ? "Create account" : "Save changes"}</button>`);
  if (isNew) {
    const syncRole = () => { soF.classList.toggle("hidden", sr.value !== "office"); saF.classList.toggle("hidden", sr.value !== "registrar"); };
    sr.onchange = syncRole; syncRole();
  }
  dSave.onclick = async () => {
    try {
      if (isNew) await api("users.php", { body: { action: "create", name: sn.value.trim(), username: su.value.trim(), email: se.value.trim(), role: sr.value, office: so.value, canApprove: sa.checked } });
      else await api("users.php", { body: { action: "update", id: u.id, status: es.value, ...(document.getElementById("ea") ? { canApprove: ea.checked } : {}), ...(document.getElementById("eu")?.checked ? { unlock: true } : {}) } });
      closeDrawer(); toast(isNew ? "Account created. The temporary password was emailed." : "Changes saved."); route();
    } catch (x) { toast(x.message); }
  };
}

async function docsPage(v) {
  setTitle("Document Types", ["Document Types"]);
  const { documentTypes } = await api("document_types.php");
  v.innerHTML = `<div class="head"><div><h2>Document types</h2><p>What students can request, the fee per copy, and working days to prepare.</p></div><button class="btn primary" id="add">${ic("plus")}Add document type</button></div>
  <section class="card"><div class="tw"><table><thead><tr><th>Document</th><th>Fee per copy</th><th>Processing</th><th>Clearance</th><th>Available</th><th></th></tr></thead><tbody>
  ${documentTypes.map(d => `<tr><td><b>${esc(d.name)}</b>${d.description ? `<br><small style="color:var(--muted)">${esc(d.description)}</small>` : ""}</td><td>${peso(d.fee)}</td><td>${d.processingDays} working days</td><td>${d.requiresClearance ? badge("Clearance") : '<span style="color:var(--muted)">Not required</span>'}</td>
  <td><label class="switch" aria-label="Available"><input type="checkbox" data-av="${d.id}" ${d.active ? "checked" : ""}><span></span></label></td><td class="num"><button class="btn sm" data-ed="${d.id}">Edit</button></td></tr>`).join("")}</tbody></table></div></section>`;
  const save = async (d, msg) => { try { await api("document_types.php", { body: d }); toast(msg); route(); } catch (x) { toast(x.message); route(); } };
  v.querySelectorAll("[data-av]").forEach(c => (c.onchange = () => { const d = documentTypes.find(x => x.id === +c.dataset.av); save({ ...d, active: c.checked }, c.checked ? "Now available to students." : "Hidden from students."); }));
  const edit = d => {
    const n = !d; d = d || { name: "", description: "", fee: 100, processingDays: 3, requiresClearance: false, active: true };
    drawer(n ? "Add document type" : "Edit document type", n ? "" : esc(d.name), `<div style="display:grid;gap:14px">
      <div class="f"><label for="dn">Name *</label><input id="dn" maxlength="100" value="${esc(d.name)}"></div>
      <div class="f"><label for="dd">Description</label><textarea id="dd" maxlength="500">${esc(d.description)}</textarea></div>
      <div class="fields"><div class="f"><label for="df">Fee per copy (₱) *</label><input id="df" type="number" min="0" step="0.01" value="${d.fee}"></div><div class="f"><label for="dp">Working days *</label><input id="dp" type="number" min="1" max="60" value="${d.processingDays}"></div></div>
      <label class="sw"><span class="switch"><input type="checkbox" id="dc" ${d.requiresClearance ? "checked" : ""}><span></span></span>Requires clearance (Accounting, OSA, Library, Department)</label>
      <label class="sw"><span class="switch"><input type="checkbox" id="da" ${d.active ? "checked" : ""}><span></span></span>Available to students</label>
      ${alertBox("info", "", "Changes apply to new requests. Requests already assessed keep their fee and release date.")}</div>`,
      `<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn primary" id="dS">Save</button>`);
    dS.onclick = async () => { try { await api("document_types.php", { body: { id: n ? undefined : d.id, name: dn.value.trim(), description: dd.value.trim(), fee: df.value, processingDays: dp.value, requiresClearance: dc.checked, active: da.checked } }); closeDrawer(); toast("Document type saved."); route(); } catch (x) { toast(x.message); } };
  };
  v.querySelectorAll("[data-ed]").forEach(b => (b.onclick = () => edit(documentTypes.find(x => x.id === +b.dataset.ed))));
  add.onclick = () => edit(null);
}

async function holidaysPage(v) {
  setTitle("Holiday Calendar", ["Holiday Calendar"]);
  const { holidays } = await api("holidays.php");
  v.innerHTML = `<div class="head"><div><h2>Holiday calendar</h2><p>Release dates skip weekends and these dates when they are computed.</p></div></div>
  <div class="grid g2"><div>${card("Holidays and office closures", `${holidays.length} dates`, `<div class="tw"><table><thead><tr><th>Date</th><th>Description</th><th></th></tr></thead><tbody>${holidays.map(h => `<tr><td><b>${fDate(h.date)}</b><br><small style="color:var(--muted)">${parseD(h.date).toLocaleDateString("en-US", { weekday: "long" })}</small></td><td>${esc(h.description)}</td><td class="num"><button class="btn sm" data-del="${h.id}">Remove</button></td></tr>`).join("") || '<tr><td colspan="3" class="empty">No holidays yet.</td></tr>'}</tbody></table></div>`)}</div>
  <div>${card("Add a date", "", `<form class="card-b" id="hf"><div style="display:grid;gap:14px"><div class="f"><label for="hd">Date *</label><input id="hd" type="date"></div><div class="f"><label for="hx">Description *</label><input id="hx" maxlength="100" placeholder="e.g. Bonifacio Day"></div><button class="btn primary">Add date</button></div></form>`)}</div></div>`;
  hf.onsubmit = async e => { e.preventDefault(); try { await api("holidays.php", { body: { date: hd.value, description: hx.value.trim() } }); toast("Date added."); route(); } catch (x) { toast(x.message); } };
  v.querySelectorAll("[data-del]").forEach(b => (b.onclick = async () => { try { await api("holidays.php", { body: { action: "delete", id: +b.dataset.del } }); toast("Date removed."); route(); } catch (x) { toast(x.message); } }));
}

let logState = { q: "", user: "", action: "", date: "", page: 1 };
async function activityPage(v) {
  setTitle("Activity Log", ["Activity Log"]);
  const { activity } = await api("activity.php");
  const users = [...new Set(activity.map(a => a.user))].sort(), actions = [...new Set(activity.map(a => a.action))].sort();
  v.innerHTML = `<div class="head"><div><h2>Activity log</h2><p>Every sign-in, status change and settings change, newest first. Entries cannot be edited.</p></div></div>
  <div class="toolbar" style="margin-bottom:16px"><div class="search">${ic("search")}<input class="ctl" id="q" placeholder="Search target or IP" value="${esc(logState.q)}"></div>
  <select class="ctl" id="fu"><option value="">All users</option>${users.map(u => `<option ${logState.user === u ? "selected" : ""}>${esc(u)}</option>`).join("")}</select>
  <select class="ctl" id="fa"><option value="">All actions</option>${actions.map(a => `<option ${logState.action === a ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
  <input class="ctl" type="date" id="fd" value="${logState.date}" aria-label="Date"></div>
  <section class="card"><div class="tw"><table><thead><tr><th>Date &amp; time</th><th>User</th><th>Role</th><th>Action</th><th>Target</th><th>IP address</th></tr></thead><tbody id="rows"></tbody></table></div></section><div id="pager"></div>`;
  const draw = () => {
    const s = logState, list = activity.filter(a => (!s.user || a.user === s.user) && (!s.action || a.action === s.action) && (!s.date || a.at.startsWith(s.date)) && `${a.target} ${a.ip}`.toLowerCase().includes(s.q.toLowerCase()));
    const pg = paginate(list, s.page, 15);
    rows.innerHTML = pg.rows.map(a => `<tr><td>${fDT(a.at)}</td><td><b>${esc(a.user)}</b></td><td>${esc(ROLE_LABEL[a.role] || "—")}</td><td>${esc(a.action)}</td><td>${esc(a.target)}</td><td style="font-family:ui-monospace,monospace;font-size:12px">${esc(a.ip)}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">No entries match.</td></tr>';
    pager.innerHTML = pagerHtml(pg, "entries");
    pager.querySelectorAll("[data-pg]").forEach(b => (b.onclick = () => { logState.page = +b.dataset.pg; draw(); }));
  };
  q.oninput = () => { logState.q = q.value; logState.page = 1; draw(); };
  fu.onchange = () => { logState.user = fu.value; logState.page = 1; draw(); };
  fa.onchange = () => { logState.action = fa.value; logState.page = 1; draw(); };
  fd.onchange = () => { logState.date = fd.value; logState.page = 1; draw(); };
  draw();
}
