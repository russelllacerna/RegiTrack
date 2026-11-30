// Registrar staff pages.
const OPEN = r => !["Released", "Rejected"].includes(r.status);
let allReqs = [];
async function loadReqs() { allReqs = (await api("requests.php")).requests; return allReqs; }

const extraCounts = async () => {
  const [{ requests }, { payments }] = await Promise.all([api("requests.php"), api("payments.php")]);
  allReqs = requests;
  return { open: requests.filter(r => ["Submitted", "Verification"].includes(r.status)).length, pay: payments.filter(p => p.status === "For verification").length,
    appr: requests.filter(r => r.status === "Pending Approval").length };
};
boot("registrar", [
  { id: "dashboard", icon: "home", label: "Dashboard", tab: "Home" },
  { id: "requests", icon: "list", label: "Requests", count: "open", tab: "Requests" },
  { id: "payments", icon: "peso", label: "Payment Verification", count: "pay" },
  { id: "approval", icon: "checkc", label: "Approval Queue", count: "appr", tab: "Approve" },
  { id: "release", icon: "qr", label: "Release Desk", tab: "Release" },
  { id: "reports", icon: "chart", label: "Reports" },
  { id: "notifications", icon: "bell", label: "Notifications", count: "unread" },
  { id: "profile", icon: "user", label: "My Profile" },
], {
  dashboard: { render: dashboard }, requests: { render: requestsPage }, request: { render: evaluate, nav: "requests" },
  payments: { render: paymentsPage }, approval: { render: approvalPage }, release: { render: releasePage },
  reports: { render: reportsPage }, notifications: { render: renderNotifications }, profile: { render: renderProfile },
}, "Registrar", extraCounts);

function statusBars(list) {
  const counts = STATUS_ORDER.filter(s => s !== "Released" && s !== "Rejected").map(s => [s, list.filter(r => r.status === s).length]);
  const max = Math.max(1, ...counts.map(c => c[1]));
  return `<div class="card-b"><div class="bars">${counts.map(([s, n]) => `<div class="bar-row"><span>${s}</span><div class="bar"><i style="width:${n / max * 100}%;background:${BAR_COLORS[TONE[s]]}"></i></div><b>${n}</b></div>`).join("")}</div></div>`;
}

async function dashboard(v) {
  setTitle("Dashboard", ["Dashboard"]);
  const [reqs, { recent }] = await Promise.all([loadReqs(), api("recent.php")]);
  const me = APP.me, mine = reqs.filter(r => r.evaluatorId === me.user.id && OPEN(r));
  const hour = new Date().getHours(), greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const n = s => reqs.filter(r => r.status === s).length;
  v.innerHTML = `<div class="head"><div><h2>${greet}, ${esc(me.user.name.split(" ")[0])}</h2><p>${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })} · Here's today's request queue.</p></div><a class="btn primary" href="#/requests">Open request list</a></div>
  <div class="stats">${stat("New today", reqs.filter(r => r.submitted === today()).length, "Submitted today", "doc", "blue")}${stat("To verify", n("Submitted") + n("Verification"), "Waiting for evaluation", "search", "violet")}${stat("Incomplete", n("Requirements Incomplete"), "Waiting on student", "alert", "red")}${stat("Processing", n("Processing") + n("Clearance"), "Clearance & preparation", "clock", "teal")}${stat("Awaiting approval", n("Pending Approval"), "Registrar sign-off", "checkc", "amber")}</div>
  <div class="grid g2"><div>${card("Assigned to me", "Requests you are evaluating", `<div class="tw"><table><thead><tr><th>Reference</th><th>Student</th><th>Document</th><th>Status</th><th></th></tr></thead><tbody>${mine.slice(0, 6).map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.student)}<br><small style="color:var(--muted)">${esc(r.studentNumber)}</small></td><td>${esc(r.document)}</td><td>${badge(r.status)}</td><td class="num"><a class="btn sm" href="#/request/${encodeURIComponent(r.id)}">Open</a></td></tr>`).join("") || '<tr><td colspan="5" class="empty">Nothing assigned to you. Open an unassigned request to start evaluating.</td></tr>'}</tbody></table></div>`, '<a href="#/requests" style="font-size:13px;font-weight:600">View all</a>')}</div>
  <div>${card("Requests by status", "Open requests", statusBars(reqs))}
  ${card("Recent activity", "", `<ul class="feed">${recent.map(a => `<li><span class="d" style="background:${BAR_COLORS[TONE[a.status]] || "#6B7890"}"></span><div><b>${esc(a.who)}</b> set <a href="#/request/${encodeURIComponent(a.reference)}">${esc(a.reference)}</a> to ${esc(a.status)}<small>${ago(a.at)}</small></div></li>`).join("") || '<li class="empty">No activity yet.</li>'}</ul>`)}</div></div>`;
}

let listState = { tab: "open", q: "", type: "", status: "", page: 1 };
async function requestsPage(v) {
  setTitle("Requests", ["Requests"]);
  const reqs = await loadReqs(), me = APP.me.user.id;
  const tabs = { open: ["All open", OPEN], mine: ["Assigned to me", r => OPEN(r) && r.evaluatorId === me], unassigned: ["Unassigned", r => OPEN(r) && !r.evaluatorId], done: ["Completed", r => !OPEN(r)] };
  const types = [...new Set(reqs.map(r => r.document))];
  v.innerHTML = `<div class="head"><div><h2>Requests</h2><p>Evaluate requirements, assess fees, and move requests through the workflow.</p></div></div>
  <div class="tabs">${Object.entries(tabs).map(([k, [t, f]]) => `<button data-t="${k}">${t} <span class="n">${reqs.filter(f).length}</span></button>`).join("")}</div>
  <div class="toolbar" style="margin-bottom:16px"><div class="search">${ic("search")}<input class="ctl" id="q" placeholder="Search reference, student or number" value="${esc(listState.q)}"></div>
  <select class="ctl" id="ft"><option value="">All document types</option>${types.map(t => `<option ${t === listState.type ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
  <select class="ctl" id="fs"><option value="">Any status</option>${STATUS_ORDER.map(s => `<option ${s === listState.status ? "selected" : ""}>${s}</option>`).join("")}</select></div>
  <section class="card"><div class="tw"><table><thead><tr><th>Reference</th><th>Student</th><th>Document</th><th>Submitted</th><th>Status</th><th>Evaluator</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section><div id="pager"></div>`;
  const draw = () => {
    const s = listState, list = reqs.filter(tabs[s.tab][1]).filter(r => (!s.type || r.document === s.type) && (!s.status || r.status === s.status) && `${r.id} ${r.student} ${r.studentNumber}`.toLowerCase().includes(s.q.toLowerCase()));
    const pg = paginate(list, s.page);
    v.querySelector("#rows").innerHTML = pg.rows.map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.student)}<br><small style="color:var(--muted)">${esc(r.studentNumber)}</small></td><td>${esc(r.document)}${r.copies > 1 ? ` <small>× ${r.copies}</small>` : ""}</td><td>${fDate(r.submitted)}</td><td>${badge(r.status)}</td><td>${r.evaluator ? esc(r.evaluator) : '<span style="color:var(--muted)">Unassigned</span>'}</td><td class="num"><a class="btn sm ${r.status === "Submitted" ? "primary" : ""}" href="#/request/${encodeURIComponent(r.id)}">${r.status === "Submitted" ? "Evaluate" : "Open"}</a></td></tr>`).join("") || '<tr><td colspan="7" class="empty">No requests match.</td></tr>';
    v.querySelector("#pager").innerHTML = pagerHtml(pg, "requests");
    v.querySelectorAll("[data-pg]").forEach(b => (b.onclick = () => { listState.page = +b.dataset.pg; draw(); }));
    v.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === s.tab));
  };
  v.querySelectorAll(".tabs button").forEach(b => (b.onclick = () => { listState.tab = b.dataset.t; listState.page = 1; draw(); }));
  q.oninput = () => { listState.q = q.value; listState.page = 1; draw(); };
  ft.onchange = () => { listState.type = ft.value; listState.page = 1; draw(); };
  fs.onchange = () => { listState.status = fs.value; listState.page = 1; draw(); };
  draw();
}

// "New status" options per current status, mapped to server actions.
function statusOptions(r, canApprove) {
  const o = [];
  if (r.status === "Submitted") o.push(["start", "Verification — start evaluating"]);
  if (["Submitted", "Verification"].includes(r.status)) { o.push(["verify", "Awaiting Payment — requirements complete, assess fee"]); o.push(["incomplete", "Requirements Incomplete — ask the student for a file"]); }
  if (r.status === "Processing") o.push(["ok_for_release", "Pending Approval — document prepared"]);
  if (["Processing", "Pending Approval", "Ready for Release"].includes(r.status)) o.push(["adjust_date", "Adjust release date (reason required)"]);
  if (r.status === "Pending Approval" && canApprove) o.push(["approve", "Ready for Release — approve and issue QR claim stub"]);
  return o;
}
async function evaluate(v, ref) {
  const d = await api("request_detail.php?ref=" + encodeURIComponent(ref)), r = d.request, rec = d.record;
  setTitle("Request Evaluation", ["Requests", r.id]);
  const opts = statusOptions(r, APP.user.canApprove), canReject = !["Ready for Release", "Released", "Rejected"].includes(r.status);
  const sinceSubmit = r.status === "Requirements Incomplete" ? alertBox("warn", "Waiting on the student", `Pending requirement: ${esc(r.notes)}. The request returns to Verification when they upload.`) : "";
  v.innerHTML = `<a class="back" href="#/requests">${ic("left")}Requests</a>
  <div class="title-row"><h2>${esc(r.id)}</h2>${badge(r.status)}</div><p class="sub">${esc(r.document)} × ${r.copies} · Submitted ${fDate(r.submitted)} · Evaluator: ${r.evaluator ? esc(r.evaluator) : "Unassigned"}</p>
  <div class="grid g2"><div>${sinceSubmit}
    ${card("Request information", "", `<div class="card-b"><div class="dl">
      <div><span>Student</span><b>${esc(r.student)}</b></div><div><span>Student number</span><b>${esc(r.studentNumber)}</b></div>
      <div><span>Course / program</span><b>${esc(r.course)}</b></div><div><span>Years attended</span><b>${esc(r.yearAttended)}</b></div>
      <div><span>Program level</span><b>${esc(r.programLevel)}${r.coordinator ? " · " + esc(r.coordinator) : ""}</b></div><div><span>Purpose</span><b>${esc(r.purpose)}</b></div>
      <div><span>Claimant</span><b>${r.claimant === "Self" ? "Student (self)" : "Authorized representative"}</b></div><div><span>Release date</span><b>${r.releaseDate ? fDate(r.releaseDate) : "Not yet set"}</b></div></div>
      ${r.studentNotes ? `<p style="font-size:13px;margin:14px 0 0"><span style="color:var(--muted)">Student notes:</span> ${esc(r.studentNotes)}</p>` : ""}
      ${r.releaseReason ? `<p style="font-size:13px;margin:8px 0 0"><span style="color:var(--muted)">Date change reason:</span> ${esc(r.releaseReason)}</p>` : ""}</div>`)}
    ${card("PRISSMS record", "Simulated student-records check", `<div class="card-b">${rec.found ? `<div class="dl c3"><div><span>Grades complete</span><b style="color:${rec.gradesComplete ? "var(--green)" : "var(--red)"}">${rec.gradesComplete ? "Yes" : "No"}</b></div><div><span>Account balance</span><b style="color:${rec.balance > 0 ? "var(--red)" : "var(--green)"}">${peso(rec.balance)}</b></div><div><span>Graduated</span><b>${esc(rec.graduated || "—")}</b></div></div>` : '<span style="color:var(--muted);font-size:13px">No PRISSMS record found for this student number.</span>'}</div>`)}
    ${card("Submitted requirements", `${d.files.length} file${d.files.length === 1 ? "" : "s"} · open to view full size`, `<div class="card-b"><div class="files">${d.files.map(f => filePreview(f)).join("") || '<span style="color:var(--muted)">No files.</span>'}</div></div>`)}
    <div class="grid g2e">${card("Payment", "", paymentDL(d.payment, r.id))}${card("Clearance", "", clearanceList(d.clearances))}</div>
    ${card("Status history", "", `<div class="tw"><table><thead><tr><th>Date</th><th>Status</th><th>By</th><th>Remarks</th></tr></thead><tbody>${d.history.map(h => `<tr><td>${fDT(h.at)}</td><td>${badge(h.status)}</td><td>${esc(h.by)}</td><td>${esc(h.remarks)}</td></tr>`).join("")}</tbody></table></div>`)}
  </div>
  <div><section class="card" style="position:sticky;top:84px"><div class="card-h"><div><h3>Evaluate &amp; update</h3><p>Every change is recorded and the student is notified.</p></div></div>
  <form class="card-b" id="ev">${opts.length ? `
    <div style="display:grid;gap:8px;margin-bottom:16px;font-size:13px"><b style="font-size:12px;color:var(--muted)">CHECKLIST</b>
      <label class="check"><input type="checkbox"> Student details match PRISSMS</label><label class="check"><input type="checkbox"> Valid ID is clear and readable</label>
      ${r.claimant !== "Self" ? '<label class="check"><input type="checkbox"> Authorization letter and representative ID attached</label>' : ""}<label class="check"><input type="checkbox"> No unsettled grades for this document</label></div>
    <div class="f" style="margin-bottom:14px"><label for="act">New status</label><select id="act">${opts.map(([a, t]) => `<option value="${a}">${t}</option>`).join("")}</select></div>
    <div class="f hidden" id="dateF" style="margin-bottom:14px"><label for="rd">New release date</label><input id="rd" type="date" min="${today()}" value="${r.releaseDate || ""}"></div>
    <div class="f" style="margin-bottom:14px"><label for="rm" id="rmL">Remarks</label><textarea id="rm" maxlength="1000" placeholder="Visible to the student"></textarea><div class="hint" id="rmH"></div></div>
    <button class="btn primary block">Save update</button>` : `<p style="font-size:13px;color:var(--muted);margin:0 0 14px">${{ "Awaiting Payment": "Waiting for the student to pay and upload a receipt.", "Payment Verification": "Check the receipt in Payment Verification.", "Clearance": "Waiting for the clearance offices.", "Pending Approval": "Waiting for the University Registrar's approval.", "Ready for Release": "Claim at the Release Desk with the student's QR stub.", "Released": "This request is complete.", "Rejected": "This request was rejected.", "Requirements Incomplete": "Waiting for the student to upload the missing file." }[r.status] || ""}</p>`}
    ${canReject ? `<button type="button" class="btn danger block" id="rej" style="margin-top:10px">Reject request</button>` : ""}
  </form></section></div></div>`;
  const act = document.getElementById("act");
  const sync = () => {
    if (!act) return;
    const a = act.value; document.getElementById("dateF").classList.toggle("hidden", a !== "adjust_date");
    rmL.textContent = a === "incomplete" ? "Missing requirement (required)" : a === "adjust_date" ? "Reason for the new date (required)" : "Remarks";
    rmH.textContent = a === "verify" ? "The fee is assessed from the document type and copies; the student is asked to pay." : a === "approve" ? "A one-time QR claim stub is sent to the student." : "";
  };
  if (act) { act.onchange = sync; sync(); }
  document.getElementById("ev").onsubmit = async e => {
    e.preventDefault();
    const a = act.value, body = { reference: r.id, action: a, remarks: rm.value.trim() };
    if (a === "adjust_date") { body.releaseDate = rd.value; body.reason = rm.value.trim(); }
    try { await api("request_action.php", { body }); toast("Update saved. The student was notified."); refreshCounts(); route(); } catch (x) { toast(x.message); }
  };
  const rej = document.getElementById("rej");
  if (rej) rej.onclick = () => {
    drawer("Reject request", esc(r.id) + " · " + esc(r.student), `<div class="f"><label for="rr">Reason (shown to the student)</label><textarea id="rr" maxlength="1000"></textarea></div>`,
      `<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn danger" id="rrGo">Reject request</button>`);
    rrGo.onclick = async () => { try { await api("request_action.php", { body: { reference: r.id, action: "reject", remarks: rr.value.trim() } }); closeDrawer(); toast("Request rejected."); refreshCounts(); route(); } catch (x) { toast(x.message); } };
  };
}

async function paymentsPage(v) {
  setTitle("Payment Verification", ["Payment Verification"]);
  const { payments } = await api("payments.php");
  const waiting = payments.filter(p => p.status === "For verification"), done = payments.filter(p => p.status !== "For verification");
  v.innerHTML = `<div class="head"><div><h2>Payment verification</h2><p>Match each receipt with the amount due before accepting it.</p></div></div>
  ${card("Waiting for verification", `${waiting.length} receipt${waiting.length === 1 ? "" : "s"}`, `<div class="tw"><table><thead><tr><th>Reference</th><th>Student</th><th>Method</th><th>Ref / OR no.</th><th>Due</th><th>Paid</th><th>Receipt</th><th></th></tr></thead><tbody>${waiting.map(p => `<tr><td><b>${esc(p.reference)}</b><br><small style="color:var(--muted)">${esc(p.document)}</small></td><td>${esc(p.student)}</td><td>${esc(p.method)}</td><td>${esc(p.referenceNo)}<br><small style="color:var(--muted)">${fDate(p.datePaid)}</small></td><td>${peso(p.amountDue)}</td><td style="color:${p.amountPaid < p.amountDue ? "var(--red)" : "inherit"}">${peso(p.amountPaid)}</td><td>${p.hasReceipt ? `<a href="api/file.php?receipt=${encodeURIComponent(p.reference)}" target="_blank" rel="noopener">${ic("eye")} View</a>` : "—"}</td><td class="num" style="white-space:nowrap"><button class="btn sm success" data-acc="${esc(p.reference)}">Accept</button> <button class="btn sm" data-ret="${esc(p.reference)}">Return</button></td></tr>`).join("") || '<tr><td colspan="8" class="empty">No receipts waiting.</td></tr>'}</tbody></table></div>`)}
  ${card("Recent decisions", "", `<div class="tw"><table><thead><tr><th>Reference</th><th>Student</th><th>Amount</th><th>Status</th><th>Remarks</th></tr></thead><tbody>${done.slice(0, 15).map(p => `<tr><td><b>${esc(p.reference)}</b></td><td>${esc(p.student)}</td><td>${peso(p.amountDue)}</td><td>${badge(p.status)}</td><td>${esc(p.remarks)}</td></tr>`).join("") || '<tr><td colspan="5" class="empty">None yet.</td></tr>'}</tbody></table></div>`)}`;
  v.querySelectorAll("[data-acc]").forEach(b => (b.onclick = async () => { try { await api("payments.php", { body: { reference: b.dataset.acc, decision: "accept" } }); toast("Payment accepted."); refreshCounts(); route(); } catch (x) { toast(x.message); } }));
  v.querySelectorAll("[data-ret]").forEach(b => (b.onclick = () => {
    drawer("Return receipt", esc(b.dataset.ret), `<div class="f"><label for="pr">Why is it returned? (shown to the student)</label><textarea id="pr" maxlength="500" placeholder="e.g. The amount paid is less than the fee."></textarea></div>`,
      `<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn danger" id="prGo">Return receipt</button>`);
    prGo.onclick = async () => { try { await api("payments.php", { body: { reference: b.dataset.ret, decision: "return", remarks: pr.value.trim() } }); closeDrawer(); toast("Receipt returned to the student."); refreshCounts(); route(); } catch (x) { toast(x.message); } };
  }));
}

async function approvalPage(v) {
  setTitle("Approval Queue", ["Approval Queue"]);
  const reqs = (await loadReqs()).filter(r => r.status === "Pending Approval");
  const can = APP.user.canApprove;
  v.innerHTML = `<div class="head"><div><h2>Approval queue</h2><p>Prepared documents waiting for the University Registrar's final approval. Approving issues the student's QR claim stub.</p></div></div>
  ${can ? "" : alertBox("info", "View only", "Only the University Registrar or an authorized delegate can approve. Ask the administrator to enable approval on your account.")}
  <section class="card">${can ? `<div class="batchbar hidden" id="bb"><span id="bbN"></span><button class="btn primary sm" id="bbGo">${ic("check")}Approve selected</button></div>` : ""}
  <div class="tw"><table><thead><tr>${can ? '<th style="width:36px"><input type="checkbox" id="all" aria-label="Select all"></th>' : ""}<th>Reference</th><th>Student</th><th>Document</th><th>Release date</th><th>Evaluator</th><th></th></tr></thead>
  <tbody>${reqs.map(r => `<tr>${can ? `<td><input type="checkbox" class="pick" value="${esc(r.id)}" aria-label="Select ${esc(r.id)}"></td>` : ""}<td><b>${esc(r.id)}</b></td><td>${esc(r.student)}<br><small style="color:var(--muted)">${esc(r.studentNumber)}</small></td><td>${esc(r.document)} × ${r.copies}</td><td>${fDate(r.releaseDate)}</td><td>${esc(r.evaluator || "—")}</td><td class="num" style="white-space:nowrap"><a class="btn sm" href="#/request/${encodeURIComponent(r.id)}">Review</a>${can ? ` <button class="btn sm success" data-ap="${esc(r.id)}">Approve</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="${can ? 7 : 6}" class="empty">Nothing waiting for approval.</td></tr>`}</tbody></table></div></section>`;
  if (!can) return;
  const picks = [...v.querySelectorAll(".pick")], bb = document.getElementById("bb");
  const upd = () => { const n = picks.filter(p => p.checked).length; bb.classList.toggle("hidden", !n); bbN.textContent = `${n} selected`; bbGo.innerHTML = `${ic("check")}Approve selected (${n})`; };
  picks.forEach(p => (p.onchange = upd));
  const all = document.getElementById("all"); if (all) all.onchange = () => { picks.forEach(p => (p.checked = all.checked)); upd(); };
  const approve = async refs => {
    try {
      const res = await api("approve_batch.php", { body: { references: refs } });
      toast(`${res.approved.length} approved${res.skipped.length ? `, ${res.skipped.length} skipped (no longer pending)` : ""}. QR claim stubs sent.`);
      refreshCounts(); route();
    } catch (x) { toast(x.message); }
  };
  bbGo.onclick = () => approve(picks.filter(p => p.checked).map(p => p.value));
  v.querySelectorAll("[data-ap]").forEach(b => (b.onclick = () => approve([b.dataset.ap])));
}

async function releasePage(v) {
  setTitle("Release Desk", ["Release Desk"]);
  v.innerHTML = `<div class="head"><div><h2>Release desk</h2><p>Scan or type the student's QR claim stub, check the ID, then release the document.</p></div></div>
  <div class="grid g2"><div>${card("Scan claim stub", "Use the camera or a USB QR scanner", `<div class="card-b">
    <form id="lk" class="toolbar"><div class="search" style="flex:1">${ic("qr")}<input class="ctl" id="code" placeholder="Scan or paste the claim code" autocomplete="off" style="width:100%"></div><button class="btn primary">Look up</button><button type="button" class="btn" id="cam">${ic("scan")}Camera</button></form>
    <video class="cam hidden" id="vid" playsinline muted></video><p id="camMsg" style="font-size:12px;color:var(--muted);margin:8px 0 0"></p></div>`)}<div id="res"></div></div>
  <div>${card("Release checklist", "", `<div class="card-b" style="font-size:13px;line-height:1.7;color:var(--body)">1. Scan the QR stub — it works once.<br>2. Check the claimant's valid ID against the record (and the authorization letter for a representative).<br>3. Have the claimant sign the receiving copy.<br>4. Select Release document. The student is notified.</div>`)}</div></div>`;
  let stream;
  const lookup = async code => {
    try {
      const d = await api("release_lookup.php?code=" + encodeURIComponent(code)), r = d.request;
      res.innerHTML = card(`${esc(r.id)} ${badge(r.status)}`, esc(r.document) + " × " + r.copies, `<div class="card-b"><div class="dl"><div><span>Student</span><b>${esc(r.student)}</b></div><div><span>Student number</span><b>${esc(r.studentNumber)}</b></div><div><span>Claimant</span><b>${r.claimant === "Self" ? "Student (self)" : "Authorized representative"}</b></div><div><span>Release date</span><b>${fDate(r.releaseDate)}</b></div></div>
      <div class="files" style="margin-top:16px">${d.files.map(f => filePreview({ ...f, name: "" })).join("")}</div>
      <div style="display:grid;gap:8px;margin:16px 0"><label class="check"><input type="checkbox" id="c1"> ID checked against the record</label><label class="check"><input type="checkbox" id="c2"> Receiving copy signed</label></div>
      <button class="btn success" id="relGo">Release document</button></div>`);
      relGo.onclick = async () => { try { await api("request_action.php", { body: { reference: r.id, action: "release", claimCode: code, idChecked: c1.checked, receivingSigned: c2.checked } }); toast(r.id + " released."); res.innerHTML = alertBox("success", "Released", `${esc(r.id)} was released to ${esc(r.claimant === "Self" ? r.student : "the representative")}.`); document.getElementById("code").value = ""; } catch (x) { toast(x.message); } };
    } catch (x) { res.innerHTML = alertBox("error", "Not found", esc(x.message)); }
  };
  lk.onsubmit = e => { e.preventDefault(); const c = document.getElementById("code").value.trim(); if (c) lookup(c); };
  cam.onclick = async () => {
    if (!("BarcodeDetector" in window)) { camMsg.textContent = "This browser can't read QR codes from the camera. Use a USB scanner or type the code."; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      vid.srcObject = stream; vid.classList.remove("hidden"); await vid.play(); camMsg.textContent = "Point the camera at the QR code…";
      const det = new BarcodeDetector({ formats: ["qr_code"] });
      const scan = async () => {
        if (!stream || !document.body.contains(vid)) return stopCam();
        const codes = await det.detect(vid).catch(() => []);
        if (codes.length) { document.getElementById("code").value = codes[0].rawValue; stopCam(); lookup(codes[0].rawValue); } else requestAnimationFrame(scan);
      };
      scan();
    } catch (x) { camMsg.textContent = "Camera not available: " + x.message; }
  };
  const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; vid.classList.add("hidden"); camMsg.textContent = ""; };
  window.addEventListener("hashchange", stopCam, { once: true });
}

async function reportsPage(v, from, to) {
  setTitle("Reports", ["Reports"]);
  const q = from && to ? `?from=${from}&to=${to}` : "";
  const d = await api("reports.php" + q);
  const bars = (list, color) => { const max = Math.max(1, ...list.map(x => x.count)); return `<div class="card-b"><div class="bars">${list.map(x => `<div class="bar-row"><span>${esc(x.label)}</span><div class="bar"><i style="width:${x.count / max * 100}%;background:${color || BAR_COLORS[TONE[x.label]] || "#2458A6"}"></i></div><b>${x.count}</b></div>`).join("") || '<p class="empty">No requests in this period.</p>'}</div></div>`; };
  v.innerHTML = `<div class="head"><div><h2>Reports</h2><p>Requests submitted from ${fDate(d.from)} to ${fDate(d.to)}.</p></div>
  <form class="toolbar" id="rf"><input class="ctl" type="date" id="f" value="${d.from}"><input class="ctl" type="date" id="t" value="${d.to}"><button class="btn">Apply</button><button type="button" class="btn" onclick="window.print()">Print</button></form></div>
  <div class="stats">${stat("Total requests", d.total, "In this period", "doc", "blue")}${stat("Released", d.released, `${d.releasedLate} after the release date`, "box", "green")}${stat("Paid", d.paidCount, peso(d.paidTotal) + " collected", "peso", "amber")}${stat("On-time release", d.released ? Math.round((d.released - d.releasedLate) / d.released * 100) + "%" : "—", "Released on or before the date", "clock", "teal")}</div>
  <div class="grid g2e">${card("By status", "", bars(d.byStatus))}${card("By document type", "", bars(d.byDocument, "#2458A6"))}</div>`;
  rf.onsubmit = e => { e.preventDefault(); go(`#/reports/${f.value}/${t.value}`); };
}
