// Clearance office pages (Accounting, OSA, Library, Department).
boot("office", [
  { id: "queue", icon: "shield", label: "Clearance Queue", count: "pending", tab: "Queue" },
  { id: "decided", icon: "checkc", label: "Decided", tab: "Decided" },
  { id: "notifications", icon: "bell", label: "Notifications", count: "unread", tab: "Alerts" },
  { id: "profile", icon: "user", label: "My Profile", tab: "Profile" },
], {
  queue: { render: v => queue(v, true) }, decided: { render: v => queue(v, false) },
  notifications: { render: renderNotifications }, profile: { render: renderProfile },
}, "Clearance", async () => ({ pending: (await api("clearance.php")).items.filter(c => c.status !== "Cleared" && c.requestStatus === "Clearance").length }));

async function queue(v, open) {
  const d = await api("clearance.php");
  const items = d.items.filter(c => open ? c.status !== "Cleared" && c.requestStatus === "Clearance" : c.status === "Cleared" || c.requestStatus !== "Clearance");
  const isAcc = items.some(c => c.balance !== null) || /Accounting/.test(d.office);
  setTitle(open ? "Clearance Queue" : "Decided", [d.office, open ? "Queue" : "Decided"]);
  const n = s => d.items.filter(c => c.status === s && c.requestStatus === "Clearance").length;
  v.innerHTML = `<div class="head"><div><h2>${esc(d.office)} clearance</h2><p>${open ? "Clear the student, or put the request on hold with a reason the student will see." : "Requests you have already decided."}</p></div></div>
  ${open ? `<div class="stats">${stat("Pending", n("Pending"), "Waiting for your decision", "clock", "amber")}${stat("On hold", n("On hold"), "Student must settle", "alert", "red")}${stat("Cleared", d.items.filter(c => c.status === "Cleared").length, "All time", "checkc", "green")}</div>` : ""}
  <section class="card"><div class="tw"><table><thead><tr><th>Reference</th><th>Student</th><th>Document</th>${isAcc ? "<th>Balance</th>" : ""}<th>Status</th><th>${open ? "" : "Request"}</th></tr></thead><tbody>
  ${items.map(c => `<tr><td><b>${esc(c.reference)}</b></td><td>${esc(c.student)}<br><small style="color:var(--muted)">${esc(c.studentNumber)} · ${esc(c.course)}</small></td><td>${esc(c.document)}</td>
  ${isAcc ? `<td style="color:${c.balance > 0 ? "var(--red)" : "var(--green)"};font-weight:600">${c.balance === null ? "—" : peso(c.balance)}</td>` : ""}
  <td>${badge(c.status)}${c.reason ? `<br><small style="color:var(--red)">${esc(c.reason)}</small>` : ""}</td>
  <td class="num" style="white-space:nowrap">${open ? `<button class="btn sm success" data-clear="${c.id}">Clear</button> <button class="btn sm" data-hold="${c.id}" data-ref="${esc(c.reference)}">Hold</button>` : badge(c.requestStatus)}</td></tr>`).join("") || `<tr><td colspan="${isAcc ? 6 : 5}" class="empty">${open ? "No requests waiting for your office." : "Nothing decided yet."}</td></tr>`}
  </tbody></table></div></section>`;
  v.querySelectorAll("[data-clear]").forEach(b => (b.onclick = async () => { try { await api("clearance.php", { body: { clearanceId: +b.dataset.clear, decision: "clear" } }); toast("Cleared."); refreshCounts(); route(); } catch (x) { toast(x.message); } }));
  v.querySelectorAll("[data-hold]").forEach(b => (b.onclick = () => {
    drawer("Put on hold", esc(b.dataset.ref), `<div class="f"><label for="hr">Reason (the student will see this)</label><textarea id="hr" maxlength="500" placeholder="e.g. Unreturned library book"></textarea></div>`,
      `<button class="btn" onclick="closeDrawer()">Cancel</button><button class="btn danger" id="hGo">Put on hold</button>`);
    hGo.onclick = async () => { try { await api("clearance.php", { body: { clearanceId: +b.dataset.hold, decision: "hold", reason: hr.value.trim() } }); closeDrawer(); toast("Put on hold. The student was notified."); refreshCounts(); route(); } catch (x) { toast(x.message); } };
  }));
}
