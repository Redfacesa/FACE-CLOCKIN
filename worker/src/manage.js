import { can } from "./auth.js";
import { faceCapture } from "./faceui.js";
import { rands } from "./payroll.js";
import { INDUSTRIES, PLANS } from "./platform.js";
import { BRAND } from "./brand.js";
import { INDUSTRY_PACKS, INDUSTRY_TEMPLATE_IDS } from "./industry-templates.js";
import { PACKAGE_INCLUDES, PRICING, billedSeats, monthlyZarLabel, setupProductLabel, subscriptionProductLabel } from "./pricing.js";

/** Expandable admin nav groups: Overview, Face Log, Employees, Access, Reports, Settings (+ Operations). */
const NAV_GROUPS = [
 {
 id: "overview",
 label: "Overview",
 items: [
 ["Dashboard", "/app", "overview"],
 ["Attendance overview", "/app/attendance", "attendance"],
 ["Attendance report", "/app/reports", "reports"],
 ],
 },
 {
 id: "facelog",
 label: "Face Log",
 essential: true,
 items: [
 ["Face Clock", "/app/face", "face"],
 ["Stations", "/app/stations", "stations"],
 ],
 },
 {
 id: "employees",
 label: "Employees",
 items: [
 ["People", "/app/employees", "employees"],
 ["Shifts", "/app/shifts", "shifts"],
 ["Leave", "/app/leave", "leave"],
 ],
 },
 {
 id: "access",
 label: "Access Management",
 items: [
 ["NFC & QR", "/app/access", "credentials"],
 ["Sites & Zones", "/app/zones", "zones"],
 ["Visitors", "/app/visitors", "visitors"],
 ],
 },
 {
 id: "operations",
 label: "Operations",
 items: [
 ["Jobs", "/app/jobs", "jobs"],
 ["Assets", "/app/assets", "assets"],
 ],
 },
 {
 id: "reports",
 label: "Reports",
 items: [
 ["Audit trail", "/app/audit", "audit"],
 ],
 },
 {
 id: "settings",
 label: "Settings",
 items: [
 ["Billing", "/app/billing", "billing"],
 ["Settings", "/app/settings", "settings"],
 ],
 },
];

const NAV = NAV_GROUPS.flatMap((group) => group.items);

export function homePage() {
 return shell("Redface Workforce", `
 <main class="gate">
 <p class="mark">CLOK <em>IT</em></p>
 <p class="sub">WORKFORCE</p>
 <h1>Attendance. Controlled.</h1>
 <p class="lead">A private workspace for each company. Employees clock in on their station. Administrators manage the workforce.</p>
 <p class="row"><a class="button" href="/signup">Register a company</a><a class="button quiet" href="/login">Sign in</a></p>
 </main>`);
}

export function signupPage({ error = "", values = {} } = {}) {
 const industries = INDUSTRIES.map((industry) => `<option ${values.industry === industry ? "selected" : ""}>${escapeHtml(industry)}</option>`).join("");
 const plans = Object.entries(PLANS).map(([id, plan]) => `<label class="choice"><input type="radio" name="plan" value="${id}" ${(!values.plan && id === "starter") || values.plan === id ? "checked" : ""}><span><strong>${plan.label}</strong><small>${plan.limit} employees</small></span></label>`).join("");
 return shell("Register", `
 <main class="gate">
 <p class="mark">CLOK <em>IT</em></p>
 <h1>Open a company workspace</h1>
 <p class="lead">You become the primary owner. We email a verification link first. Verifying the email and activating the workspace are separate steps, and sign-in opens only after both.</p>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <form method="post" action="/signup">
 <label>Company name<input name="companyName" required value="${escapeHtml(values.companyName ?? "")}"></label>
 <label>Industry<select name="industry">${industries}</select></label>
 <label>Registration number<input name="registrationNumber" value="${escapeHtml(values.registrationNumber ?? "")}"></label>
 <label>Address<input name="address" value="${escapeHtml(values.address ?? "")}"></label>
 <label>Phone<input name="phone" value="${escapeHtml(values.phone ?? "")}"></label>
 <label>Primary administrator<input name="ownerName" required value="${escapeHtml(values.ownerName ?? "")}"></label>
 <label>Email<input name="email" type="email" required value="${escapeHtml(values.email ?? "")}"></label>
 <label>Password<input name="password" type="password" required minlength="8"></label>
 <fieldset><legend>Subscription</legend><div class="plans">${plans}</div></fieldset>
 <button class="button" type="submit">Create workspace</button>
 </form>
 </main>`);
}

export function loginPage({ error = "" } = {}) {
 return shell("Sign in", `
 <main class="gate gate-login">
 <p class="mark">CLOK <em>IT</em></p>
 <h1>Company sign in</h1>
 <p class="lead">Opens your workspace for Face Clock, stations, employees, and attendance.</p>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <form id="login-form" class="auth-form" method="post" action="/login">
 <section id="login-edit">
 <label>Email<input name="email" type="email" required autocomplete="username"></label>
 <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
 <button class="button button-block" type="submit">Sign in</button>
 </section>
 </form>
 </main>`);
}

export function pendingPage({ email, warning = "", verifyLink = "" }) {
 return shell("Check your email", `
 <main class="gate">
 <p class="mark">CLOK <em>IT</em></p>
 <h1>Check your email</h1>
 <p class="lead">We sent a verification link from info@redface.co.za to <strong>${escapeHtml(email)}</strong>.</p>
 <ol class="lead" style="padding-left:1.2em">
 <li>Open the email and tap the verification link, or use the on-page link below if Gmail is slow.</li>
 <li>Sign in with that same email.</li>
 <li>Pay setup (${setupProductLabel()}) for up to ${PRICING.includedSeats} employees, then compulsory monthly maintenance (${subscriptionProductLabel()}). Package includes NFC access card, business card, and review card. Extra seats add ${PRICING.perSeatZar} / mo. Then Red Face unlocks.</li>
 </ol>
 ${verifyLink ? `<p class="lead"><a class="button" href="${escapeHtml(verifyLink)}">Verify email now</a></p>
 <p class="muted">Keep this tab open. The same link is in the email from info@redface.co.za.</p>` : ""}
 <p class="muted">Check spam and Promotions if it is not in your inbox within a minute.</p>
 ${warning ? `<p class="error">${escapeHtml(warning)}</p>` : ""}
 <form method="post" action="/signup/resend"><input type="hidden" name="email" value="${escapeHtml(email)}"><button class="button quiet" type="submit">Send the email again</button></form>
 </main>`);
}

export function verifyPage({ companyName, token, verified = false, error = "" }) {
 return shell("Verify email", `
 <main class="gate">
 <p class="mark">CLOK <em>IT</em></p>
 <h1>${verified ? "Email verified" : "Verify email"}</h1>
 <p class="lead">${verified ? `${escapeHtml(companyName)} email is confirmed. Sign in, pay setup if required (NFC cards, business cards, Google review, QR, monthly reports), then Red Face unlocks clocking.` : `Confirm this address for ${escapeHtml(companyName)}. Payment and Red Face review come next.`}</p>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 ${verified ? `<p><a class="button" href="/login">Business login</a></p>` : `<p><a class="button" href="/verify/${encodeURIComponent(token)}">Verify email</a></p>`}
 </main>`);
}

export function activatedPage() {
 return shell("Workspace active", `
 <main class="gate">
 <p class="mark">CLOK <em>IT</em></p>
 <h1>Workspace active</h1>
 <p class="lead">The email is verified and the company workspace is active. You can sign in.</p>
 <p><a class="button" href="/login">Sign in</a></p>
 </main>`);
}

export function overviewPage({ user, board, workDate }) {
 const max = Math.max(1, ...board.week.map((day) => day.punches));
 const paid = Boolean(user.paid_at);
 const active = user.company_status === "active";
 const total = board.rows.length;
 const present = board.clockedIn + board.clockedOut;
 const rate = total ? Math.round((present / total) * 100) : 0;
 return app(user, "Overview", `
 <header class="head"><div><p class="eyebrow">Command centre</p><h1>${escapeHtml(user.company_name)}</h1><p class="muted">${escapeHtml(workDate)} · workforce status</p></div>
 <p class="row"><a class="button" href="/app/face">Face Clock</a><a class="button quiet" href="/app/employees">Add people</a></p></header>
 <section class="stats stats-command">
 ${stat("Employees", total)}
 ${stat("Clocked in", board.clockedIn)}
 ${stat("Absent", board.absent)}
 ${stat("Late", board.late)}
 ${stat("Workspace", active ? "Active" : escapeHtml(user.company_status || "Pending"))}
 </section>
 <section class="metric-pair">
 <article class="card metric-card">
 <p class="eyebrow">Attendance summary</p>
 <p class="metric-value">${rate}<span>%</span></p>
 <p class="muted">Attendance rate today · ${present} of ${total} marked</p>
 <p class="row"><a class="button quiet" href="/app/attendance">Open board</a><a class="button quiet" href="/app/reports">Full report</a></p>
 </article>
 <article class="card metric-card">
 <p class="eyebrow">Clock-in activity</p>
 <p class="metric-value">${board.clockedIn}</p>
 <p class="muted">Employees currently clocked in · ${board.late} late</p>
 <p class="row"><a class="button quiet" href="/app/face">Register faces</a><a class="button quiet" href="/app/stations">Stations</a></p>
 </article>
 </section>
 ${active ? "" : `<section class="card compact"><p class="eyebrow">Access pipeline</p><h2>Workspace not open yet</h2><p class="muted">${paid ? "Setup is paid. Red Face still needs to approve before stations go live." : "Pay setup on Billing, then Red Face reviews and unlocks."}</p><p class="row">${paid ? "" : `<a class="button" href="/app/billing">Pay setup</a>`}<a class="button quiet" href="/app/settings">Company details</a></p></section>`}
 <section class="split">
 <div class="card compact">
 <div class="card-head"><h2>Live attendance</h2><a class="muted" href="/app/attendance">View all</a></div>
 <div class="attend-grid compact">${board.rows.slice(0, 6).map((row) => attendBlock(row)).join("") || "<p class='muted'>No employees yet.</p>"}</div>
 </div>
 <div class="card compact">
 <div class="card-head"><h2>Recent activity</h2></div>
 <table class="dense">${board.activity.slice(0, 8).map((event) => `<tr><td>${escapeHtml(event.name)}</td><td>${escapeHtml(event.timeLabel)}</td><td>${escapeHtml(event.event_type === "CLOCK_IN" ? "In" : "Out")}</td></tr>`).join("") || "<tr><td>No clock activity yet.</td></tr>"}</table>
 <div class="card-head tight"><h2>This week</h2></div>
 <div class="bars">${board.week.map((day) => `<div><span style="height:${Math.round((day.punches / max) * 100)}%"></span><small>${escapeHtml(day.work_date.slice(5))}</small></div>`).join("") || "<p class='muted'>No punches this week.</p>"}</div>
 </div>
 </section>`);
}

export function employeesPage({ user, employees, total, page, pageSize, error = "" }) {
 const cards = employees.map((employee) => {
 const ready = Number(employee.face_ready) === 1;
 const initials = `${String(employee.first_name || "?").slice(0, 1)}${String(employee.last_name || "?").slice(0, 1)}`.toUpperCase();
 const photo = employee.photo_key ? `<img class="person-photo" src="/app/employees/${employee.id}/photo" alt="">` : `<span class="person-initials" aria-hidden="true">${escapeHtml(initials)}</span>`;
 return `<article class="person-card">
 <a class="person-main" href="/app/employees/${employee.id}">
 <div class="person-avatar">${photo}</div>
 <div class="person-copy">
 <strong>${escapeHtml(employee.first_name)} ${escapeHtml(employee.last_name)}</strong>
 <span class="muted">${escapeHtml(employee.employee_number)}</span>
 <span class="person-meta">${escapeHtml(employee.role_title || "Staff")}${employee.department_name ? ` · ${escapeHtml(employee.department_name)}` : ""}</span>
 </div>
 </a>
 <div class="person-side">
 <span class="pill ${employee.status === "active" ? "good" : ""}">${escapeHtml(employee.status)}</span>
 <span class="pill ${ready ? "good" : ""}">${ready ? "Face ready" : "Face needed"}</span>
 <a class="button quiet" href="/app/employees/${employee.id}">${ready ? "Open" : "Register face"}</a>
 </div>
 </article>`;
 }).join("") || `<section class="card compact"><p class="muted">No one yet. Register the first employee below.</p></section>`;
 return app(user, "Employees", `
 <header class="head"><div><h1>Employees</h1><p class="muted">${total} ${total === 1 ? "person" : "people"} on this workspace.</p></div></header>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <div class="people-grid">${cards}</div>
 <p class="row pager">${page > 0 ? `<a class="button quiet" href="/app/employees?page=${page - 1}">Previous</a>` : ""}${page + 1 < Math.ceil(total / pageSize) ? `<a class="button quiet" href="/app/employees?page=${page + 1}">Next</a>` : ""}</p>
 <section class="card register-panel">
 <p class="eyebrow">Step 1 · Employee information</p>
 <h2>Register new employee</h2>
 <p class="muted">Capture identity details first. Face enrollment, consent and documents follow on the profile screen.</p>
 <form method="post" action="/app/employees" class="register-form">
 <div class="form-grid">
 <label>Full name / first name<input name="firstName" required autocomplete="given-name"></label>
 <label>Surname<input name="lastName" required autocomplete="family-name"></label>
 <label>Employee number<input name="employeeNumber" placeholder="Leave blank for next EMP-00X" autocomplete="off"></label>
 <label>Position / role<input name="roleTitle" placeholder="Waiter, cook, manager"></label>
 <label>Email address<input name="email" type="email" autocomplete="email"></label>
 <label>Phone number<input name="phone" type="tel" autocomplete="tel"></label>
 </div>
 <button class="button" type="submit">Continue to face &amp; documents</button>
 </form>
 </section>`);
}

export function employeePage({ user, employee, credentials = [], history = [], faceReady = false, error = "", issued = null, added = false }) {
 const active = (method) => credentials.some((item) => item.method === method && item.status === "active");
 const writeScript = issued?.method === "nfc"
 ? `<p><button class="button" type="button" id="write">Write NFC card</button> <span id="write-state"></span></p>
 <form method="post" action="/app/credentials/${issued.id}/confirm"><button class="button quiet" type="submit">Card read back matches</button></form>
 <script>
 const url = ${JSON.stringify(issued.url)};
 document.querySelector("#write").onclick = async () => {
 const state = document.querySelector("#write-state");
 if (!("NDEFReader" in window)) { state.textContent = "This browser cannot write NFC. Use an NFC-enabled Android device."; return; }
 try {
 const writer = new NDEFReader();
 await writer.write({ records: [{ recordType: "url", data: url }] });
 state.textContent = "Written. Read the card to confirm.";
 } catch (error) { state.textContent = error.message; }
 };
 </script>`
 : "";
 const qrCredential = credentials.find((item) => item.method === "qr" && item.status === "active");
 const pass = issued?.method === "qr"
 ? `<div class="pass" id="employee-pass"><p class="eyebrow">${BRAND.productShort}</p><p class="live">ACTIVE</p><h2>${escapeHtml(employee.first_name)} ${escapeHtml(employee.last_name)}</h2><p>EMPLOYEE ID ${escapeHtml(employee.employee_number)}</p><p>${escapeHtml(user.company_name)}</p> <div class="qr"><img alt="Employee QR pass" width="240" height="240" src="${issued.png}"></div><p class="muted">Personal employee QR. Linked to this profile. It contains a random token, not their ID number. Save it as a PNG.</p></div>
 <p class="row"><button class="button" type="button" id="save-pass">Save PNG</button><button class="button quiet" type="button" id="print-pass">Print ID</button></p>
 <script>
 document.querySelector("#save-pass").onclick = () => {
 const link = document.createElement("a");
 link.href = document.querySelector("#employee-pass img").src;
 link.download = "employee-pass.png";
 link.click();
 };
 document.querySelector("#print-pass").onclick = () => {
 const card = document.querySelector("#employee-pass").outerHTML;
 const page = window.open("", "_blank");
 page.document.write('<!doctype html><title>Employee pass</title><body style="font-family:sans-serif;background:#111;color:#fff;padding:32px">' + card + '<script>print()<' + '/script></body>');
 page.document.close();
 };
 </script>`
 : `<p>${qrCredential ? "A QR pass is active. The picture is not stored again. Regenerating replaces it, and the old picture stops working." : "No QR pass yet. Issuing one creates a random code for this employee."}</p>`;
 const issuedBlock = issued?.method === "nfc"
 ? `<section class="card"><h2>Write NFC card</h2><p>This card is shown once. It contains no personal details.</p><p class="mono">${escapeHtml(issued.url)}</p>${writeScript}</section>`
 : "";
 return app(user, employee.first_name, `
 <header class="head"><div><p class="eyebrow"><a href="/app/employees">Employees</a> · ${escapeHtml(employee.employee_number ?? "")}</p><h1>${escapeHtml(employee.first_name)} ${escapeHtml(employee.last_name)}</h1><p class="muted">${escapeHtml(employee.role_title)} · ${escapeHtml(employee.phone || "No phone")} · ${escapeHtml(employee.email || "No email")}</p></div>
 <p class="row"><span class="pill ${faceReady ? "good" : ""}">${faceReady ? "Face registered" : "Face not registered"}</span></p></header>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 ${issuedBlock}
 <section class="card compact profile-strip">
 <p class="eyebrow">${added ? "Just added · Step 1 complete" : "Employee information"}</p>
 <h2>${added ? `${escapeHtml(employee.first_name)} is on the list` : "Profile &amp; credentials"}</h2>
 <p class="status-line">Facial recognition: <strong>${faceReady ? "Registered" : "Not registered"}</strong> · PIN ${active("pin") || employee.has_pin ? "set" : "not set"} · NFC ${active("nfc") ? "linked" : "not issued"} · QR ${active("qr") || issued?.method === "qr" ? "active" : "not issued"}</p>
 <p class="muted">${added ? "Next: biometric consent and live face enrollment below. Identity document upload is separate from the camera." : faceReady ? "They can clock in at the station by looking at the camera. Tag or PIN remain backups." : "Consent must be ticked before face enrollment. Live camera captures Front · Left · Right · Up · Down."}</p>
 <div class="row wrap-actions">
 ${faceReady ? `<form method="post" action="/app/employees/${employee.id}/face/delete"><button class="button quiet" type="submit">Delete facial template</button></form>` : ""}
 ${can(user.role, "face") ? `<form method="post" action="/app/employees/${employee.id}/consent/withdraw"><button class="button quiet" type="submit">Withdraw face consent</button></form>` : ""}
 </div>
 ${can(user.role, "face") ? `<p class="muted tight">Withdrawing consent deactivates biometric templates. NFC, QR and PIN still work. Attendance history is not rewritten.</p>` : ""}
 ${can(user.role, "settings") ? `<form method="post" action="/app/employees/${employee.id}/erasure" class="inline-form" onsubmit="return confirm('Erase identity fields and credentials for this person? Attendance history stays as audit evidence.')"><label>Erasure reason<input name="reason" placeholder="POPIA request"></label><button class="button quiet" type="submit">Record erasure</button></form>` : ""}
 </section>
 <section class="enroll-stack">
 <p class="eyebrow step-label">Step 2 · Facial recognition</p>
 ${faceCapture({
 heading: "Facial Recognition Setup",
 detail: "Use the device camera to capture the employee's face from multiple angles. This is live enrollment, not a photo upload.",
 mode: "enroll",
 postUrl: `/app/employees/${employee.id}/face`,
 })}
 </section>
 <section class="card compact">
 <p class="eyebrow">Employee documents</p>
 <h2>Identity document</h2>
 <p class="muted">Upload the employee's ID document or passport for identification and employee record verification. This is not a substitute for camera-based face registration.</p>
 <form method="post" action="/app/employees/${employee.id}/documents" enctype="multipart/form-data" class="inline-form">
 <label>ID or passport file<input type="file" name="file" required accept="image/*,.pdf,application/pdf"></label>
 <button class="button" type="submit">Upload document</button>
 </form>
 <p class="muted tight">Verification status: file stored against this employee record after upload.</p>
 </section>
 ${can(user.role, "settings") ? `<section class="card compact"><p class="eyebrow">Employment details</p><h2>Payment</h2><p class="muted">Salary sits with the employee record. It is separate from face registration.</p><form method="post" action="/app/employees/${employee.id}/pay" class="form-grid tight-form"><label>Pay<select name="payType"><option value="monthly">Monthly salary</option><option value="hourly">Hourly rate</option></select></label><label>Amount in rands<input name="amount" inputmode="decimal" required></label><button class="button quiet" type="submit">Save pay</button></form></section>` : ""}
 <section class="split stack-mobile">
 <div class="card compact"><h2>Attendance</h2>
 <table class="dense">${history.map((event) => `<tr><td>${escapeHtml(event.work_date)}</td><td>${escapeHtml(event.timeLabel)}</td><td>${escapeHtml(event.event_type === "CLOCK_IN" ? "In" : "Out")}</td><td>${escapeHtml(event.method)}</td></tr>`).join("") || "<tr><td>No attendance yet.</td></tr>"}</table>
 </div>
 <div class="card compact"><p class="eyebrow">Employee digital ID</p><h2>QR identity pass</h2>
 ${pass}
 <p class="muted">The pass identifies ${escapeHtml(employee.first_name)}. The station still asks for their PIN before clock-in or clock-out.</p>
 <form method="post" action="/app/employees/${employee.id}/qr"><button class="button" type="submit">${qrCredential || issued?.method === "qr" ? "Regenerate QR pass" : "Issue QR pass"}</button></form>
 ${qrCredential ? `<form method="post" action="/app/credentials/${qrCredential.id}/revoke"><button class="button quiet" type="submit">Revoke QR pass</button></form>` : ""}
 </div>
 </section>
 <section class="card compact"><h2>Tag or PIN</h2>
 <p class="muted">Backups when the camera is not available. Tag: ${active("nfc") ? "ready" : "not written yet"}. PIN: ${active("pin") || employee.has_pin ? "set" : "not set yet"}.</p>
 <div class="form-grid tight-form">
 <form method="post" action="/app/employees/${employee.id}/nfc"><button class="button" type="submit">Issue NFC card</button></form>
 <form method="post" action="/app/employees/${employee.id}/pin"><label>New PIN<input name="pin" required minlength="4" maxlength="6" inputmode="numeric"></label><button class="button quiet" type="submit">Save PIN</button></form>
 </div>
 </section>`);
}

export function accessPage({ user, credentials, error = "" }) {
 return app(user, "NFC & QR Access", `
 <header class="head"><div><h1>NFC & QR access</h1><p class="muted">Cards and codes are opaque credentials. Visitor passes can expire. Deactivate a lost card here.</p></div></header>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <table class="card"><thead><tr><th>Person</th><th>Number</th><th>Kind</th><th>Method</th><th>Expires</th><th>Issued</th><th></th></tr></thead>
 <tbody>${credentials.map((item) => `<tr><td>${escapeHtml(item.first_name)} ${escapeHtml(item.last_name)}</td><td>${escapeHtml(item.employee_number)}</td><td>${escapeHtml(item.kind || "employee")}</td><td>${escapeHtml(item.label || item.method)}</td><td>${item.expires_at ? escapeHtml(item.expires_at.slice(0, 16).replace("T", " ")) : "None"}</td><td>${escapeHtml(item.issued_at.slice(0, 10))}</td><td><form method="post" action="/app/credentials/${item.id}/revoke"><button class="button quiet" type="submit">Deactivate</button></form></td></tr>`).join("") || `<tr><td colspan="7">No active cards or QR codes.</td></tr>`}</tbody></table>`);
}

export function zonesPage({ user, sites = [], zones = [], stations = [], presence = [], accessLog = [], notice = "", error = "" }) {
 const siteOptions = sites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.name)}</option>`).join("");
 return app(user, "Sites & Zones", `
 <header class="head"><div><p class="eyebrow">Phase 9 · Access presence</p><h1>Sites & zones</h1><p class="muted">Link stations to sites and zones. Visitors enter and exit. Live occupancy and optional capacity sit here. API: <span class="mono">GET /api/v1/presence</span>.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <section class="split">
 <div class="card"><h2>Add site</h2><form method="post" action="/app/zones/site"><label>Name<input name="name" required placeholder="Warehouse"></label><button class="button" type="submit">Create site</button></form></div>
 <div class="card"><h2>Add zone</h2><form method="post" action="/app/zones"><label>Site<select name="siteId">${siteOptions}</select></label><label>Name<input name="name" required placeholder="Front gate"></label><label>Code<input name="code" placeholder="GATE-1"></label><label>Capacity<input name="capacity" type="number" min="1" placeholder="Unlimited"></label><button class="button" type="submit">Create zone</button></form></div>
 </section>
 <section class="card"><h2>Live occupancy</h2>
 <table><thead><tr><th>Site</th><th>Zone</th><th>Inside</th><th>Capacity</th><th>Set capacity</th></tr></thead>
 <tbody>${zones.map((zone) => {
 const cap = zone.capacity == null ? "∞" : String(zone.capacity);
 const occ = zone.occupancy != null ? zone.occupancy : 0;
 const mark = zone.full ? " · FULL" : "";
 return `<tr>
 <td>${escapeHtml(zone.site_name)}</td>
 <td>${escapeHtml(zone.name)}${mark ? `<span class="muted">${escapeHtml(mark)}</span>` : ""}</td>
 <td>${escapeHtml(String(occ))}</td>
 <td>${escapeHtml(cap)}</td>
 <td>
 <form method="post" action="/app/zones/capacity" class="row">
 <input type="hidden" name="zoneId" value="${escapeHtml(zone.id)}">
 <input name="capacity" type="number" min="1" placeholder="Blank = unlimited" value="${zone.capacity == null ? "" : escapeHtml(String(zone.capacity))}">
 <button class="button quiet" type="submit">Save</button>
 </form>
 </td>
 </tr>`;
 }).join("") || "<tr><td colspan='5'>No zones yet.</td></tr>"}</tbody></table>
 <table style="margin-top:16px"><thead><tr><th>Who is inside</th><th>Zone</th><th>Since</th><th>Station</th></tr></thead>
 <tbody>${presence.map((row) => `<tr>
 <td>${escapeHtml(`${row.first_name} ${row.last_name}`)} <span class="muted">${escapeHtml(row.employee_number || "")}</span></td>
 <td>${escapeHtml(row.zone_name || "")}</td>
 <td>${escapeHtml(String(row.entered_at || "").slice(0, 19).replace("T", " "))}</td>
 <td>${escapeHtml(row.station_name || "")}</td>
 </tr>`).join("") || "<tr><td colspan='4'>Nobody inside a zone right now.</td></tr>"}</tbody></table>
 </section>
 <section class="card"><h2>Station → site & zone</h2>
 <table><thead><tr><th>Station</th><th>Site</th><th>Zone</th><th>Attach</th></tr></thead>
 <tbody>${stations.map((station) => {
 const zoneOptions = zones.map((zone) => `<option value="${escapeHtml(zone.id)}" ${station.zone_id === zone.id ? "selected" : ""}>${escapeHtml(zone.site_name)} · ${escapeHtml(zone.name)}</option>`).join("");
 const siteSelect = sites.map((site) => `<option value="${escapeHtml(site.id)}" ${station.site_id === site.id ? "selected" : ""}>${escapeHtml(site.name)}</option>`).join("");
 return `<tr>
 <td>${escapeHtml(station.name)}</td>
 <td>${escapeHtml(station.site_name || "Unassigned")}</td>
 <td>${escapeHtml(station.zone_name || "Workforce only")}</td>
 <td>
 <form method="post" action="/app/zones/station" class="row">
 <input type="hidden" name="stationId" value="${escapeHtml(station.id)}">
 <select name="siteId"><option value="">Keep site</option>${siteSelect}</select>
 <select name="zoneId"><option value="">Workforce only</option>${zoneOptions}</select>
 <button class="button quiet" type="submit">Save</button>
 </form>
 </td>
 </tr>`;
 }).join("") || "<tr><td colspan='4'>No stations.</td></tr>"}</tbody></table>
 </section>
 <section class="card"><h2>Recent zone enter / exit</h2>
 <table><thead><tr><th>When</th><th>Person</th><th>Event</th><th>Zone</th><th>Station</th><th>Method</th></tr></thead>
 <tbody>${accessLog.map((row) => `<tr>
 <td>${escapeHtml(row.occurred_at)}</td>
 <td>${escapeHtml(`${row.first_name} ${row.last_name}`)}</td>
 <td>${escapeHtml(row.kind === "zone_exit" ? "Exit" : "Enter")}</td>
 <td>${escapeHtml(row.zone_name || "")}</td>
 <td>${escapeHtml(row.station_name || "")}</td>
 <td>${escapeHtml(row.method || "")}</td>
 </tr>`).join("") || "<tr><td colspan='6'>No zone access yet.</td></tr>"}</tbody></table>
 </section>`);
}

export function visitorsPage({ user, visitors = [], zones = [], issued = null, notice = "", error = "" }) {
 const zoneOptions = zones.map((zone) => `<option value="${escapeHtml(zone.id)}">${escapeHtml(zone.site_name)} · ${escapeHtml(zone.name)}</option>`).join("");
 const visitorOptions = visitors.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)} (${escapeHtml(row.employee_number)})</option>`).join("");
 const pass = issued
 ? `<section class="card"><h2>Visitor QR issued</h2><p class="muted">Show once. Expires ${escapeHtml(String(issued.expiresAt).slice(0, 16).replace("T", " "))}.</p><div class="pass"><p class="live">VISITOR</p><p class="mono">${escapeHtml(issued.token.slice(0, 8))}…</p><div class="qr"><img alt="Visitor QR" width="220" height="220" src="${issued.png}"></div></div></section>`
 : "";
 return app(user, "Visitors", `
 <header class="head"><div><p class="eyebrow">Clok It Access</p><h1>Visitors</h1><p class="muted">Temporary QR passes. Face is not used for visitors. Grant a zone window, then scan at a zoned station.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 ${pass}
 <section class="split">
 <div class="card"><h2>Register visitor</h2>
 <form method="post" action="/app/visitors">
 <label>First name<input name="firstName" required></label>
 <label>Last name<input name="lastName"></label>
 <label>Host note<input name="hostNote" placeholder="Meeting with ops"></label>
 <button class="button" type="submit">Add visitor</button>
 </form>
 </div>
 <div class="card"><h2>Grant zone access</h2>
 <form method="post" action="/app/visitors/permission">
 <label>Visitor<select name="subjectId" required>${visitorOptions}</select></label>
 <label>Zone<select name="zoneId" required>${zoneOptions}</select></label>
 <label>Valid from<input type="datetime-local" name="windowStart"></label>
 <label>Valid until<input type="datetime-local" name="windowEnd"></label>
 <button class="button quiet" type="submit">Grant zone_enter</button>
 </form>
 </div>
 </section>
 <section class="card"><h2>Issue visitor QR</h2>
 <form method="post" action="/app/visitors/qr">
 <label>Visitor<select name="subjectId" required>${visitorOptions}</select></label>
 <label>Expires<input type="datetime-local" name="expiresAt" required></label>
 <label>Label<input name="label" value="Visitor pass"></label>
 <button class="button" type="submit">Issue QR</button>
 </form>
 </section>
 <table class="card"><thead><tr><th>Visitor</th><th>Number</th><th>Note</th><th>Credentials</th></tr></thead>
 <tbody>${visitors.map((row) => `<tr><td>${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</td><td>${escapeHtml(row.employee_number)}</td><td>${escapeHtml(row.role_title || "")}</td><td>${row.active_credentials}</td></tr>`).join("") || "<tr><td colspan='4'>No visitors yet.</td></tr>"}</tbody></table>`);
}

export function assetsPage({ user, assets = [], employees = [], trail = [], selected = null, notice = "", error = "" }) {
 const people = employees.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</option>`).join("");
 return app(user, "Assets", `
 <header class="head"><div><p class="eyebrow">Clok It Verify</p><h1>Assets</h1><p class="muted">Custody uses Assignment → handover Action → Approval → Outcome. Not a legal e-sign product.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <section class="card"><h2>Register asset</h2>
 <form method="post" action="/app/assets"><label>Name<input name="name" required placeholder="Radio handset"></label><label>Tag<input name="tag" placeholder="RFID-12"></label><button class="button" type="submit">Add asset</button></form>
 </section>
 <table class="card"><thead><tr><th>Asset</th><th>Tag</th><th>Status</th><th>Holder</th><th></th></tr></thead>
 <tbody>${assets.map((asset) => {
 const holder = asset.holder_first_name ? `${asset.holder_first_name} ${asset.holder_last_name}` : "None";
 return `<tr>
 <td><a href="/app/assets/${escapeHtml(asset.id)}">${escapeHtml(asset.name)}</a></td>
 <td>${escapeHtml(asset.tag || "")}</td>
 <td>${escapeHtml(asset.status)}</td>
 <td>${escapeHtml(holder)}</td>
 <td>${asset.status === "in_store"
 ? `<form method="post" action="/app/assets/${escapeHtml(asset.id)}/checkout" class="row"><select name="subjectId" required>${people}</select><button class="button quiet" type="submit">Check out</button></form>`
 : asset.status === "in_custody"
 ? `<form method="post" action="/app/assets/${escapeHtml(asset.id)}/return"><button class="button quiet" type="submit">Return</button></form>`
 : ""}</td>
 </tr>`;
 }).join("") || "<tr><td colspan='5'>No assets yet.</td></tr>"}</tbody></table>
 ${selected ? `<section class="card"><h2>Custody trail · ${escapeHtml(selected.name)}</h2>
 <table><thead><tr><th>When</th><th>Person</th><th>Method</th><th>Detail</th></tr></thead>
 <tbody>${trail.map((row) => `<tr><td>${escapeHtml(row.occurred_at)}</td><td>${escapeHtml([row.first_name, row.last_name].filter(Boolean).join(" "))}</td><td>${escapeHtml(row.method || "")}</td><td class="mono">${escapeHtml(row.permission_snapshot_json || "")}</td></tr>`).join("") || "<tr><td colspan='4'>No handovers yet.</td></tr>"}</tbody></table>
 </section>` : ""}`);
}

export function facePage({ user, people }) {
 return app(user, "Face Clock", `
 <header class="head"><div><p class="eyebrow">Face Log</p><h1>Face Clock</h1><p class="muted">Register each person with consent, then clock on a live station. NFC, QR and PIN remain available.</p></div>
 <a class="button" href="/app/stations">Open stations</a></header>
 <div class="people-grid">
 ${people.map((person) => {
 const ready = Number(person.face_ready) === 1;
 const consented = Boolean(person.consented_at);
 const initials = `${String(person.first_name || "?").slice(0, 1)}${String(person.last_name || "?").slice(0, 1)}`.toUpperCase();
 return `<article class="person-card">
 <a class="person-main" href="/app/employees/${person.id}">
 <div class="person-avatar"><span class="person-initials" aria-hidden="true">${escapeHtml(initials)}</span></div>
 <div class="person-copy">
 <strong>${escapeHtml(person.first_name)} ${escapeHtml(person.last_name)}</strong>
 <span class="muted">${escapeHtml(person.employee_number || "")}</span>
 <span class="person-meta">Consent ${consented ? "given" : "needed"} · Face ${ready ? "registered" : "not registered"}</span>
 </div>
 </a>
 <div class="person-side">
 ${ready ? `<span class="pill good">Registered</span><a class="button quiet" href="/app/employees/${person.id}">Open</a>` : `<a class="button" href="/app/employees/${person.id}">Register face</a>`}
 </div>
 </article>`;
 }).join("") || `<section class="card compact"><p class="muted">Add employees first, then register faces here.</p><p><a class="button" href="/app/employees">Add people</a></p></section>`}
 </div>`);
}

export function auditPage({ user, events = [], q = "", entityType = "", notice = "", error = "" }) {
 const typeOptions = ["", "assignment", "action", "evidence", "approval", "outcome", "employee", "consent", "asset", "permission"]
 .map((type) => `<option value="${escapeHtml(type)}" ${entityType === type ? "selected" : ""}>${type || "All types"}</option>`)
 .join("");
 return app(user, "Audit", `
 <header class="head"><div><p class="eyebrow">Phase 8 · Trust</p><h1>Audit trail</h1><p class="muted">Append-only. Corrections are new events that reference a prior row. History is never silently rewritten.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <form method="get" action="/app/audit" class="row">
 <label>Search<input name="q" value="${escapeHtml(q)}" placeholder="event, id, note"></label>
 <label>Type<select name="entityType">${typeOptions}</select></label>
 <button class="button quiet" type="submit">Filter</button>
 </form>
 <table class="card"><thead><tr><th>When</th><th>Event</th><th>Entity</th><th>Subject</th><th>Actor</th><th>Prior</th><th></th></tr></thead>
 <tbody>${events.map((row) => `<tr>
 <td>${escapeHtml(String(row.created_at || "").slice(0, 19).replace("T", " "))}</td>
 <td>${escapeHtml(row.event_name)}</td>
 <td class="mono">${escapeHtml(row.entity_type)} · ${escapeHtml(String(row.entity_id || "").slice(0, 8))}</td>
 <td>${escapeHtml(row.subject_name || "")}</td>
 <td>${escapeHtml(row.actor_name || "")}</td>
 <td class="mono">${row.prior_event_id ? escapeHtml(String(row.prior_event_id).slice(0, 8)) : "None"}</td>
 <td>
 <form method="post" action="/app/audit/correct" class="row">
 <input type="hidden" name="priorEventId" value="${escapeHtml(row.id)}">
 <input name="note" required placeholder="Correction note" aria-label="Correction note">
 <button class="button quiet" type="submit">Correct</button>
 </form>
 </td>
 </tr>`).join("") || "<tr><td colspan='7'>No audit events yet.</td></tr>"}</tbody></table>`);
}

export function attendancePage({ user, board }) {
 return app(user, "Attendance", `
 <header class="head"><div><h1>Attendance</h1><p class="muted">Colour blocks by state. First in and last mark show time and method (face, NFC, QR, PIN).</p></div>
 <a class="button quiet" href="/app/face">Face Clock</a></header>
 <section class="stats attend-summary">
 ${stat("Clocked in", board.clockedIn)}
 ${stat("Clocked out", board.clockedOut)}
 ${stat("Absent", board.absent)}
 ${stat("Late", board.late)}
 ${stat("On leave", board.rows.filter((row) => row.state === "leave").length)}
 </section>
 <div class="attend-grid">${board.rows.map((row) => attendBlock(row)).join("") || `<section class="card"><p class="muted">No employees on the board yet.</p></section>`}</div>
 <h2>Latest activity</h2>
 <table class="card">${board.activity.map((event) => `<tr><td>${escapeHtml(event.timeLabel)}</td><td>${escapeHtml(event.name)}</td><td>${escapeHtml(event.event_type === "CLOCK_IN" ? "In" : "Out")}</td><td><span class="method-chip">${escapeHtml(methodLabel(event.method))}</span></td></tr>`).join("") || "<tr><td colspan='4'>No clock activity yet.</td></tr>"}</table>`);
}

export function stationsPage({ user, stations, origin, error = "" }) {
 return app(user, "Clocking Stations", `
 <header class="head"><div><h1>Clocking stations</h1><p class="muted">Preview the employee screen, or open it on the workplace tablet.</p></div></header>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <div class="stations">${stations.map((station) => `<article class="card"><h2>${escapeHtml(station.name)}</h2><p class="muted">${escapeHtml(station.location ?? "")} · ${escapeHtml(station.methods ?? "")}</p><p class="row"><a class="button" href="/app/stations/${station.id}">Preview</a><a class="button quiet" href="${origin}/s/${escapeHtml(station.public_code)}" target="_blank" rel="noopener">Open live station</a></p></article>`).join("")}</div>
 <h2>Register a station</h2>
 <form method="post" action="/app/stations"><label>Name<input name="name" required placeholder="Station 02, Warehouse"></label><label>Location<input name="location"></label><button class="button" type="submit">Create station</button></form>`);
}

export function stationPreview({ user, station, origin }) {
 const methods = new Set(String(station.methods ?? "").split(","));
 return app(user, station.name, `
 <header class="head"><div><h1>${escapeHtml(station.name)}</h1><p class="muted">${escapeHtml(station.location ?? "")}</p></div><a class="button" href="${origin}/s/${escapeHtml(station.public_code)}" target="_blank" rel="noopener">Open live station</a></header>
 <iframe class="preview" title="Clocking station preview" src="${origin}/s/${escapeHtml(station.public_code)}"></iframe>
 <h2>Station settings</h2>
 <form method="post" action="/app/stations/${station.id}">
 <label>Name<input name="name" value="${escapeHtml(station.name)}" required></label>
 <label>Location<input name="location" value="${escapeHtml(station.location ?? "")}"></label>
 <fieldset><legend>Authentication methods</legend>
 ${["nfc", "qr", "pin", "face"].map((method) => `<label class="check"><input type="checkbox" name="${method}" ${methods.has(method) ? "checked" : ""}>${method.toUpperCase()}</label>`).join("")}
 </fieldset>
 <button class="button" type="submit">Save station</button>
 </form>`);
}

export function shiftsPage({ user, start, end = "17:00", shifts = [], employees = [], notice = "", error = "" }) {
 const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
 const people = employees.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</option>`).join("");
 const today = new Date().toISOString().slice(0, 10);
 return app(user, "Shifts", `
 <header class="head"><div><p class="eyebrow">Clok It Workforce</p><h1>Shifts & schedules</h1><p class="muted">Set the company day window with start and end. Then assign each person a weekday roster with its own start, end, and effective date.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <section class="card">
 <h2>Company day window</h2>
 <p class="muted">Used for late marks and payroll day length. Tap a field to open the time picker.</p>
 <form method="post" action="/app/shifts/hours" class="row">
 <label>Day start<input type="time" name="defaultStart" value="${escapeHtml(start)}" required></label>
 <label>Day end<input type="time" name="defaultEnd" value="${escapeHtml(end)}" required></label>
 <button class="button" type="submit">Save hours</button>
 </form>
 </section>
 <section class="card">
 <h2>Add person shift</h2>
 <form method="post" action="/app/shifts">
 <label>Employee<select name="employeeId" required><option value="">Choose person</option>${people}</select></label>
 <label>Weekday<select name="dayOfWeek" required>${days.map((label, index) => `<option value="${index}">${label}</option>`).join("")}</select></label>
 <label>Shift start<input type="time" name="startTime" required value="${escapeHtml(start)}"></label>
 <label>Shift end<input type="time" name="endTime" required value="${escapeHtml(end)}"></label>
 <label>Effective from<input type="date" name="effectiveFrom" required value="${escapeHtml(today)}"></label>
 <button class="button" type="submit">Save shift</button>
 </form>
 </section>
 <table class="card"><thead><tr><th>Employee</th><th>Day</th><th>Start</th><th>End</th><th>From</th><th></th></tr></thead>
 <tbody>${shifts.map((row) => `<tr>
 <td>${escapeHtml(`${row.first_name} ${row.last_name}`)}</td>
 <td>${escapeHtml(days[row.day_of_week] || String(row.day_of_week))}</td>
 <td>${escapeHtml(row.start_time)}</td>
 <td>${escapeHtml(row.end_time)}</td>
 <td>${escapeHtml(row.effective_from)}</td>
 <td><form method="post" action="/app/shifts/delete"><input type="hidden" name="shiftId" value="${escapeHtml(row.id)}"><button class="button quiet" type="submit">Remove</button></form></td>
 </tr>`).join("") || "<tr><td colspan='6'>No person shifts yet. Add one above.</td></tr>"}</tbody></table>`);
}

export function leavePage({ user, leave, employees, error = "" }) {
 return app(user, "Leave", `
 <header class="head"><div><h1>Leave</h1><p class="muted">Approved leave keeps the employee off the absent list.</p></div></header>
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <table class="card"><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Status</th></tr></thead>
 <tbody>${leave.map((item) => `<tr><td>${escapeHtml(item.first_name)} ${escapeHtml(item.last_name)}</td><td>${escapeHtml(item.leave_type)}</td><td>${escapeHtml(item.starts_on)}</td><td>${escapeHtml(item.ends_on)}</td><td>${escapeHtml(item.status)}</td></tr>`).join("") || `<tr><td colspan="5">No leave recorded.</td></tr>`}</tbody></table>
 <h2>Record leave</h2>
 <form method="post" action="/app/leave">
 <label>Employee<select name="employeeId">${employees.map((employee) => `<option value="${employee.id}">${escapeHtml(employee.first_name)} ${escapeHtml(employee.last_name)}</option>`).join("")}</select></label>
 <label>Type<input name="leaveType" required placeholder="Annual"></label>
 <label>From<input name="startsOn" type="date" required></label>
 <label>To<input name="endsOn" type="date" required></label>
 <button class="button" type="submit">Approve leave</button>
 </form>`);
}

export function jobsPage({ user, jobs = [], employees = [], sites = [], siteId = "", notice = "", error = "" }) {
 const options = employees.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</option>`).join("");
 const siteOptions = sites.map((site) => `<option value="${escapeHtml(site.id)}">${escapeHtml(site.name)}</option>`).join("");
 const filterOptions = [`<option value="">All sites</option>`, ...sites.map((site) => `<option value="${escapeHtml(site.id)}" ${siteId === site.id ? "selected" : ""}>${escapeHtml(site.name)}</option>`)].join("");
 return app(user, "Jobs", `
 <header class="head"><div><p class="eyebrow">Clok It Workforce</p><h1>Jobs</h1><p class="muted">Assignment → Action → Evidence → Approval → Outcome. Jobs can belong to a site for multi-site reporting. Ordinary clock-ins still work without a job.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <form method="get" action="/app/jobs" class="row"><label>Site<select name="siteId" onchange="this.form.submit()">${filterOptions}</select></label><noscript><button class="button quiet" type="submit">Filter</button></noscript></form>
 <section class="card">
 <h2>Create a job</h2>
 <form method="post" action="/app/jobs">
 <label>Title<input name="title" required placeholder="Install access point at site A"></label>
 <label>Reference<input name="reference" placeholder="JOB-104"></label>
 <label>Site<select name="siteId"><option value="">No site</option>${siteOptions}</select></label>
 <label>Assign employee<select name="subjectId"><option value="">Unassigned</option>${options}</select></label>
 <button class="button" type="submit">Open job</button>
 </form>
 </section>
 <table class="card"><thead><tr><th>Job</th><th>Site</th><th>Employee</th><th>Status</th><th></th></tr></thead>
 <tbody>${jobs.map((job) => `<tr>
 <td>${escapeHtml(job.title)}${job.reference ? `<br><small class="muted">${escapeHtml(job.reference)}</small>` : ""}</td>
 <td>${escapeHtml(job.site_name || "None")}</td>
 <td>${job.first_name ? escapeHtml(`${job.first_name} ${job.last_name}`) : "Unassigned"}</td>
 <td>${escapeHtml(job.status)}</td>
 <td><a class="button quiet" href="/app/jobs/${escapeHtml(job.id)}">Open</a></td>
 </tr>`).join("") || "<tr><td colspan='5'>No jobs yet.</td></tr>"}</tbody></table>`);
}

export function jobDetailPage({ user, job, trail, employees = [], notice = "", error = "" }) {
 const name = job.first_name ? `${job.first_name} ${job.last_name}` : "Unassigned";
 const options = employees.map((row) => `<option value="${escapeHtml(row.id)}" ${job.subject_id === row.id ? "selected" : ""}>${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</option>`).join("");
 const canEdit = !["completed", "cancelled"].includes(job.status);
 return app(user, job.title, `
 <header class="head"><div><p class="eyebrow">${job.status === "draft" ? "Template draft" : "Job record"}</p><h1>${escapeHtml(job.title)}</h1><p class="muted">${job.reference ? escapeHtml(job.reference) + " · " : ""}${job.site_name ? escapeHtml(job.site_name) + " · " : ""}Status ${escapeHtml(job.status)} · ${escapeHtml(name)}</p></div>
 <p class="row"><a class="button quiet" href="/app/jobs">All jobs</a></p></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <section class="stats">${stat("Status", job.status)}${stat("Site", job.site_name || "None")}${stat("Employee", name)}${stat("Actions", trail.actions.length)}${stat("Evidence", trail.evidence.length)}</section>
 ${canEdit && !job.subject_id ? `<section class="card"><h2>Assign employee</h2><p class="muted">${job.status === "draft" ? "Assigning opens this industry template draft as a live job." : ""}</p><form method="post" action="/app/jobs/${escapeHtml(job.id)}/assign"><label>Employee<select name="subjectId" required>${options}</select></label><button class="button" type="submit">Assign</button></form></section>` : ""}
 ${canEdit && job.subject_id && (job.status === "open" || job.status === "draft") ? `<form method="post" action="/app/jobs/${escapeHtml(job.id)}/start"><button class="button" type="submit">Start job</button></form>` : ""}
 ${canEdit ? `<section class="split">
 <div class="card"><h2>Add note evidence</h2><form method="post" action="/app/jobs/${escapeHtml(job.id)}/evidence"><input type="hidden" name="kind" value="note"><label>Note<textarea name="note" rows="4" required></textarea></label><button class="button quiet" type="submit">Attach note</button></form></div>
 <div class="card"><h2>Add photo evidence</h2><form method="post" action="/app/jobs/${escapeHtml(job.id)}/evidence" enctype="multipart/form-data"><input type="hidden" name="kind" value="photo"><label>Photo<input type="file" name="photo" accept="image/*" required></label><button class="button quiet" type="submit">Attach photo</button></form></div>
 </section>` : ""}
 ${canEdit && ["open", "in_progress"].includes(job.status) ? `<form method="post" action="/app/jobs/${escapeHtml(job.id)}/request-approval"><button class="button quiet" type="submit">Mark awaiting approval</button></form>` : ""}
 ${canEdit ? `<section class="card"><h2>Approval</h2><p class="muted">Admin session approval. This is not a Verify-grade face approval.</p>
 <form method="post" action="/app/jobs/${escapeHtml(job.id)}/approve">
 <label>Decision<select name="decision" required><option value="approved">Approved · complete job</option><option value="requested_changes">Request changes</option><option value="rejected">Rejected · cancel job</option></select></label>
 <label>Note<input name="note" placeholder="Optional"></label>
 <button class="button" type="submit">Record decision</button>
 </form></section>` : ""}
 <section class="card"><h2>Trail</h2>
 <h3>Actions</h3>
 <table>${trail.actions.map((row) => `<tr><td>${escapeHtml(row.kind)}</td><td>${escapeHtml(row.method || "")}</td><td>${escapeHtml(row.occurred_at)}</td><td>${escapeHtml(row.result)}</td></tr>`).join("") || "<tr><td>No actions yet.</td></tr>"}</table>
 <h3>Evidence</h3>
 <table>${trail.evidence.map((row) => `<tr><td>${escapeHtml(row.kind)}</td><td>${escapeHtml(row.payload?.note || row.payload?.filename || row.object_key || "")}</td><td>${escapeHtml(row.captured_at)}</td></tr>`).join("") || "<tr><td>No evidence yet.</td></tr>"}</table>
 <h3>Approvals</h3>
 <table>${trail.approvals.map((row) => `<tr><td>${escapeHtml(row.decision)}</td><td>${escapeHtml(row.method)}</td><td>${escapeHtml(row.decided_at)}</td><td>${escapeHtml(row.note || "")}</td></tr>`).join("") || "<tr><td>No approvals yet.</td></tr>"}</table>
 <h3>Outcomes</h3>
 <table>${trail.outcomes.map((row) => `<tr><td>${escapeHtml(row.kind)}</td><td>${escapeHtml(row.recorded_at)}</td></tr>`).join("") || "<tr><td>No outcomes yet.</td></tr>"}</table>
 </section>`);
}

export function reportsPage({ user, report, month, locked = false, notice = "", sites = [], siteId = "" }) {
 if (locked) {
 return app(user, "Reports", `<header class="head"><div><h1>Monthly reports</h1><p class="muted">Monthly attendance and payroll reports are a subscription feature. This workspace does not include them.</p></div></header>`);
 }
 const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
 const policy = report.policy;
 const hours = report.rows.reduce((sum, row) => sum + row.workedMinutes, 0) / 60;
 const siteQuery = siteId ? `&siteId=${encodeURIComponent(siteId)}` : "";
 const siteOptions = [`<option value="">All sites</option>`, ...sites.map((site) => `<option value="${escapeHtml(site.id)}" ${siteId === site.id ? "selected" : ""}>${escapeHtml(site.name)}</option>`)].join("");
 const scopeLabel = report.siteName ? ` · ${report.siteName}` : "";
 return app(user, "Reports", `
 <header class="head"><div><p class="eyebrow">Clok It Workforce</p><h1>${escapeHtml(month)}${escapeHtml(scopeLabel)}</h1><p class="muted">${report.status === "finalised" ? "Finalised estimate. This snapshot is locked and is still not a wage payment." : "Estimated from attendance. It is not legally finalised payroll and no money is transferred."}</p></div>
 <p class="row"><a class="button" href="/app/reports/export.html?month=${encodeURIComponent(month)}${siteQuery}">Branded report</a><a class="button quiet" href="/app/reports/export.pdf?month=${encodeURIComponent(month)}${siteQuery}">PDF</a><a class="button quiet" href="/app/reports/export.csv?month=${encodeURIComponent(month)}${siteQuery}">Excel</a></p></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 <section class="stats">${stat("People", report.rows.length)}${stat("Hours", hours.toFixed(1))}${stat("Late events", report.rows.reduce((sum, row) => sum + (row.lateMinutes > 0 ? 1 : 0), 0))}${stat("Absences", report.rows.reduce((sum, row) => sum + row.absences, 0))}${stat("Status", report.status)}</section>
 ${(report.assignmentHours || []).length ? `<section class="card"><h2>Hours by job</h2><table><thead><tr><th>Job</th><th>Employee</th><th>Hours</th></tr></thead><tbody>${report.assignmentHours.map((row) => `<tr><td>${escapeHtml(row.title)}${row.reference ? `<br><small class="muted">${escapeHtml(row.reference)}</small>` : ""}</td><td>${escapeHtml(row.subjectName || "")}</td><td>${(row.workedMinutes / 60).toFixed(1)}</td></tr>`).join("")}</tbody></table></section>` : ""}
 ${can(user.role, "reports") ? `<form method="post" action="/app/reports/email"><input type="hidden" name="month" value="${escapeHtml(month)}"><input type="hidden" name="siteId" value="${escapeHtml(siteId)}"><button class="button quiet" type="submit">Email this summary to ${escapeHtml(user.email || user.contact_email || "owner")}</button></form>` : ""}
 <form method="get" action="/app/reports"><label>Month<input type="month" name="month" value="${escapeHtml(month)}"></label><label>Site<select name="siteId">${siteOptions}</select></label><button class="button quiet" type="submit">Open month</button></form>
 <table class="card"><thead><tr><th>Employee</th><th>Hours</th><th>Overtime</th><th>Late</th><th>Absent</th><th>Basic</th><th>OT pay</th><th>Estimated net</th></tr></thead>
 <tbody>${report.rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${(row.workedMinutes / 60).toFixed(1)}</td><td>${(row.overtimeMinutes / 60).toFixed(1)}</td><td>${row.lateMinutes}m</td><td>${row.absences}</td><td>${escapeHtml(rands(row.basic))}</td><td>${escapeHtml(rands(row.overtimePay))}</td><td>${row.configured ? escapeHtml(rands(row.net)) : "Rate not set"}</td></tr>`).join("") || "<tr><td colspan='8'>No employees.</td></tr>"}</tbody></table>
 <p class="muted">Hours are clocked pairs. A clock-out followed by another clock-in counts as lunch or a break. Extra break time is the portion beyond the company allowance. Overtime is time beyond the expected day. The default overtime multiplier is 1.5, in line with ordinary BCEA overtime, and this company can change it. Deductions run only when enabled here. They are estimates, not an authority to deduct from wages.</p>
 ${report.status === "estimated" && can(user.role, "settings") ? `<form method="post" action="/app/reports/finalise"><input type="hidden" name="month" value="${escapeHtml(month)}"><button class="button" type="submit">Finalise this estimate</button></form>` : ""}
 ${can(user.role, "settings") ? `<h2>Payroll rules</h2><form method="post" action="/app/reports/policy">
 <label>Day start<input name="dayStart" value="${escapeHtml(policy.dayStart)}" required></label>
 <label>Day end<input name="dayEnd" value="${escapeHtml(policy.dayEnd)}" required></label>
 <label>Expected hours per week<input name="weeklyHours" value="${policy.weeklyMinutes / 60}" required></label>
 <label>Lunch allowance minutes<input name="lunchAllowanceMinutes" value="${policy.lunchAllowanceMinutes}"></label>
 <label>Late grace minutes<input name="lateGraceMinutes" value="${policy.lateGraceMinutes}"></label>
 <label>Overtime multiplier<input name="overtimeMultiplier" value="${policy.overtimeMultiplier}"></label>
 <fieldset><legend>Working days</legend>${days.map((label, index) => `<label class="check"><input type="checkbox" name="day${index}" ${policy.workDays.includes(index) ? "checked" : ""}> ${label}</label>`).join("")}</fieldset>
 <label class="check"><input type="checkbox" name="deductLate" ${policy.deductLate ? "checked" : ""}> Deduct late time at the hourly rate</label>
 <label class="check"><input type="checkbox" name="deductExtraBreak" ${policy.deductExtraBreak ? "checked" : ""}> Deduct break time beyond the allowance</label>
 <label class="check"><input type="checkbox" name="deductAbsence" ${policy.deductAbsence ? "checked" : ""}> Deduct a missed shift</label>
 <button class="button" type="submit">Save payroll rules</button>
 </form>` : ""}`);
}

export function billingPage({ user, subscription, used, notice = "" }) {
 const subscribed = subscription?.status === "active";
 const paid = Boolean(user.paid_at);
 const seats = billedSeats(used);
 const monthlyLabel = subscriptionProductLabel(used);
 const product = (kind, title, amount, detail) => `<article class="card"><h2>${title}</h2><p class="muted">${detail}</p><p><strong>${amount}</strong></p><form method="post" action="/app/billing/checkout"><input type="hidden" name="kind" value="${kind}"><button class="button" type="submit">Pay with Paystack</button></form></article>`;
 const includes = `<ul>${PACKAGE_INCLUDES.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
 const paidAt = user.paid_at ? String(user.paid_at).slice(0, 19).replace("T", " ") : "";
 return app(user, "Billing", `
 <header class="head"><div><p class="eyebrow">Clok It Workforce</p><h1>Billing</h1><p class="muted">Setup ${setupProductLabel()} covers up to ${PRICING.includedSeats} employees (NFC access card, business card, review card). Monthly maintenance is compulsory: ${PRICING.subZar} for ${PRICING.includedSeats} seats (${PRICING.perSeatZar} each). Add employees and monthly rises. Red Face accounts stay complimentary.</p></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 <section class="stats">${stat("Setup", paid ? "Paid" : "Due")}${stat("Plan", subscribed ? "Business" : "Pending")}${stat("Included seats", String(PRICING.includedSeats))}${stat("Active employees", used)}${stat("Billed seats", String(seats))}${stat("Maintenance due", `${monthlyZarLabel(used)} / mo`)}</section>
 ${paid ? `<section class="card">
 <p class="eyebrow">Setup receipt</p>
 <h2>Payment recorded</h2>
 <p class="muted">Amount ${escapeHtml(setupProductLabel())}. Paid ${escapeHtml(paidAt || "None")}. Reference <span class="mono">${escapeHtml(user.payment_reference || "None")}</span>.</p>
 <p class="muted">The email receipt is the record. You do not need to upload anything for Red Face unlock.</p>
 <form method="post" action="/app/billing/resend-receipt"><button class="button quiet" type="submit">Resend receipt email</button></form>
 </section>` : ""}
 <section class="card"><p class="eyebrow">Package includes</p>${includes}
 <p class="muted">Base package seats: ${PRICING.includedSeats}. Current billed seats: ${seats}. Monthly now: ${escapeHtml(monthlyLabel)}.</p>
 </section>
 <section class="stations">
 ${paid ? "" : product("setup", "Business setup", setupProductLabel(), `One-time Paystack charge for up to ${PRICING.includedSeats} employees. Required before Red Face unlocks the workspace and delivers NFC access, business, and review cards.`)}
 ${subscribed ? "" : product("plan", "Monthly maintenance (compulsory)", monthlyLabel, `Compulsory while live. ${PRICING.perSeatZar} per employee seat. Minimum ${PRICING.includedSeats} seats (${PRICING.subZar}). Keeps package, QR clock-in, and monthly reports active.`)}
 ${product("card", "Extra NFC access card", PRICING.cardZar, "Additional employee access card beyond the package allocation.")}
 ${product("card_setup", "Card setup", PRICING.cardSetupZar, "Writing that employee's credential onto the card.")}
 </section>`);
}

export function settingsPage({
 user,
 team,
 apiToken = "",
 apiKeys = [],
 issuedApiKey = "",
 notice = "",
 error = "",
 templateSummary = null,
 webhooks = [],
 webhookSecret = "",
 webhookEvents = [],
}) {
 const currentIndustry = user.industry_template || user.industry || "Other";
 const options = INDUSTRY_TEMPLATE_IDS.map((id) => `<option value="${escapeHtml(id)}" ${currentIndustry === id ? "selected" : ""}>${escapeHtml(id)}</option>`).join("");
 const pack = INDUSTRY_PACKS[currentIndustry] || INDUSTRY_PACKS.Other;
 const eventChecks = (webhookEvents.length ? webhookEvents : ["attendance.clock_in", "attendance.clock_out", "access.zone_enter", "access.zone_exit"])
 .map((event) => `<label class="check"><input type="checkbox" name="events" value="${escapeHtml(event)}" checked> ${escapeHtml(event)}</label>`)
 .join("");
 return app(user, "Settings", `
 <header class="head"><div><h1>Settings</h1></div></header>
 ${notice ? `<p class="muted">${escapeHtml(notice)}</p>` : ""}
 ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
 <form method="post" action="/app/settings">
 <label>Company name<input name="companyName" value="${escapeHtml(user.company_name)}" required></label>
 <label>Address<input name="address" value="${escapeHtml(user.address ?? "")}"></label>
 <label>Phone<input name="phone" value="${escapeHtml(user.contact_phone ?? "")}"></label>
 <label>Timezone<input name="timezone" value="${escapeHtml(user.timezone)}"></label>
 <label>Default start<input name="defaultStart" value="${escapeHtml(user.default_start ?? "08:00")}"></label>
 <button class="button" type="submit">Save company</button>
 </form>
 ${can(user.role, "settings") ? `<section class="card">
 <p class="eyebrow">Phase 8 · Trust ops</p>
 <h2>Alerts &amp; biometric retention</h2>
      <p class="muted">Emails go to ${escapeHtml(user.contact_email || "company contact")}. Face matching uses protected templates only, not a shared photo gallery. See <a href="/privacy">privacy &amp; capacity</a>.</p>
 <form method="post" action="/app/settings/trust">
 <label class="check"><input type="checkbox" name="notifyClock" ${Number(user.notify_clock) === 1 ? "checked" : ""}> Email on every clock-in / clock-out</label>
 <label class="check"><input type="checkbox" name="notifyLate" ${Number(user.notify_late) !== 0 ? "checked" : ""}> Email when clock-in is late vs day start</label>
 <label class="check"><input type="checkbox" name="notifyApproval" ${Number(user.notify_approval) !== 0 ? "checked" : ""}> Email on job approval request / decision</label>
 <label>Biometric retention (days)<input name="biometricRetentionDays" type="number" min="30" max="3650" value="${escapeHtml(String(user.biometric_retention_days ?? 365))}"></label>
 <button class="button" type="submit">Save trust settings</button>
 </form>
 <p class="muted"><a href="/app/audit">Open audit trail</a></p>
 </section>` : ""}
 ${can(user.role, "settings") ? `<section class="card">
 <p class="eyebrow">Phase 6 · Industry template</p>
 <h2>${escapeHtml(pack.label)} starter pack</h2>
 <p class="muted">${escapeHtml(pack.summary)} Applied packs only add missing roles, zones, draft jobs, and assets. They do not delete your data.</p>
 <p class="muted">Last applied: ${user.industry_template_applied_at ? escapeHtml(user.industry_template_applied_at) : "Not yet"} · Template ${escapeHtml(user.industry_template || "none")}</p>
 ${templateSummary ? `<p class="muted">Added ${templateSummary.roles} roles, ${templateSummary.departments} departments, ${templateSummary.zones} zones, ${templateSummary.jobs} draft jobs, ${templateSummary.assets} assets${templateSummary.policy ? ", payroll rules" : ""}.</p>` : ""}
 <form method="post" action="/app/settings/industry">
 <label>Industry<select name="industry">${options}</select></label>
 <label class="check"><input type="checkbox" name="forcePolicy"> Also replace payroll rules and default start with this pack</label>
 <button class="button" type="submit">Apply industry template</button>
 </form>
 </section>` : ""}
 <h2>Connect an external system</h2>
 <section class="card">
 <p class="muted">Send a Bearer token. Prefer rotatable keys below. Legacy company token still works.</p>
 ${issuedApiKey ? `<p class="muted">New API key (shown once):</p><p class="mono">${escapeHtml(issuedApiKey)}</p>` : ""}
 <form method="post" action="/app/settings/api-keys" class="row">
 <label>Label<input name="label" value="Integration" required></label>
 <button class="button" type="submit">Issue API key</button>
 </form>
 <table><thead><tr><th>Label</th><th>Prefix</th><th>Status</th><th>Created</th><th></th></tr></thead>
 <tbody>${apiKeys.map((key) => `<tr>
 <td>${escapeHtml(key.label || "Integration")}</td>
 <td class="mono">${escapeHtml(key.prefix)}…</td>
 <td>${escapeHtml(key.status)}</td>
 <td>${escapeHtml(String(key.created_at || "").slice(0, 16).replace("T", " "))}</td>
 <td>${key.status === "active" ? `<form method="post" action="/app/settings/api-keys/revoke"><input type="hidden" name="keyId" value="${escapeHtml(key.id)}"><button class="button quiet" type="submit">Revoke</button></form>` : ""}</td>
 </tr>`).join("") || "<tr><td colspan='5'>No rotatable keys yet.</td></tr>"}</tbody></table>
 <p class="muted">Legacy token:</p>
 <p class="mono">${escapeHtml(apiToken)}</p>
 <p class="mono">GET /api/v1/sites</p>
 <p class="mono">GET /api/v1/presence</p>
 <p class="mono">GET /api/v1/presence?zoneId=ZONE_ID</p>
 <p class="mono">GET /api/v1/attendance?month=2026-11</p>
 <p class="mono">GET /api/v1/attendance?month=2026-11&amp;siteId=SITE_ID</p>
 <p class="mono">POST /api/identify</p>
 <p class="mono">POST /api/clock</p>
 </section>
 ${can(user.role, "settings") ? `<section class="card">
 <p class="eyebrow">Phase 7 · Webhooks</p>
 <h2>Outbound webhooks</h2>
 <p class="muted">HTTPS endpoints receive signed JSON for clock and zone events. Verify header <span class="mono">X-ClokIt-Signature</span>.</p>
 ${webhookSecret ? `<p class="muted">Save this signing secret now. It is shown once.</p><p class="mono">${escapeHtml(webhookSecret)}</p>` : ""}
 <form method="post" action="/app/settings/webhooks">
 <label>HTTPS URL<input name="url" type="url" required placeholder="https://example.com/hooks/clokit"></label>
 <fieldset><legend>Events</legend>${eventChecks}</fieldset>
 <button class="button" type="submit">Add webhook</button>
 </form>
 <table><thead><tr><th>URL</th><th>Events</th><th>Status</th><th></th></tr></thead>
 <tbody>${webhooks.map((hook) => `<tr>
 <td class="mono">${escapeHtml(hook.url)}</td>
 <td>${escapeHtml((hook.events || []).join(", "))}</td>
 <td>${escapeHtml(hook.status)}</td>
 <td><form method="post" action="/app/settings/webhooks/delete"><input type="hidden" name="webhookId" value="${escapeHtml(hook.id)}"><button class="button quiet" type="submit">Remove</button></form></td>
 </tr>`).join("") || "<tr><td colspan='4'>No webhooks yet.</td></tr>"}</tbody></table>
 </section>` : ""}
 <table class="card"><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${team.map((member) => `<tr><td>${escapeHtml(member.full_name)}</td><td>${escapeHtml(member.email)}</td><td>${escapeHtml(member.role)}</td></tr>`).join("")}</tbody></table>
 ${can(user.role, "settings") ? `<form method="post" action="/app/settings/team"><label>Name<input name="fullName" required></label><label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" minlength="8" required></label>${user.role === "owner" ? `<label>Role<select name="role"><option value="manager">Manager</option><option value="admin">Admin</option></select></label>` : ""}<button class="button" type="submit">Add manager</button></form>` : ""}`);
}

export function credentialCardPage(token) {
 return shell("Credential", `<main class="gate"><p class="mark">${BRAND.productHtml}</p><h1>Workforce credential</h1><p class="lead">This card identifies an employee only when it is tapped on their company's clocking station.</p><p class="mono">${escapeHtml(token.slice(0, 4))}…</p></main>`);
}

function stat(label, value) {
 return `<article class="stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`;
}

function labelState(state) {
 if (state === "in") return "Clocked in";
 if (state === "out") return "Clocked out";
 if (state === "leave") return "On leave";
 return "Absent";
}

function methodLabel(method) {
 const key = String(method || "").toLowerCase();
 if (key === "face") return "Face";
 if (key === "nfc") return "NFC";
 if (key === "qr") return "QR";
 if (key === "pin") return "PIN";
 return method ? String(method).toUpperCase() : "None";
}

function attendBlock(row) {
 const state = row.state || "absent";
 const firstMethod = methodLabel(row.firstMethod);
 const lastMethod = methodLabel(row.lastMethod || row.method);
 return `<article class="attend-block state-${escapeHtml(state)}">
 <div class="attend-top">
 <strong>${escapeHtml(row.first_name)} ${escapeHtml(row.last_name)}</strong>
 <span class="attend-state">${escapeHtml(labelState(state))}</span>
 </div>
 <div class="attend-meta">
 <div><span class="muted">First in</span><em>${escapeHtml(row.firstLabel)}</em><span class="method-chip">${escapeHtml(firstMethod)}</span></div>
 <div><span class="muted">Last mark</span><em>${escapeHtml(row.lastLabel)}</em><span class="method-chip">${escapeHtml(lastMethod)}</span></div>
 </div>
 </article>`;
}

function app(user, title, body) {
 const navHtml = NAV_GROUPS.map((group) => {
 const links = group.items.filter(([, , action]) => can(user.role, action));
 if (!links.length) return "";
 const essential = group.essential ? " nav-group-essential" : "";
 return `<details class="nav-group${essential}" data-nav-group="${escapeHtml(group.id)}">
 <summary class="nav-label">${escapeHtml(group.label)}</summary>
 <div class="nav-links">${links.map(([label, href]) => `<a href="${href}" data-nav-href="${href}">${escapeHtml(label)}</a>`).join("")}</div>
 </details>`;
 }).join("");
 const icon = (paths) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
 const tabDefs = [
 ["Home", "/app", "overview", icon('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>')],
 ["Face Clock", "/app/face", "face", icon('<circle cx="12" cy="10" r="3.2"/><path d="M5 4.5v3M5 16.5v3M19 4.5v3M19 16.5v3M5 4.5h3M16 4.5h3M5 19.5h3M16 19.5h3"/><path d="M8.5 20c.7-1.8 2-2.7 3.5-2.7s2.8.9 3.5 2.7"/>')],
 ["People", "/app/employees", "employees", icon('<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c.8-3 2.9-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><path d="M16 5.8a3 3 0 0 1 0 5.4M17.8 15.3c1.4.7 2.3 2 2.7 4.2"/>')],
 ["Reports", "/app/reports", "reports", icon('<path d="M4 4v16h16"/><path d="M8.5 16v-5M12.5 16V8M16.5 16v-8"/>')],
 ];
 const tabs = tabDefs.filter(([, , action]) => can(user.role, action)).map(([label, href, , svg]) => `<a href="${href}" data-tab-href="${href}">${svg}<span>${label}</span></a>`).join("");
 return shell(`${title} · ${user.company_name}`, `<div class="app" id="app-shell">
 <header class="mobile-bar">
 <button class="nav-toggle" type="button" id="nav-toggle" aria-expanded="false" aria-controls="app-nav">Menu</button>
 <a class="brand-lock mobile-brand" href="/app"><img src="${BRAND.logoLargeUrl}" height="28" alt="${BRAND.product}"></a>
 </header>
 <aside id="app-nav">
 <a class="brand-lock desktop-brand" href="/app"><img src="${BRAND.logoLargeUrl}" height="36" alt="${BRAND.product}"></a>
 <strong class="company-chip">${escapeHtml(user.company_name)}</strong>
 <nav>${navHtml}</nav>
 <form method="post" action="/logout"><button class="text" type="submit">Sign out</button></form>
 </aside>
 <main>${body}</main>
 </div>
 <nav class="tab-bar" aria-label="Primary">
 ${tabs}
 <button type="button" id="tab-more" aria-expanded="false">${icon('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>More</span></button>
 </nav>
 <script>
 (() => {
 const path = location.pathname.replace(/\\/$/, "") || "/";
 const groups = [...document.querySelectorAll("details.nav-group")];
 let matched = false;
 document.querySelectorAll("aside nav a[data-nav-href]").forEach((link) => {
 const href = link.getAttribute("data-nav-href");
 const exact = href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/");
 if (!exact) return;
 link.classList.add("active");
 const group = link.closest("details.nav-group");
 if (group) { group.open = true; matched = true; }
 });
 if (!matched) {
 const overview = document.querySelector('details[data-nav-group="overview"]');
 if (overview) overview.open = true;
 }
 groups.forEach((group) => {
 group.addEventListener("toggle", () => {
 if (!group.open) return;
 groups.forEach((other) => { if (other !== group) other.open = false; });
 });
 });
 document.querySelectorAll(".tab-bar a[data-tab-href]").forEach((link) => {
 const href = link.getAttribute("data-tab-href");
 const exact = href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/");
 if (exact) link.classList.add("active");
 });
 const shell = document.querySelector("#app-shell");
 const toggle = document.querySelector("#nav-toggle");
 const more = document.querySelector("#tab-more");
 const setNav = (open) => {
 shell.classList.toggle("nav-open", open);
 if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
 if (more) more.setAttribute("aria-expanded", open ? "true" : "false");
 };
 if (toggle && shell) toggle.addEventListener("click", () => setNav(!shell.classList.contains("nav-open")));
 if (more && shell) more.addEventListener("click", () => setNav(!shell.classList.contains("nav-open")));
 document.querySelectorAll("aside nav a").forEach((link) => link.addEventListener("click", () => setNav(false)));
 })();
 </script>`);
}

function shell(title, body) {
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#070709"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.webmanifest"><title>${escapeHtml(title)}</title><style>
 :root { color-scheme: dark; --bg:#070709; --panel:rgba(255,255,255,.045); --ink:#f6f4f2; --muted:#b7b1ab; --line:rgba(255,255,255,.12); --red:#ff2a3a; --good:#3ddc84; --warn:#f0b429; --out:#7eb8ff; --space-1:8px; --space-2:12px; --space-3:16px; --space-4:22px; --radius:16px; --safe-top:env(safe-area-inset-top, 0px); --safe-bottom:env(safe-area-inset-bottom, 0px); }
 * { box-sizing: border-box; } html, body { min-height:100%; } body { margin:0; color:var(--ink); font-family: "Avenir Next", "Segoe UI", sans-serif; line-height:1.4; background:radial-gradient(720px 280px at 50% -10%, rgba(255,42,58,.18), transparent 58%), var(--bg); -webkit-tap-highlight-color: transparent; overscroll-behavior-y: none; }
 a { color: white; } .mark { letter-spacing:.16em; font-size:14px; margin:0; } .mark em { color:var(--red); font-style:normal; } .sub { letter-spacing:.22em; color:var(--muted); font-size:11px; margin:4px 0 18px; }
 .brand-lock { display:flex; gap:10px; align-items:center; text-decoration:none; color:inherit; margin:0 0 14px; letter-spacing:.08em; font-size:13px; font-weight:650; }
 .brand-lock img { height:36px; width:auto; display:block; background:transparent; border-radius:0; box-shadow:none; }
 .mobile-bar { display:none; }
 .tab-bar { display:none; }
 body { touch-action:manipulation; }
 .app { display:grid; grid-template-columns:248px minmax(0,1fr); min-height:100vh; min-height:100dvh; }
 aside { background:rgba(255,255,255,.03); border-right:1px solid rgba(255,42,58,.28); padding:calc(20px + var(--safe-top)) 14px 20px; display:flex; flex-direction:column; gap:10px; }
 .company-chip { font-size:12px; color:var(--muted); font-weight:500; padding:0 10px; }
 aside nav { display:grid; gap:6px; flex:1; }
 details.nav-group { border:1px solid transparent; border-radius:14px; padding:2px; }
 details.nav-group[open] { background:rgba(255,255,255,.03); border-color:var(--line); }
 .nav-label { list-style:none; cursor:pointer; margin:0; padding:10px 12px; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); font-weight:650; display:flex; align-items:center; justify-content:space-between; gap:8px; }
 .nav-label::-webkit-details-marker { display:none; }
 .nav-label::after { content:"+"; color:var(--muted); font-size:14px; }
 details.nav-group[open] > .nav-label::after { content:"–"; }
 .nav-group-essential { background:rgba(255,42,58,.07); border-color:rgba(255,42,58,.22) !important; }
 .nav-group-essential > .nav-label { color:var(--red); }
 .nav-links { display:grid; gap:2px; padding:0 4px 8px; }
 aside nav a { display:block; color:var(--muted); text-decoration:none; padding:8px 12px; border-radius:10px; font-size:13px; }
 aside nav a:hover, aside nav a.active { color:white; background:rgba(255,42,58,.14); }
 main { padding:24px 28px calc(48px + var(--safe-bottom)); min-width:0; }
 h1 { font-weight:560; letter-spacing:-.04em; margin:0; font-size:clamp(26px, 3.2vw, 36px); }
 h2 { font-weight:560; letter-spacing:-.03em; margin:0 0 6px; font-size:18px; }
 .muted, .eyebrow { color:var(--muted); } .eyebrow { text-transform:uppercase; letter-spacing:.14em; font-size:11px; margin:0 0 6px; color:var(--red); }
 .head { display:flex; justify-content:space-between; gap:var(--space-3); align-items:end; margin-bottom:var(--space-3); }
 .stats { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:var(--space-2); }
 .stats-command { margin-bottom:var(--space-2); }
 .stat, .card { background:var(--panel); border:1px solid var(--line); border-radius:var(--radius); }
 .stat { padding:14px 14px 12px; border-top:2px solid var(--red); } .stat span { color:var(--muted); font-size:12px; } .stat strong { display:block; font-size:26px; margin-top:6px; letter-spacing:-.04em; }
 .metric-pair { display:grid; grid-template-columns:1fr 1fr; gap:var(--space-2); margin-top:var(--space-2); }
 .metric-card { margin-top:0; padding:18px 20px; }
 .metric-value { margin:4px 0 8px; font-size:clamp(40px, 6vw, 56px); font-weight:600; letter-spacing:-.05em; line-height:1; }
 .metric-value span { font-size:.55em; color:var(--muted); margin-left:2px; }
 .split, .stations { display:grid; grid-template-columns:1.15fr .85fr; gap:var(--space-2); margin-top:var(--space-2); } .stations { grid-template-columns:1fr 1fr; }
 .card { padding:18px 18px 16px; margin-top:var(--space-2); } .card.compact { padding:14px 16px; } .card-head { display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin-bottom:8px; } .card-head.tight { margin-top:14px; }
 .card-head a { text-decoration:none; font-size:12px; color:var(--muted); }
 .face-essential { border-color:rgba(255,42,58,.35); background:rgba(255,42,58,.07); }
 .face-list { display:grid; gap:10px; margin-top:8px; } .face-row { display:flex; justify-content:space-between; gap:14px; align-items:center; flex-wrap:wrap; margin-top:0; padding:14px 16px; }
 .face-row h2 { font-size:17px; margin:0; }
 .people-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:var(--space-2); }
 .person-card { display:flex; justify-content:space-between; gap:12px; align-items:center; padding:12px 14px; border:1px solid var(--line); border-radius:var(--radius); background:var(--panel); }
 .person-main { display:flex; gap:12px; align-items:center; text-decoration:none; color:inherit; min-width:0; flex:1; }
 .person-avatar { width:44px; height:44px; border-radius:12px; overflow:hidden; background:rgba(255,42,58,.12); border:1px solid var(--line); display:grid; place-items:center; flex:0 0 auto; }
 .person-photo { width:100%; height:100%; object-fit:cover; display:block; }
 .person-initials { font-size:13px; font-weight:650; letter-spacing:.04em; color:var(--ink); }
 .person-copy { display:grid; gap:2px; min-width:0; } .person-copy strong { font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
 .person-meta { font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
 .person-side { display:grid; gap:6px; justify-items:end; flex:0 0 auto; }
 .register-panel { margin-top:var(--space-3); }
 .register-form, form.register-form, .form-grid { max-width:none; }
 .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:var(--space-2); margin-top:var(--space-2); }
 .tight-form { margin-top:10px; }
 .inline-form { display:flex; flex-wrap:wrap; gap:10px; align-items:end; max-width:none; margin-top:12px; }
 .inline-form label { flex:1 1 220px; }
 .profile-strip .status-line { margin:0 0 8px; font-size:14px; }
 .enroll-stack { margin-top:var(--space-2); } .enroll-stack .step-label { margin-bottom:8px; }
 .muted.tight { margin-top:6px; font-size:12px; }
 table { width:100%; border-collapse:collapse; } th, td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--line); font-size:13px; }
 table.dense th, table.dense td { padding:8px 6px; }
 .bars { display:flex; align-items:end; gap:6px; height:96px; } .bars div { flex:1; display:flex; flex-direction:column; justify-content:end; align-items:center; height:100%; } .bars span { display:block; width:100%; background:var(--red); border-radius:6px 6px 0 0; min-height:4px; } .bars small { font-size:10px; color:var(--muted); margin-top:4px; }
 form { display:grid; gap:10px; max-width:480px; margin-top:14px; } label, .check { display:grid; gap:5px; font-size:13px; } input, select, textarea { background:rgba(0,0,0,.35); color:white; border:1px solid var(--line); border-radius:12px; padding:11px 12px; font:inherit; }
 .button, button.button { background:var(--red); color:white; border:0; border-radius:12px; padding:11px 16px; font:inherit; font-weight:600; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; }
 .button:hover, button.button:hover { filter:brightness(1.06); }
 .quiet { background:transparent; border:1px solid rgba(255,42,58,.45); color:#fff; } button.text { background:none; border:0; color:var(--muted); padding:12px 0; font:inherit; text-align:left; }
 .button-block { width:100%; } .auth-form { max-width:100%; margin-top:22px; } .auth-form #login-edit { display:grid; gap:24px; } .auth-actions { display:grid; gap:12px; } .auth-secondary { margin-top:22px; } .auth-secondary a { color:var(--muted); font-size:13px; }
 .gate { max-width:560px; margin:0 auto; padding:48px 22px 40px; } .gate-login { max-width:420px; } .gate-login h1 { font-size:clamp(28px, 5vw, 36px); } .gate-login .lead { margin:10px 0 0; font-size:15px; } .lead { color:var(--muted); } .error { color:#f0c2c6; } .row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
 .pill { display:inline-flex; align-items:center; padding:5px 10px; border-radius:999px; border:1px solid var(--line); font-size:11px; color:var(--muted); text-transform:capitalize; } .pill.good { color:var(--good); border-color:rgba(61,220,132,.35); background:rgba(61,220,132,.08); }
 .attend-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:10px; margin-top:12px; }
 .attend-grid.compact { margin-top:8px; grid-template-columns:1fr; }
 .attend-block { border:1px solid var(--line); border-radius:14px; padding:12px; background:rgba(255,255,255,.03); border-left:4px solid var(--muted); }
 .attend-block.state-in { border-left-color:var(--good); background:rgba(61,220,132,.08); }
 .attend-block.state-out { border-left-color:var(--out); background:rgba(126,184,255,.08); }
 .attend-block.state-leave { border-left-color:var(--warn); background:rgba(240,180,41,.08); }
 .attend-block.state-absent { border-left-color:var(--red); background:rgba(255,42,58,.07); }
 .attend-top { display:flex; justify-content:space-between; gap:8px; align-items:start; margin-bottom:8px; }
 .attend-top strong { font-size:14px; } .attend-state { font-size:11px; letter-spacing:.04em; text-transform:uppercase; color:var(--muted); }
 .attend-meta { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
 .attend-meta div { display:grid; gap:2px; } .attend-meta em { font-style:normal; font-weight:600; font-size:13px; }
 .method-chip { display:inline-flex; width:fit-content; padding:2px 7px; border-radius:7px; border:1px solid var(--line); font-size:10px; letter-spacing:.04em; color:var(--muted); text-transform:uppercase; }
 [hidden] { display:none !important; }
 .plans { display:grid; gap:8px; } .choice { display:flex; gap:10px; align-items:center; } .mono { font-family: ui-monospace, monospace; word-break:break-all; }
 .preview { width:100%; height:min(640px, 70vh); border:1px solid var(--line); border-radius:var(--radius); background:#0d0d0d; }
 fieldset { border:1px solid var(--line); border-radius:14px; padding:14px; } .legal { color:var(--muted); font-size:12px; padding:8px 28px 28px; }
 .pass { border:1px solid var(--line); border-radius:20px; padding:16px; background:rgba(159,29,45,.18); }
 .pass .live { letter-spacing:.18em; color:#3ddc84; font-size:12px; }
 .pass .qr img { background:#fff; border-radius:14px; padding:8px; }
 @media (max-width:1100px) {
 .stats, .stats-command, .attend-summary { grid-template-columns:repeat(3, minmax(0,1fr)); }
 }
 @media (max-width:900px) {
 .mobile-bar { display:flex; align-items:center; gap:12px; position:sticky; top:0; z-index:12; padding:calc(10px + var(--safe-top)) 12px 10px; background:rgba(7,7,9,.94); border-bottom:1px solid var(--line); backdrop-filter:blur(16px); }
 .nav-toggle { background:rgba(255,255,255,.05); border:1px solid var(--line); color:var(--ink); border-radius:12px; padding:10px 14px; font:inherit; min-height:44px; }
 .desktop-brand { display:none; } .mobile-brand { margin:0; }
 .mobile-brand img { height:28px; }
 .app { grid-template-columns:1fr; grid-template-rows:auto auto 1fr; }
 aside { display:none; border-right:0; border-bottom:1px solid var(--line); padding:12px; max-height:none; }
 .app.nav-open aside { display:flex; position:fixed; top:0; bottom:0; left:0; z-index:40; width:min(84vw, 320px); max-height:none; overflow-y:auto; background:#0b0b0e; padding:calc(16px + var(--safe-top)) 14px calc(20px + var(--safe-bottom)); box-shadow:24px 0 60px rgba(0,0,0,.5); }
 .company-chip { display:block; }
 aside form { display:block; }
 .tab-bar { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:2px; position:fixed; left:0; right:0; bottom:0; z-index:30; padding:8px 8px calc(8px + var(--safe-bottom)); background:rgba(7,7,9,.93); border-top:1px solid var(--line); backdrop-filter:blur(18px); }
 .tab-bar a, .tab-bar button { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; min-height:52px; padding:6px 2px; border:0; border-radius:14px; background:transparent; color:var(--muted); text-decoration:none; font-size:10px; letter-spacing:.03em; cursor:pointer; -webkit-tap-highlight-color:transparent; }
 .tab-bar a.active { color:#fff; background:rgba(255,42,58,.16); }
 .tab-bar a.active svg { color:var(--red); }
 .stats, .stats-command { grid-template-columns:repeat(2, minmax(0,1fr)); }
 .metric-pair, .split, .stations, .attend-summary, .form-grid, .stack-mobile { grid-template-columns:1fr; }
 .people-grid { grid-template-columns:1fr; }
 main { padding:16px 14px calc(104px + var(--safe-bottom)); }
 .card { padding:14px; border-radius:20px; }
 .head { flex-direction:column; align-items:start; }
 .person-card { align-items:stretch; flex-direction:column; }
 .person-side { justify-items:start; grid-auto-flow:column; grid-template-columns:none; display:flex; flex-wrap:wrap; }
 .legal { padding-bottom:calc(104px + var(--safe-bottom)); }
 input, select, textarea, .button, button.button { font-size:16px; min-height:48px; }
 .attend-grid { grid-template-columns:1fr; }
 .metric-value { font-size:44px; }
 }
 @media (display-mode: standalone) {
 body { user-select:none; }
 aside { -webkit-user-select:none; }
 }
 </style></head><body>${body}<p class="legal">© Red Face (Pty) Ltd. Licensed software.</p></body></html>`;
}

function escapeHtml(value) {
 return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
