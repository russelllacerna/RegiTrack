// Sign-in: step 1 password, step 2 the 6-digit code sent by email.
const $ = id => document.getElementById(id);
$("logo1").outerHTML = LOGO;
$("f1").innerHTML = ic("doc"); $("f2").innerHTML = ic("clock"); $("f3").innerHTML = ic("bell");
$("iu").outerHTML = ic("user"); $("ip").outerHTML = ic("lock"); $("eye").innerHTML = ic("eye");
$("back").innerHTML = ic("left") + "Use a different account";
$("staffNote").innerHTML = ic("info") + "<div>Staff, clearance office and administrator accounts are created by the RegiTrack Administrator.</div>";
$("lockNote").innerHTML = ic("lock") + "<div>After 5 wrong codes you must sign in again. After 5 wrong passwords, sign-in is locked for 15 minutes and you get an email alert.</div>";

const remembered = localStorage.getItem("regitrackRemember");
if (remembered) { $("username").value = remembered; $("remember").checked = true; }
if (new URLSearchParams(location.search).get("expired")) msg("msg", "You were signed out after 15 minutes without activity. Please sign in again.");
if (new URLSearchParams(location.search).get("registered")) msg("msg", "Account created. Sign in with your new username and password.", true);

function msg(id, t, ok) { $(id).textContent = t || ""; $(id).className = "msg" + (ok ? " ok" : ""); }
async function post(path, body) {
  let res;
  try { res = await fetch("api/" + path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw new Error("Cannot reach the server. Open RegiTrack through XAMPP (http://localhost/regitrack/)."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data;
}
$("eye").onclick = () => { const p = $("password"); p.type = p.type === "password" ? "text" : "password"; $("eye").setAttribute("aria-label", p.type === "password" ? "Show password" : "Hide password"); };
$("forgot").onclick = e => { e.preventDefault(); msg("msg", "Please ask the Registrar's Office to reset your password. Self-service reset is planned.", true); };

// six code boxes with auto-advance and paste support
$("otp").innerHTML = Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" aria-label="Digit ${i + 1}" autocomplete="${i ? "off" : "one-time-code"}">`).join("");
const boxes = [...$("otp").querySelectorAll("input")];
boxes.forEach((b, i) => {
  b.addEventListener("input", () => {
    const d = b.value.replace(/\D/g, "");
    if (d.length > 1) { d.split("").slice(0, 6 - i).forEach((c, k) => (boxes[i + k].value = c)); boxes[Math.min(5, i + d.length)].focus(); }
    else { b.value = d; if (d && i < 5) boxes[i + 1].focus(); }
    if (boxes.every(x => x.value)) $("otpForm").requestSubmit();
  });
  b.addEventListener("paste", e => {
    const d = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
    if (!d) return; e.preventDefault();
    d.split("").forEach((c, k) => { if (boxes[k]) boxes[k].value = c; });
    boxes[Math.min(5, d.length)].focus();
    if (boxes.every(x => x.value)) $("otpForm").requestSubmit();
  });
  b.addEventListener("keydown", e => { if (e.key === "Backspace" && !b.value && i) boxes[i - 1].focus(); });
});
let timer;
function startTimer() {
  clearInterval(timer); let left = 300;
  const tick = () => { $("timer").textContent = left > 0 ? `Code expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Code expired — resend a new one."; left--; };
  tick(); timer = setInterval(tick, 1000);
}
function showDev(code) {
  $("devCode").classList.toggle("hidden", !code);
  if (code) $("devCode").innerHTML = ic("alert") + `<div><b>Development mode — email is not configured</b>Your code is <b style="display:inline;font-size:16px;letter-spacing:.15em">${code}</b>. It was also written to storage/mail_outbox.log.</div>`;
}
function step(s) { $("loginForm").classList.toggle("hidden", s !== "login"); $("otpForm").classList.toggle("hidden", s !== "otp"); }

$("loginForm").onsubmit = async e => {
  e.preventDefault(); msg("msg", "");
  const u = $("username").value.trim().toLowerCase(), p = $("password").value;
  if (!u || !p) return msg("msg", "Enter your username or student number and your password.");
  $("loginBtn").disabled = true;
  try {
    const r = await post("login.php", { username: u, password: p });
    if ($("remember").checked) localStorage.setItem("regitrackRemember", u); else localStorage.removeItem("regitrackRemember");
    $("password").value = ""; $("otpEmail").textContent = r.email; showDev(r.devCode);
    boxes.forEach(b => (b.value = "")); msg("otpMsg", ""); step("otp"); startTimer(); boxes[0].focus();
  } catch (err) { msg("msg", err.message); }
  finally { $("loginBtn").disabled = false; }
};
$("otpForm").onsubmit = async e => {
  e.preventDefault();
  const code = boxes.map(b => b.value).join("");
  if (!/^\d{6}$/.test(code)) return msg("otpMsg", "Enter all 6 digits.");
  $("otpBtn").disabled = true;
  try {
    const { user } = await post("verify_otp.php", { code });
    sessionStorage.setItem(ACTOR_KEY, JSON.stringify(user)); // display only; the server session decides access
    msg("otpMsg", "Signed in. Opening your dashboard…", true);
    location.href = { admin: "admin-dashboard.html", registrar: "registrar-dashboard.html", student: "student-dashboard.html", office: "office-dashboard.html" }[user.role];
  } catch (err) {
    msg("otpMsg", err.message); boxes.forEach(b => (b.value = "")); boxes[0].focus();
    if (/sign in again/i.test(err.message)) setTimeout(() => step("login"), 1500);
  } finally { $("otpBtn").disabled = false; }
};
$("resend").onclick = async e => { e.preventDefault(); try { const r = await post("resend_otp.php", {}); showDev(r.devCode); startTimer(); msg("otpMsg", "A new code was sent.", true); } catch (err) { msg("otpMsg", err.message); } };
$("back").onclick = e => { e.preventDefault(); clearInterval(timer); step("login"); };
