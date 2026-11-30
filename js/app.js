// RegiTrack shared front end: icons, layout shell, routing, API calls, helpers.
// All data comes from the PHP API; the server checks the session and role on every call.
const ACTOR_KEY = "regitrackUser";

// ---------- icons (24px stroke, 1.8px, round caps) ----------
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M22 20a7 7 0 0 0-4-6.3"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  shieldp: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  peso: '<path d="M7 20V4h6a4 4 0 0 1 0 8H7M4 8h14M4 11h14"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
};
function ic(name, cls = "") { return `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`; }
const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 6 8v10c0 9 6 15 14 18 8-3 14-9 14-18V8z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 12h8l4 4v12H14z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="25" cy="27" r="5" fill="#17845D"/><path d="m22.8 27 1.6 1.6 3-3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ---------- helpers ----------
function currentUser() { try { return JSON.parse(sessionStorage.getItem(ACTOR_KEY) || "null"); } catch (e) { return null; } }
function requireRole(allowed) {
  const u = currentUser();
  if (!u || !allowed.includes(u.role)) { location.href = "index.html"; return null; }
  return u;
}
function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const TONE = { "Submitted": "blue", "Verification": "violet", "Requirements Incomplete": "red", "Awaiting Payment": "amber", "Payment Verification": "amber",
  "Clearance": "teal", "Processing": "teal", "Pending Approval": "amber", "Ready for Release": "green", "Released": "gray", "Rejected": "red",
  "Paid": "green", "For verification": "amber", "Returned": "red", "Awaiting payment": "amber", "Cleared": "green", "Pending": "amber", "On hold": "red",
  "Active": "green", "Inactive": "gray", "Locked": "red" };
const STATUS_ORDER = ["Submitted", "Verification", "Requirements Incomplete", "Awaiting Payment", "Payment Verification", "Clearance", "Processing", "Pending Approval", "Ready for Release", "Released", "Rejected"];
const BAR_COLORS = { blue: "#2458A6", violet: "#5B3FB8", red: "#B42318", amber: "#A76509", teal: "#0E7C86", green: "#17845D", gray: "#6B7890" };
function badge(s) { return `<span class="badge t-${TONE[s] || "gray"}">${esc(s)}</span>`; }
function parseD(v) { return new Date(String(v).length === 10 ? v + "T00:00:00" : String(v).replace(" ", "T")); }
function fDate(v) { if (!v) return "—"; const d = parseD(v); return isNaN(d) ? esc(v) : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
function fDT(v) { if (!v) return "—"; const d = parseD(v); return isNaN(d) ? esc(v) : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); }
function fShort(v) { if (!v) return ""; const d = parseD(v); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); }
function ago(v) {
  const d = parseD(v), s = (Date.now() - d) / 1000;
  if (s < 60) return "Just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " hours ago";
  if (s < 172800) return "Yesterday, " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return fShort(v);
}
function peso(n) { return n === null || n === undefined ? "—" : "₱" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function initials(n) { return (n || "U").replace(/^(Dr|Atty|Engr)\.?\s+/i, "").split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase(); }
function today() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
function toast(m) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast hidden"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = m; t.classList.remove("hidden"); clearTimeout(window.__tt); window.__tt = setTimeout(() => t.classList.add("hidden"), 4500);
}
function stat(label, value, sub, icon, tone) { return `<div class="stat"><div class="stat-t"><span>${label}</span><span class="stat-i t-${tone}">${ic(icon)}</span></div><strong>${value}</strong><small>${sub}</small></div>`; }
function card(title, sub, body, right = "") { return `<section class="card"><div class="card-h"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>${body}</section>`; }
function alertBox(kind, title, text, extra = "") {
  const icon = { info: "info", success: "checkc", warn: "alert", error: "alert" }[kind];
  return `<div class="alert ${kind}">${ic(icon)}<div class="grow">${title ? `<b>${title}</b>` : ""}${text}</div>${extra}</div>`;
}

// ---------- API ----------
async function api(path, o = {}) {
  const init = { method: o.method || "GET", credentials: "same-origin", headers: { Accept: "application/json" } };
  if (o.form) { init.method = "POST"; init.headers["X-RegiTrack"] = "1"; init.body = o.form; }
  else if (o.body !== undefined) { init.method = "POST"; init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(o.body); }
  let res;
  try { res = await fetch("api/" + path, init); } catch (e) { throw new Error("Cannot reach the server. Is Apache running?"); }
  let data = {}; try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && !["settings.php"].includes(path.split("?")[0])) {
    sessionStorage.removeItem(ACTOR_KEY); location.href = "index.html?expired=1"; throw new Error("Signed out");
  }
  if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ").");
  return data;
}
async function signOut() { try { await api("logout.php", { body: {} }); } catch (e) {} sessionStorage.removeItem(ACTOR_KEY); location.href = "index.html"; }

// ---------- shell & router ----------
const ROLE_NAME = { student: "Student", registrar: "Registrar Staff", office: "Clearance Office", admin: "Administrator" };
let APP = { user: null, me: null, nav: [], routes: {}, crumbRoot: "", extraCounts: null };
function boot(role, nav, routes, crumbRoot, extraCounts) {
  const user = requireRole([role]); if (!user) return;
  APP = { user, me: null, nav, routes, crumbRoot, extraCounts };
  const tabs = nav.filter(n => n.tab);
  document.body.innerHTML = `<div class="app"><aside class="sidebar">
    <a class="logo" href="#/${nav[0].id}">${LOGO}<div><b>Regi<span>Track</span></b><small>PCU Registrar's Office</small></div></a>
    <div class="menu-label">MENU — ${esc(ROLE_NAME[role].toUpperCase())}</div>
    <nav class="nav" aria-label="Main">${nav.map(n => `<a href="#/${n.id}" data-nav="${n.id}">${ic(n.icon)}<span>${n.label}</span>${n.count ? `<span class="count hidden" data-count="${n.count}"></span>` : ""}</a>`).join("")}</nav>
    <div class="side-foot"><p>${ic("shieldp")}<span>Data Privacy Act of 2012<br>Your data is role-protected.</span></p><button id="logout">${ic("logout")}Log out</button></div></aside>
  <div class="main"><header class="topbar"><div><h1 id="ttl"></h1><div class="crumb" id="crumb"></div></div>
    <div class="top-right"><a class="bell" href="#/notifications" aria-label="Notifications">${ic("bell")}<span class="dot hidden" id="bellDot"></span></a>
    <div class="me"><span class="avatar">${esc(initials(user.name))}</span><div><b>${esc(user.name)}</b><small id="meSub">${esc(ROLE_NAME[role])}</small></div></div></div></header>
    <main class="content" id="view"><div class="loading">Loading…</div></main></div></div>
  ${tabs.length ? `<nav class="tabbar" aria-label="Main">${tabs.map(n => `<a href="#/${n.id}" data-nav="${n.id}">${ic(n.icon)}<span>${n.tab}</span>${n.count ? `<span class="count hidden" data-count="${n.count}"></span>` : ""}</a>`).join("")}</nav>` : ""}
  <div id="toast" class="toast hidden" role="status"></div>`;
  document.getElementById("logout").onclick = signOut;
  window.addEventListener("hashchange", route);
  refreshCounts().then(route);
}
async function refreshCounts() {
  try {
    const me = await api("me.php"); APP.me = me;
    if (APP.user.role === "student" && me.profile) document.getElementById("meSub").textContent = "Student · " + me.profile.studentNumber;
    else if (APP.user.canApprove) document.getElementById("meSub").textContent = "Registrar · can approve";
    else if (APP.user.office) document.getElementById("meSub").textContent = me.user.name;
    const counts = { unread: me.unread, ...(APP.extraCounts ? await APP.extraCounts() : {}) };
    document.querySelectorAll("[data-count]").forEach(el => { const n = counts[el.dataset.count] || 0; el.textContent = n; el.classList.toggle("hidden", !n); });
    const d = document.getElementById("bellDot"); d.textContent = me.unread; d.classList.toggle("hidden", !me.unread);
  } catch (e) {}
}
async function route() {
  const [name, ...args] = (location.hash.replace(/^#\/?/, "") || APP.nav[0].id).split("/");
  const r = APP.routes[name] || APP.routes[APP.nav[0].id];
  const navId = r.nav || name;
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === navId));
  const v = document.getElementById("view");
  v.innerHTML = '<div class="loading">Loading…</div>';
  window.scrollTo(0, 0);
  try { await r.render(v, ...args.map(decodeURIComponent)); }
  catch (e) { if (e.message !== "Signed out") v.innerHTML = alertBox("error", "Something went wrong", esc(e.message)); }
}
function setTitle(t, crumb) {
  document.getElementById("ttl").textContent = t;
  document.getElementById("crumb").textContent = [APP.crumbRoot, ...(crumb || [t])].join(" / ");
  document.title = "RegiTrack | " + t;
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

// ---------- reusable pieces ----------
const NOTE_KIND = {
  pending: ["Pending requirement", "alert", "red"], payment: ["Payment update", "peso", "amber"], clearance: ["Clearance update", "shield", "teal"],
  release_date: ["Release date set", "cal", "blue"], ready: ["Ready for release", "checkc", "green"], released: ["Released", "box", "violet"],
  submitted: ["Request received", "doc", "blue"], status: ["Status update", "refresh", "teal"],
};
async function renderNotifications(v) {
  setTitle("Notifications");
  const { notifications } = await api("notifications.php");
  v.innerHTML = `<div class="head"><div><h2>Notifications</h2><p>Updates on your document requests.</p></div>${notifications.some(n => !n.read) ? `<button class="btn" id="markAll">${ic("check")}Mark all as read</button>` : ""}</div>
  <section class="card"><div class="card-h"><small style="font-size:10.5px;font-weight:600;letter-spacing:.05em;color:var(--muted)">TODAY &amp; EARLIER</small></div>
  <ul class="notes">${notifications.map(n => { const [t, i, c] = NOTE_KIND[n.event] || NOTE_KIND.status;
    return `<li class="${n.read ? "" : "unread"}"><span class="ic t-${c}">${ic(i)}</span><div><b>${t}${n.reference ? " — " + esc(n.reference) : ""}</b><p>${esc(n.message)}${n.emailed ? ' <small style="color:var(--muted)">· also emailed</small>' : ""}</p></div><time>${ago(n.at)}</time>${n.read ? "<span></span>" : '<span class="u" aria-label="Unread"></span>'}</li>`; }).join("") || '<li style="display:block" class="empty">No notifications yet.</li>'}</ul></section>`;
  const b = document.getElementById("markAll");
  if (b) b.onclick = async () => { await api("notifications.php", { body: {} }); await refreshCounts(); route(); };
}

const EMAIL_EVENTS = { submitted: "Request received", pending: "Pending requirement or rejection", payment: "Fee assessed, payment verified or returned",
  clearance: "Clearance decisions", release_date: "Release date set or changed", ready: "Ready for release (with claim stub)" };
async function renderProfile(v) {
  setTitle("My Profile");
  const me = await api("me.php"), p = me.profile, u = me.user;
  const sub = p ? `Student · ${esc(p.studentNumber)} · ${esc(p.programLevel)}` : esc(ROLE_NAME[u.role]) + (u.office ? " · " + esc(u.office) : "") + (u.canApprove ? " · Can approve" : "");
  v.innerHTML = `<div class="head"><div><h2>My profile</h2><p>Your account details.${p ? " Changes to official records are made by the Registrar's Office." : ""}</p></div></div>
  <section class="card"><div class="profile-top"><span class="avatar">${esc(initials(u.name))}</span><div><h3>${esc(u.name)}</h3><p>${sub}</p></div></div>
  <form class="card-b" id="pf"><div class="fields">
    <div class="f"><label>Full name</label><input value="${esc(u.name)}" readonly></div>
    ${p ? `<div class="f"><label>Student number</label><input value="${esc(p.studentNumber)}" readonly></div>
    <div class="f"><label>Course / program</label><input value="${esc(p.course)}" readonly></div>
    <div class="f"><label>Years attended</label><input value="${esc(p.yearAttended)}" readonly></div>` : `<div class="f"><label>Role</label><input value="${esc(ROLE_NAME[u.role])}${u.office ? " · " + esc(u.office) : ""}" readonly></div>`}
    <div class="f"><label for="em">Email address</label><div class="iw">${ic("mail")}<input id="em" type="email" maxlength="150" value="${esc(u.email)}" required></div><div class="hint">Sign-in codes and notifications are sent here.</div></div>
    <div class="f"><label>Username</label><input value="${esc(u.username)}" readonly></div>
  </div><div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn primary">Save changes</button></div></form></section>
  ${p ? `<section class="card"><div class="card-h"><div><h3>Email notifications</h3><p>In-system notifications are always on. Security emails (sign-in codes, password changes) are always sent.</p></div></div>
  <form class="card-b" id="ef"><div style="display:grid;gap:12px">${Object.entries(EMAIL_EVENTS).map(([k, t]) => `<label class="sw"><span class="switch"><input type="checkbox" value="${k}" ${me.emailOff.includes(k) ? "" : "checked"}><span></span></span>${t}</label>`).join("")}</div>
  <div style="margin-top:16px"><button class="btn">Save email settings</button></div></form></section>` : ""}
  <section class="card"><div class="card-b"><h3 style="margin:0 0 4px;font-size:15px">Security</h3>
  <p style="margin:0 0 14px;font-size:13px;color:var(--muted)">Password last changed ${fDate(me.passwordChanged)}${me.previousSignIn ? ` · Previous sign-in ${fDT(me.previousSignIn)}` : ""}. Two-step sign-in is always on; you are signed out after 15 minutes without activity.</p>
  <button class="btn" id="pwBtn">${ic("lock")}Change password</button>
  <form id="pw" class="hidden" style="margin-top:16px"><div class="fields">
    <div class="f"><label for="cp">Current password</label><input id="cp" type="password" autocomplete="current-password" required></div>
    <div class="f"><label for="np">New password</label><input id="np" type="password" autocomplete="new-password" minlength="8" required><div class="hint">At least 8 characters with a letter and a number.</div></div>
  </div><div style="margin-top:14px;display:flex;gap:10px"><button class="btn primary">Update password</button><button type="button" class="btn" id="pwCancel">Cancel</button></div></form></div></section>`;
  document.getElementById("pf").onsubmit = async e => { e.preventDefault(); try { await api("settings.php", { body: { email: document.getElementById("em").value.trim() } }); toast("Email address saved."); } catch (err) { toast(err.message); } };
  const ef = document.getElementById("ef");
  if (ef) ef.onsubmit = async e => { e.preventDefault(); try { await api("settings.php", { body: { emailOff: [...ef.querySelectorAll("input")].filter(c => !c.checked).map(c => c.value) } }); toast("Email settings saved."); } catch (err) { toast(err.message); } };
  const pw = document.getElementById("pw");
  document.getElementById("pwBtn").onclick = () => pw.classList.remove("hidden");
  document.getElementById("pwCancel").onclick = () => pw.classList.add("hidden");
  pw.onsubmit = async e => { e.preventDefault(); try { await api("settings.php", { body: { currentPassword: cp.value, newPassword: np.value } }); pw.reset(); pw.classList.add("hidden"); toast("Password changed."); route(); } catch (err) { toast(err.message); } };
}

// Vertical status timeline for one request (student and staff views).
const FLOW = ["Submitted", "Verification", "Awaiting Payment", "Payment Verification", "Clearance", "Processing", "Pending Approval", "Ready for Release", "Released"];
const FLOW_HINT = { "Awaiting Payment": "The fee is assessed after verification.", "Payment Verification": "Staff check your receipt.", "Clearance": "Each office signs off online.",
  "Processing": "Release date will be set here.", "Pending Approval": "University Registrar signs off.", "Ready for Release": "You get a QR claim stub.", "Released": "Sign the receiving copy." };
function timeline(r, history) {
  const steps = FLOW.filter(s => s !== "Clearance" || r.needsClearance);
  const last = {}; history.forEach(h => { last[h.status] = h; });
  const curIdx = steps.indexOf(r.status === "Requirements Incomplete" ? "Verification" : r.status);
  const items = [];
  steps.forEach((s, i) => {
    const h = last[s];
    let cls = "todo";
    if (r.status === "Rejected") cls = h ? "done" : "todo";
    else if (i < curIdx || (i === curIdx && r.status === "Released")) cls = "done";
    else if (i === curIdx) cls = "now";
    if (s === "Verification" && history.some(x => x.status === "Requirements Incomplete") && (curIdx > i || r.status === "Requirements Incomplete")) cls = "done";
    items.push({ s, cls, h, hint: cls === "todo" ? FLOW_HINT[s] || "" : (h && h.remarks) || "" });
    if (s === "Verification" && r.status === "Requirements Incomplete") {
      const ri = last["Requirements Incomplete"];
      items.push({ s: "Requirements Incomplete", cls: "bad", h: ri, hint: r.notes || (ri && ri.remarks) || "" });
    }
  });
  if (r.status === "Rejected") { const h = last.Rejected; items.push({ s: "Rejected", cls: "bad", h, hint: (h && h.remarks) || "" }); }
  return `<ol class="steps">${items.map(it => `<li class="${it.cls}"><span class="d">${it.cls === "done" ? ic("check") : it.cls === "bad" ? "!" : ""}</span><div><b>${esc(it.s)}</b>${it.hint ? `<p>${esc(it.hint)}</p>` : ""}</div><time>${it.h && it.cls !== "todo" ? fShort(it.h.at) : ""}</time></li>`).join("")}</ol>`;
}
function filePreview(f, extra = "") {
  const isPdf = /\.pdf$/i.test(f.name || "");
  return `<div class="file"><a class="pv" href="api/file.php?attachment=${f.id}" target="_blank" rel="noopener">${isPdf ? ic("file") : `<img src="api/file.php?attachment=${f.id}" alt="${esc(f.type)}" loading="lazy">`}</a>
  <div class="ft"><div><b>${esc(f.type)}</b><small>${esc(f.name || "")}</small></div><a href="api/file.php?attachment=${f.id}" target="_blank" rel="noopener" aria-label="Open ${esc(f.type)}">${ic("eye")}</a></div>${extra}</div>`;
}
function paymentDL(p, ref) {
  if (!p) return `<div class="card-b" style="color:var(--muted);font-size:13px">The fee is assessed after the evaluator verifies the request.</div>`;
  return `<div class="card-b"><div class="dl"><div><span>Amount due</span><b>${peso(p.amountDue)}</b></div><div><span>Status</span>${badge(p.status)}</div>
  <div><span>Method</span><b>${esc(p.method || "—")}</b></div><div><span>Reference / OR no.</span><b>${esc(p.referenceNo || "—")}</b></div>
  <div><span>Amount paid</span><b>${peso(p.amountPaid)}</b></div><div><span>Date paid</span><b>${fDate(p.datePaid)}</b></div></div>
  ${p.remarks ? `<p style="font-size:13px;color:var(--body);margin:14px 0 0">Remarks: ${esc(p.remarks)}</p>` : ""}
  ${p.hasReceipt ? `<p style="margin:14px 0 0"><a href="api/file.php?receipt=${encodeURIComponent(ref)}" target="_blank" rel="noopener">${ic("lock")} View receipt</a></p>` : ""}</div>`;
}
function clearanceList(list) {
  if (!list.length) return `<div class="card-b" style="color:var(--muted);font-size:13px">Not started yet, or not required for this document.</div>`;
  const done = list.filter(c => c.status === "Cleared").length;
  return `<div class="card-b"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>Offices cleared</span><b>${done} of ${list.length}</b></div>
  <div class="bar" style="margin-bottom:14px"><i style="width:${done / list.length * 100}%;background:var(--teal)"></i></div>
  ${list.map(c => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #EEF1F6;font-size:13px"><div><b>${esc(c.office)}</b>${c.reason ? `<br><span style="color:var(--red);font-size:12px">${esc(c.reason)}</span>` : ""}</div>${badge(c.status)}</div>`).join("")}</div>`;
}
// Drag-and-drop file field: returns html; call wireDrop(id) after inserting.
function dropField(id, label, hint) {
  return `<label class="drop" id="${id}Drop">${ic("upload")}<b>${label}</b><small>${hint || "JPG, PNG or PDF · up to 5 MB · encrypted when stored"}</small><input type="file" id="${id}" accept=".jpg,.jpeg,.png,.pdf"></label><div id="${id}Chosen"></div>`;
}
function wireDrop(id) {
  const box = document.getElementById(id + "Drop"), input = document.getElementById(id), out = document.getElementById(id + "Chosen");
  if (!box) return;
  const show = () => { const f = input.files[0]; out.innerHTML = f ? `<div class="chosen">${ic(/pdf$/i.test(f.name) ? "file" : "image")}<div style="flex:1"><b>${esc(f.name)}</b><br><small style="color:var(--muted)">${(f.size / 1024).toFixed(0)} KB</small></div><span style="color:var(--green)">${ic("check")}</span></div>` : ""; };
  input.onchange = show;
  ["dragenter", "dragover"].forEach(ev => box.addEventListener(ev, e => { e.preventDefault(); box.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => box.addEventListener(ev, e => { e.preventDefault(); box.classList.remove("over"); }));
  box.addEventListener("drop", e => { if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; show(); } });
}
// Right-side drawer used for forms (Add staff account, Edit document type, ...).
function drawer(title, sub, body, footer) {
  closeDrawer();
  const d = document.createElement("div"); d.className = "drawer"; d.id = "drawer";
  d.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="ph"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div><button class="x" aria-label="Close" id="dClose">${ic("x")}</button></div><div class="pb">${body}</div><div class="pf">${footer}</div></div>`;
  document.body.appendChild(d);
  d.addEventListener("click", e => { if (e.target === d) closeDrawer(); });
  document.getElementById("dClose").onclick = closeDrawer;
  document.addEventListener("keydown", escClose);
  return d;
}
function escClose(e) { if (e.key === "Escape") closeDrawer(); }
function closeDrawer() { document.getElementById("drawer")?.remove(); document.removeEventListener("keydown", escClose); }
// Simple client-side pagination for tables.
function paginate(list, page, per = 10) {
  const pages = Math.max(1, Math.ceil(list.length / per)), p = Math.min(Math.max(1, page), pages);
  return { rows: list.slice((p - 1) * per, p * per), page: p, pages, from: list.length ? (p - 1) * per + 1 : 0, to: Math.min(p * per, list.length), total: list.length };
}
function pagerHtml(pg, noun) {
  return `<div class="pager"><span>Showing ${pg.from}–${pg.to} of ${pg.total} ${noun}</span>${pg.pages > 1 ? `<div class="pg"><button data-pg="${pg.page - 1}" ${pg.page === 1 ? "disabled" : ""} aria-label="Previous">‹</button>${Array.from({ length: pg.pages }, (_, i) => `<button data-pg="${i + 1}" class="${i + 1 === pg.page ? "on" : ""}">${i + 1}</button>`).join("")}<button data-pg="${pg.page + 1}" ${pg.page === pg.pages ? "disabled" : ""} aria-label="Next">›</button></div>` : ""}</div>`;
}
