// Student pages.
const ACT_STATUSES = ["Released", "Rejected"];
let docTypes = null;

boot("student", [
  { id: "dashboard", icon: "home", label: "Dashboard", tab: "Home" },
  { id: "new", icon: "plus", label: "New Request", tab: "Request" },
  { id: "requests", icon: "list", label: "My Requests", tab: "Requests" },
  { id: "notifications", icon: "bell", label: "Notifications", count: "unread", tab: "Alerts" },
  { id: "profile", icon: "user", label: "My Profile" },
], {
  dashboard: { render: dashboard },
  new: { render: newRequest },
  submitted: { render: submitted, nav: "new" },
  requests: { render: myRequests },
  request: { render: requestDetail, nav: "requests" },
  notifications: { render: renderNotifications },
  profile: { render: renderProfile },
}, "Home");

function actionText(r) {
  if (r.status === "Awaiting Payment") return ["warn", "Payment needed", `Your request ${esc(r.id)} passed verification. Pay the assessed fee of ${peso(r.amountDue)} and upload your receipt to continue.`, "Upload payment"];
  if (r.status === "Requirements Incomplete") return ["error", "Action needed", `${esc(r.notes || "A requirement is missing")} — ${esc(r.id)}.`, "Upload file"];
  if (r.status === "Ready for Release") return ["success", "Ready for release", `${esc(r.document)} (${esc(r.id)}) can be claimed on or after ${fDate(r.releaseDate)}. Show your QR claim stub.`, "Show claim stub"];
  return null;
}

async function dashboard(v) {
  const me = APP.me || await api("me.php");
  setTitle("Dashboard", ["Dashboard"]);
  const { requests } = await api("requests.php");
  const active = requests.filter(r => !ACT_STATUSES.includes(r.status));
  const actions = requests.map(r => [r, actionText(r)]).filter(x => x[1]);
  const hour = new Date().getHours(), greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  v.innerHTML = `<div class="head"><div><h2>${greet}, ${esc(me.user.name.split(" ")[0])}</h2><p>Here's where your document requests stand today.</p></div><a class="btn primary lg" href="#/new">${ic("plus")}New request</a></div>
  ${actions.map(([r, [k, t, m, b]]) => alertBox(k, t, m, `<a class="btn sm" href="#/request/${encodeURIComponent(r.id)}">${b}</a>`)).join("")}
  <div class="stats">${stat("Active requests", active.length, "Not yet released", "doc", "blue")}${stat("Action needed", actions.filter(a => a[1][0] !== "success").length, "Payment or requirement", "alert", "red")}${stat("Ready for release", requests.filter(r => r.status === "Ready for Release").length, "Bring your valid ID", "checkc", "green")}${stat("Released", requests.filter(r => r.status === "Released").length, "Completed requests", "box", "violet")}</div>
  ${card("Recent requests", "Keep your reference number for follow-ups.", `<div class="tw"><table><thead><tr><th>Reference</th><th>Document</th><th>Status</th><th>Release date</th><th></th></tr></thead><tbody>${requests.slice(0, 5).map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.document)}</td><td>${badge(r.status)}</td><td>${fDate(r.releaseDate)}</td><td class="num"><a class="btn sm" href="#/request/${encodeURIComponent(r.id)}">View</a></td></tr>`).join("") || '<tr><td colspan="5" class="empty">You have no requests yet. Select New request to start.</td></tr>'}</tbody></table></div>`, '<a href="#/requests" style="font-size:13px;font-weight:600">View all</a>')}`;
}

async function newRequest(v) {
  setTitle("New Request", ["New Request"]);
  const me = APP.me || await api("me.php"), p = me.profile;
  docTypes = docTypes || (await api("document_types.php")).documentTypes;
  v.innerHTML = `<div class="head"><div><h2>New document request</h2><p>Your student details come from your registered profile. Fees and processing times are set by the Registrar's Office.</p></div></div>
  <form id="rf" novalidate><div class="grid g2">
  <div>
    ${card("1 · Requested document", "", `<div class="card-b"><div class="fields">
      <div class="f full"><label for="dt">Requested document *</label><select id="dt">${docTypes.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select><div class="hint" id="dtInfo"></div></div>
      <div class="f"><label for="purpose">Purpose of request *</label><input id="purpose" maxlength="255" placeholder="e.g. Employment"></div>
      <div class="f"><label for="copies">Copies *</label><input id="copies" type="number" min="1" max="10" value="1"></div>
      <div class="f full"><label for="notes">Additional notes</label><textarea id="notes" maxlength="1000" placeholder="Optional"></textarea></div></div></div>`)}
    ${card("2 · Supporting requirements", "Files are checked, limited to 5 MB, and encrypted when stored.", `<div class="card-b"><div class="fields">
      <div class="f full"><span class="lbl">Who will claim the document? *</span><div class="radios"><label><input type="radio" name="cl" value="Self" checked> Myself</label><label><input type="radio" name="cl" value="Representative"> An authorized representative</label></div></div>
      <div class="f full"><span class="lbl">Your valid ID *</span>${dropField("validId", "Drag your valid ID here, or browse")}</div>
      <div class="f rep hidden"><span class="lbl">Authorization letter *</span>${dropField("authLetter", "Authorization letter")}</div>
      <div class="f rep hidden"><span class="lbl">Representative's valid ID *</span>${dropField("repId", "Representative's ID")}</div></div></div>`)}
  </div>
  <div>
    ${card("Student information", "From your profile", `<div class="card-b"><div class="dl" style="grid-template-columns:1fr">
      <div><span>Full name</span><b>${esc(me.user.name)}</b></div><div><span>Student number</span><b>${esc(p.studentNumber)}</b></div>
      <div><span>Course / program</span><b>${esc(p.course)}</b></div><div><span>Years attended</span><b>${esc(p.yearAttended)}</b></div>
      <div><span>Program level</span><b>${esc(p.programLevel)}${p.coordinator ? " · " + esc(p.coordinator) : ""}</b></div></div></div>`)}
    ${card("Fee estimate", "", `<div class="card-b" id="fee"></div>`)}
    <section class="card"><div class="card-b"><label class="check"><input type="checkbox" id="consent"> I agree that the Registrar's Office will process the information and files in this request to act on it, in accordance with the Data Privacy Act of 2012.</label>
    <p class="msg" id="err" style="color:var(--red);font-size:13px;margin:12px 0 0"></p>
    <button class="btn primary lg block" id="sb" style="margin-top:14px">Submit request</button></div></section>
  </div></div></form>`;
  ["validId", "authLetter", "repId"].forEach(wireDrop);
  const upd = () => {
    const d = docTypes.find(x => x.id === +dt.value), c = Math.max(1, +copies.value || 1);
    document.getElementById("dtInfo").textContent = `${d.processingDays} working days to prepare${d.requiresClearance ? " · needs clearance from Accounting, OSA, Library and Department" : ""}`;
    document.getElementById("fee").innerHTML = `<div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0"><span>${esc(d.name)} × ${c}</span><span>${peso(d.fee * c)}</span></div>
    <div style="border-top:1px solid var(--line);margin-top:8px;padding-top:10px;display:flex;justify-content:space-between;font-weight:700"><span>Estimated total</span><span>${peso(d.fee * c)}</span></div>
    <p style="font-size:12px;color:var(--muted);margin:10px 0 0">You pay after the evaluator verifies your request. You'll be notified in the system and by email.</p>`;
  };
  dt.onchange = upd; copies.oninput = upd; upd();
  document.querySelectorAll("input[name=cl]").forEach(r => (r.onchange = () => document.querySelectorAll(".rep").forEach(x => x.classList.toggle("hidden", r.value !== "Representative" || !r.checked))));
  document.getElementById("rf").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(), err = document.getElementById("err");
    fd.append("documentTypeId", dt.value); fd.append("copies", copies.value); fd.append("purpose", purpose.value.trim()); fd.append("notes", notes.value.trim());
    fd.append("claimant", document.querySelector("input[name=cl]:checked").value);
    if (consent.checked) fd.append("privacyConsent", "1");
    ["validId", "authLetter", "repId"].forEach(id => { const f = document.getElementById(id).files[0]; if (f) fd.append(id, f); });
    sb.disabled = true; err.textContent = "";
    try { const r = await api("requests.php", { form: fd }); refreshCounts(); go("#/submitted/" + encodeURIComponent(r.reference)); }
    catch (x) { err.textContent = x.message; sb.disabled = false; }
  };
}

async function submitted(v, ref) {
  setTitle("New Request", ["New Request", "Submitted"]);
  const { request: r } = await api("request_detail.php?ref=" + encodeURIComponent(ref));
  v.innerHTML = `<div class="ok-card"><div class="tick">${ic("check")}</div><h2 style="margin:0 0 6px">Request submitted!</h2>
  <p style="color:var(--muted);margin:0">Your request has been sent to the Registrar's Office for evaluation.</p>
  <div class="refbox"><small>YOUR REFERENCE NUMBER</small><b>${esc(r.id)}</b></div>
  <ul class="kv"><li><span>Document</span><b>${esc(r.document)}</b></li><li><span>Copies</span><b>${r.copies}</b></li><li><span>Submitted</span><b>${fDate(r.submitted)}</b></li><li><span>Status</span>${badge(r.status)}</li></ul>
  <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn primary" href="#/request/${encodeURIComponent(r.id)}">Track this request</a><a class="btn" href="#/dashboard">Back to dashboard</a></div>
  <p style="font-size:12px;color:var(--muted);margin:18px 0 0">You'll be notified here and by email when the status changes.</p></div>`;
}

let reqState = { tab: "all", q: "", type: "", status: "", sort: "new", page: 1 };
async function myRequests(v) {
  setTitle("My Requests", ["My Requests"]);
  const { requests } = await api("requests.php");
  const tabs = { all: () => true, active: r => !ACT_STATUSES.includes(r.status), released: r => r.status === "Released", rejected: r => r.status === "Rejected" };
  const draw = () => {
    const s = reqState, list = requests.filter(tabs[s.tab]).filter(r => (!s.type || r.document === s.type) && (!s.status || r.status === s.status) && (r.id + " " + r.document).toLowerCase().includes(s.q.toLowerCase()))
      .sort((a, b) => s.sort === "new" ? b.submitted.localeCompare(a.submitted) : a.submitted.localeCompare(b.submitted));
    const pg = paginate(list, s.page);
    v.querySelector("#rows").innerHTML = pg.rows.map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.document)}</td><td>${fDate(r.submitted)}</td><td>${badge(r.status)}</td><td>${fDate(r.releaseDate)}</td>
      <td class="num">${["Requirements Incomplete", "Awaiting Payment"].includes(r.status) ? `<a class="btn sm danger" href="#/request/${encodeURIComponent(r.id)}">${r.status === "Awaiting Payment" ? "Pay" : "Upload"}</a>` : `<a class="btn sm" href="#/request/${encodeURIComponent(r.id)}">View</a>`}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">No requests match.</td></tr>';
    v.querySelector("#pager").innerHTML = pagerHtml(pg, "requests");
    v.querySelectorAll("[data-pg]").forEach(b => (b.onclick = () => { reqState.page = +b.dataset.pg; draw(); }));
    v.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === s.tab));
  };
  const types = [...new Set(requests.map(r => r.document))];
  v.innerHTML = `<div class="head"><div><h2>My requests</h2><p>All your active and previous document requests.</p></div><a class="btn primary lg" href="#/new">${ic("plus")}New request</a></div>
  <div class="tabs" role="tablist">${Object.keys(tabs).map(t => `<button data-t="${t}" role="tab">${t[0].toUpperCase() + t.slice(1)} <span class="n">${requests.filter(tabs[t]).length}</span></button>`).join("")}</div>
  <div class="toolbar" style="margin-bottom:16px"><div class="search">${ic("search")}<input class="ctl" id="q" placeholder="Search reference or document" value="${esc(reqState.q)}"></div>
  <select class="ctl" id="ft"><option value="">All document types</option>${types.map(t => `<option ${reqState.type === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
  <select class="ctl" id="fs"><option value="">Any status</option>${STATUS_ORDER.map(t => `<option ${reqState.status === t ? "selected" : ""}>${t}</option>`).join("")}</select>
  <select class="ctl" id="so"><option value="new">Date: Newest first</option><option value="old" ${reqState.sort === "old" ? "selected" : ""}>Date: Oldest first</option></select></div>
  <section class="card"><div class="tw"><table><thead><tr><th>Reference</th><th>Document</th><th>Date submitted</th><th>Status</th><th>Release date</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></section><div id="pager"></div>`;
  v.querySelectorAll(".tabs button").forEach(b => (b.onclick = () => { reqState.tab = b.dataset.t; reqState.page = 1; draw(); }));
  q.oninput = () => { reqState.q = q.value; reqState.page = 1; draw(); };
  ft.onchange = () => { reqState.type = ft.value; reqState.page = 1; draw(); };
  fs.onchange = () => { reqState.status = fs.value; reqState.page = 1; draw(); };
  so.onchange = () => { reqState.sort = so.value; draw(); };
  draw();
}

async function requestDetail(v, ref) {
  const d = await api("request_detail.php?ref=" + encodeURIComponent(ref)), r = d.request;
  setTitle("Request Details", ["My Requests", r.id]);
  let action = "";
  if (r.status === "Requirements Incomplete") {
    const last = [...d.history].reverse().find(h => h.status === "Requirements Incomplete");
    action = `<div class="pend"><h3>${ic("alert")}Pending requirement</h3><small style="color:var(--muted);font-size:12px">From your evaluator${last ? " · " + fDT(last.at) : ""}</small>
    <div class="q">“${esc(r.notes)}”</div><form id="upf"><div class="fields"><div class="f"><label for="ut">Kind of file</label><select id="ut"><option>Valid ID</option><option>Authorization Letter</option><option>Representative ID</option></select></div><div></div>
    <div class="f full">${dropField("uf", "Drag the new file here, or browse")}</div></div>
    <div style="display:flex;gap:14px;align-items:center;margin-top:14px;flex-wrap:wrap"><button class="btn primary">${ic("upload")}Upload file</button><span style="font-size:12px;color:var(--muted)">Your request returns to Verification after you upload.</span></div></form></div>`;
  } else if (r.status === "Awaiting Payment") {
    const p = d.payment;
    action = `<div class="pend amber"><h3>${ic("peso")}Payment required</h3><small style="color:var(--muted);font-size:12px">Pay ${peso(p.amountDue)}, then upload your receipt. Staff usually check it within one working day.</small>
    ${p.status === "Returned" ? alertBox("error", "Your last receipt was returned", esc(p.remarks)) : ""}
    <form id="payf" style="margin-top:16px"><span class="lbl" style="font-size:13px;font-weight:600;display:block;margin-bottom:6px">1 · How did you pay? *</span>
    <div class="methods" role="radiogroup">${[["GCash", "Send to the PCU GCash account"], ["Bank transfer", "Online or over the counter"], ["PCU Cashier", "Pay on campus, keep the OR"]].map(([m, s], i) => `<label><input type="radio" name="pm" value="${m}" ${i ? "" : "checked"}><b>${m}</b><small>${s}</small></label>`).join("")}</div>
    <div class="fields" style="margin-top:16px"><div class="f"><label for="pa">Amount paid *</label><input id="pa" type="number" step="0.01" min="0" value="${p.amountDue}"></div>
    <div class="f"><label for="pr">Reference / OR number *</label><input id="pr" maxlength="50" placeholder="e.g. 1029384756"></div>
    <div class="f"><label for="pd">Date paid *</label><input id="pd" type="date" max="${today()}" value="${today()}"></div><div></div>
    <div class="f full"><span class="lbl">2 · Upload your receipt *</span>${dropField("rc", "Drag your receipt here, or browse", "GCash screenshot, bank slip, or Cashier OR · JPG, PNG or PDF · up to 5 MB")}</div>
    <label class="check full"><input type="checkbox" id="pc"> I confirm this receipt is for this request and the details above are correct.</label></div>
    <div style="margin-top:16px"><button class="btn primary">Submit payment</button></div></form></div>`;
  } else if (r.status === "Payment Verification") {
    action = `<div class="pend amber"><h3>${ic("clock")}Payment under verification</h3><p style="font-size:13px;margin:6px 0 0;color:var(--body)">Registrar staff are checking your receipt. You'll be notified when it's accepted.</p></div>`;
  } else if (d.claimCode) {
    action = `<div class="pend green"><h3>${ic("qr")}Ready for release — QR claim stub</h3><div class="qr" style="margin-top:12px">${qrSvg(d.claimCode, 210)}<div class="code">${esc(r.id)}</div>
    <p style="font-size:13px;color:var(--body);max-width:420px;margin:0">Show this at the Registrar's release desk on or after <b>${fDate(r.releaseDate)}</b> with ${r.claimant === "Self" ? "your valid ID" : "the authorization letter and both valid IDs"}. The code works once; don't post it online.</p>
    <button class="btn no-print" onclick="window.print()">Print or save as PDF</button></div></div>`;
  } else if (r.status === "Rejected") {
    action = alertBox("error", "Request rejected", esc(r.notes || "See the status history for the reason."));
  }
  v.innerHTML = `<a class="back" href="#/requests">${ic("left")}My requests</a>
  <div class="title-row"><h2>${esc(r.document)}</h2>${badge(r.status)}</div>
  <p class="sub">Reference ${esc(r.id)} · Submitted ${fDate(r.submitted)}${r.evaluator ? " · Evaluator: " + esc(r.evaluator) : ""}</p>
  <div class="grid g2"><div>${action}
    ${card("Request details", "", `<div class="card-b"><div class="dl">
      <div><span>Purpose</span><b>${esc(r.purpose)}</b></div><div><span>Release date</span><b>${r.releaseDate ? fDate(r.releaseDate) : "Not yet set"}</b></div>
      <div><span>Student number</span><b>${esc(r.studentNumber)}</b></div><div><span>Course / program</span><b>${esc(r.course)}</b></div>
      <div><span>Years attended</span><b>${esc(r.yearAttended)}</b></div><div><span>Claimed by</span><b>${r.claimant === "Self" ? "Student (self)" : "Authorized representative"}</b></div>
      <div><span>Copies</span><b>${r.copies}</b></div><div><span>Fee</span><b>${peso(r.fee * r.copies)}</b></div></div>
      ${r.releaseReason ? `<p style="font-size:13px;color:var(--body);margin:14px 0 0">Release date changed: ${esc(r.releaseReason)}</p>` : ""}
      <div style="margin-top:16px"><span style="font-size:12px;color:var(--muted)">Attachments</span>${d.files.map(f => `<div style="margin-top:6px"><a href="api/file.php?attachment=${f.id}" target="_blank" rel="noopener">${ic("image")} ${esc(f.name || f.type)}</a> <small style="color:var(--muted)">${esc(f.type)}</small></div>`).join("")}</div></div>`)}
    <div class="grid g2e">${card("Payment", "", paymentDL(d.payment, r.id))}${card("Clearance", "Accounting, OSA, Library, Department", clearanceList(d.clearances))}</div>
  </div>
  <div>${card("Request status", "", `<div class="card-b">${timeline(r, d.history)}</div>`)}</div></div>`;
  ["uf", "rc"].forEach(wireDrop);
  const upf = document.getElementById("upf");
  if (upf) upf.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(); fd.append("reference", r.id); fd.append("attachmentType", ut.value);
    if (uf.files[0]) fd.append("file", uf.files[0]);
    try { await api("request_upload.php", { form: fd }); toast("File uploaded. Your request is back in Verification."); route(); } catch (x) { toast(x.message); }
  };
  const payf = document.getElementById("payf");
  if (payf) payf.onsubmit = async e => {
    e.preventDefault();
    if (!pc.checked) return toast("Please confirm the payment details.");
    const fd = new FormData(); fd.append("reference", r.id); fd.append("method", document.querySelector("input[name=pm]:checked").value);
    fd.append("amountPaid", pa.value); fd.append("referenceNo", pr.value.trim()); fd.append("datePaid", pd.value); if (rc.files[0]) fd.append("receipt", rc.files[0]);
    try { await api("payment_submit.php", { form: fd }); toast("Payment submitted for verification."); route(); } catch (x) { toast(x.message); }
  };
}
