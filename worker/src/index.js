import { adminGate, holdPage, landingPage, privacyPage, reviewPage, signupPage, unsubscribePage } from "./site.js";
import { encode, renderSVG } from "../vendor/uqr.mjs";
import {
 adminCookie,
 can,
 clearAllCookies,
 clearAdminCookie,
 companyApiToken,
 issueCompanyApiKey,
 listCompanyApiKeys,
 openToken,
 readAdminSession,
 readApiCompany,
 readSession,
 revokeCompanyApiKey,
 sessionCookie,
 signSession,
} from "./auth.js";
import { METHODS, zonedNow, publicEmployee } from "./clock.js";
import { issueFaceTicket, randomToken } from "./crypto.js";
import {
 challengeStatus,
 confirmChallenge,
 httpError,
 kioskSnapshot,
 latestEvent,
 openChallenge,
 recordAccessEnter,
 recordAttendance,
 resolveEmployee,
} from "./db.js";
import {
 accessPage,
 assetsPage,
 attendancePage,
 auditPage,
 billingPage,
 credentialCardPage,
 employeePage,
 employeesPage,
 facePage,
 jobDetailPage,
 jobsPage,
 leavePage,
 loginPage,
 overviewPage,
 pendingPage,
 reportsPage,
 settingsPage,
 shiftsPage,
 stationPreview,
 stationsPage,
 verifyPage,
 visitorsPage,
 zonesPage,
} from "./manage.js";
import { listAuditEvents, recordCorrectiveEvent } from "./audit.js";
import { scheduleApprovalAlert, scheduleClockAlerts } from "./alerts.js";
import {
 assetTrail,
 checkoutAsset,
 createAsset,
 createSite,
 createVisitor,
 createZone,
 grantZonePermission,
 issueVisitorQr,
 listAssets,
 listSites,
 listVisitors,
 listZones,
 listZonePresence,
 recentZoneAccess,
 returnAsset,
 setStationSite,
 setStationZone,
 updateZoneCapacity,
 zoneOccupancySummary,
 getPresence,
} from "./access.js";
import {
 createWebhook,
 deleteWebhook,
 listWebhooks,
 scheduleWebhook,
 supportedWebhookEvents,
} from "./integrations.js";
import {
 assignEmployee,
 assignmentHoursForMonth,
 attachEvidence,
 createAssignment,
 decideApproval,
 getAssignment,
 listAssignmentTrail,
 listAssignments,
 requestApproval,
 startAssignment,
} from "./ops.js";
import { applyIndustryTemplate } from "./industry-templates.js";
import { sendMonthlyReportEmail, sendOpsAlert, sendPaymentReceivedEmail, sendSignupAlert, sendVerificationEmail } from "./mail.js";
import { serveFaceAsset } from "./face-assets.js";
import { kioskPage, phoneConfirmPage, phonePage } from "./page.js";
import { reportCsv, reportHtml, reportPdf } from "./payroll.js";
import { isComplimentaryEmail, monthlyZarCents, PRICING, setupProductLabel, subscriptionProductLabel } from "./pricing.js";
import {
 activatePaidPlan,
 authenticate,
 board,
 confirmCredential,
 consentRows,
 createEmployee,
 updateEmployeeClockIdentity,
 createLeave,
 createStation,
 currentUser,
 businessDocument,
 deleteFace,
 finalisePayroll,
 hasFeature,
 monthlyReport,
 employeeAttendance,
 employeeHasFace,
 employeeInCompany,
 inviteUser,
 issueCredential,
 issuePin,
 issueVerification,
 listCredentials,
 listEmployees,
 listLeave,
 listShifts,
 createShift,
 deleteShift,
 saveCompanyHours,
 saveTrustSettings,
 payPolicy,
 markEmailVerified,
 markOwnerEmailVerified,
 ownerForCompany,
 pendingOwner,
 listApplications,
 listBusinessDocuments,
 listIncidents,
 recordIncident,
 listStations,
 listTeam,
 markCompanySetupPaid,
 recordConsent,
 withdrawFaceConsent,
 completeErasure,
 registerCompany,
 reviewCompany,
 saveBusinessDocument,
 revokeCredential,
 saveCompany,
 saveDocument,
 saveEmployeePay,
 saveFaceTemplate,
 savePayPolicy,
 savePhoto,
 stationDirectory,
 subscriptionFor,
 updateStation,
} from "./platform.js";

export default {
 async fetch(request, env, ctx) {
 const started = performance.now();
 const url = new URL(request.url);
 try {
 const response = await route(request, env, url, ctx);
 response.headers.set("server-timing", `app;dur=${Math.round(performance.now() - started)}`);
 return response;
 } catch (error) {
 const status = error.status || 500;
 const message = status === 500 ? "The platform could not complete that." : error.message;
 if (status >= 500) {
 try { await recordIncident(env.DB, { path: url.pathname, status, code: error.code, message: error.message || message }); } catch { /* the original failure still has to be shown */ }
 }
 if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/v/") || url.pathname.endsWith("/face")) {
 return timed(json({
 error: message,
 code: error.code || "error",
 attendanceEventId: error.attendanceEventId || null,
 eventType: error.eventType || null,
 }, status), started);
 }
 return timed(html(`<p>${escapeText(message)}</p> <p><a href="/">Back</a></p>`, status), started);
 }
 },
 async scheduled(controller, env, ctx) {
 ctx.waitUntil(runFaceIndexReconcile(env));
 },
};

async function syncFaceIndex(env, companyId, employeeId) {
 try {
 const { syncEmployeeFaceIndex } = await import("./face-index.js");
 const result = await syncEmployeeFaceIndex(env.DB, env.FACE_INDEX, { companyId, employeeId });
 if (!result.ok) {
 console.log(JSON.stringify({ event: "face_index_sync_failed", companyId, employeeId, reason: result.reason }));
 try {
 await recordIncident(env.DB, { path: "/face-index", status: 500, code: "face_index_sync_failed", message: result.reason || "Face index sync failed." });
 } catch (_) {}
 }
 return result;
 } catch (error) {
 console.log(JSON.stringify({ event: "face_index_sync_failed", companyId, employeeId, error: String(error?.message || error) }));
 try {
 await recordIncident(env.DB, { path: "/face-index", status: 500, code: "face_index_sync_failed", message: String(error?.message || error) });
 } catch (_) {}
 return { ok: false, reason: String(error?.message || error) };
 }
}

async function runFaceIndexReconcile(env) {
 try {
 const { reconcileFaceIndex } = await import("./face-index.js");
 const result = await reconcileFaceIndex(env.DB, env.FACE_INDEX);
 if (!result.ok) {
 await recordIncident(env.DB, { path: "/face-index", status: 500, code: "face_index_reconcile_failed", message: `Face index reconcile ${result.status}: ${result.failed} failed.` });
 }
 return result;
 } catch (error) {
 console.log(JSON.stringify({ event: "face_index_reconcile_failed", error: String(error?.message || error) }));
 try {
 await recordIncident(env.DB, { path: "/face-index", status: 500, code: "face_index_reconcile_failed", message: String(error?.message || error) });
 } catch (_) {}
 return { ok: false, reason: String(error?.message || error) };
 }
}

async function route(request, env, url, ctx) {
 const faceAsset = await serveFaceAsset(request, env, url.pathname, ctx);
 if (faceAsset) return faceAsset;
 if (url.pathname === "/assets/mail-mark.png" || url.pathname === "/assets/mail-logo.png") {
 const assets = await import("./brand-assets.js");
 const b64 = url.pathname.endsWith("mail-logo.png") ? assets.MAIL_LOGO_PNG_BASE64 : assets.MAIL_MARK_PNG_BASE64;
 const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
 return new Response(bytes, {
 headers: {
 "content-type": "image/png",
 "cache-control": "public, max-age=86400",
 },
 });
 }
 if (url.pathname === "/") return html(landingPage(), 200, "public, max-age=60");
 if (url.pathname === "/privacy") return html(privacyPage(), 200, "public, max-age=300");
 if (url.pathname === "/unsubscribe") return html(unsubscribePage(), 200, "public, max-age=300");
 if (url.pathname === "/manifest.webmanifest") {
 return new Response(JSON.stringify({
 name: "Clok It",
 short_name: "Clok It",
 start_url: "/app",
 display: "standalone",
 background_color: "#070709",
 theme_color: "#070709",
 icons: [
 { src: "/assets/mail-mark.png", sizes: "192x192", type: "image/png", purpose: "any" },
 { src: "/assets/mail-logo.png", sizes: "512x512", type: "image/png", purpose: "any" },
 ],
 }), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=3600" } });
 }
 if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return platformReview(request, env, url);
 if (url.pathname === "/signup") return signup(request, env, url);
 if (url.pathname === "/signup/resend" && request.method === "POST") return resendVerification(request, env, url);
 if (url.pathname.startsWith("/verify/")) return verifyEmail(request, env, url);
 if (url.pathname === "/login") return login(request, env);
 if (url.pathname === "/logout" && request.method === "POST") return redirect("/", clearAllCookies());
 if (url.pathname === "/app" || url.pathname.startsWith("/app/")) return dashboard(request, env, url, ctx);
 if (url.pathname.startsWith("/t/")) return html(credentialCardPage(decodeURIComponent(url.pathname.slice(3))));
 if (url.pathname.startsWith("/s/")) {
 const code = decodeURIComponent(url.pathname.slice(3));
 return html(kioskPage(code));
 }
 if (url.pathname === "/api/kiosk") return json(await kioskPayload(env, url));
 if (url.pathname === "/api/kiosk/people") {
 const directory = await stationDirectory(env.DB, url.searchParams.get("code") ?? "");
 if (!directory) throw httpError("This clocking station is not registered.", 404, "station_missing");
 return json(directory);
 }
 if (url.pathname === "/api/qr" && request.method === "POST") return json(await createQr(request, env, url));
 if (url.pathname.startsWith("/api/qr/") && request.method === "GET") {
 return json(await qrStatus(decodeURIComponent(url.pathname.slice("/api/qr/".length)), env));
 }
 if (url.pathname === "/api/v1/attendance" && request.method === "GET") return json(await apiAttendance(request, env, url));
 const attendanceEventMatch = url.pathname.match(/^\/api\/v1\/attendance\/events\/([^/]+)$/);
 if (attendanceEventMatch && request.method === "GET") {
  return json(await apiAttendanceEvent(request, env, decodeURIComponent(attendanceEventMatch[1])));
 }
 if (url.pathname === "/api/v1/sites" && request.method === "GET") return json(await apiSites(request, env));
 if (url.pathname === "/api/v1/presence" && request.method === "GET") return json(await apiPresence(request, env, url));
 if (url.pathname === "/api/v1/employees" && request.method === "GET") return json(await apiEmployees(request, env, url));
 if (url.pathname === "/api/v1/employees" && request.method === "POST") return json(await apiCreateEmployee(request, env));
 const employeeApiMatch = url.pathname.match(/^\/api\/v1\/employees\/([^/]+)$/);
 if (employeeApiMatch && (request.method === "PATCH" || request.method === "PUT" || request.method === "POST")) {
  return json(await apiUpdateEmployee(request, env, decodeURIComponent(employeeApiMatch[1])));
 }
 if (url.pathname === "/api/v1/stations" && request.method === "GET") return json(await apiStations(request, env));
 if (url.pathname === "/api/identify" && request.method === "POST") return json(await identify(request, env));
 if (url.pathname === "/api/clock" && request.method === "POST") return json(await clock(request, env, ctx));
 if (url.pathname.startsWith("/v/")) return phone(request, env, url, ctx);
 return json({ error: "Not found." }, 404);
}

function hasFile(file) {
 return file && typeof file !== "string" && file.size > 0;
}

async function signup(request, env, url) {
 if (request.method !== "POST") return html(signupPage());
 const form = await request.formData();
 const values = Object.fromEntries([...form].filter(([, value]) => typeof value === "string"));
 try {
 if (!hasFile(form.get("registration"))) throw httpError("Upload the business document.", 400, "file_missing");
 const account = await registerCompany(env.DB, values);
 const kind = values.businessType === "sole" ? "sole-proof" : "cipc";
 await saveBusinessDocument(env.DB, env.FILES, account.companyId, kind, form.get("registration"));
 if (hasFile(form.get("addressProof"))) await saveBusinessDocument(env.DB, env.FILES, account.companyId, "address", form.get("addressProof"));
 if (hasFile(form.get("authority"))) await saveBusinessDocument(env.DB, env.FILES, account.companyId, "authority", form.get("authority"));
 const token = await issueVerification(env.DB, account.uid, account.companyId);
 const link = `${url.origin}/verify/${token}`;
 let warning = "";
 try {
 await sendVerificationEmail(env, { to: String(values.email), companyName: String(values.companyName), link });
 } catch (error) {
 warning = error.message || "The account was created, but the verification email could not be sent. Use the on-page link below.";
 }
 try {
 await sendSignupAlert(env, {
 companyName: String(values.companyName),
 ownerName: String(values.ownerName),
 email: String(values.email),
 businessType: values.businessType,
 reviewLink: `${url.origin}/admin`,
 });
 } catch (error) {
 warning = warning || error.message || "The application was saved, but the admin email could not be sent.";
 }
 return html(pendingPage({ email: String(values.email), warning, verifyLink: link }));
 } catch (error) {
 if (!error.status) throw error;
 return html(signupPage({ error: error.message, values }), error.status);
 }
}

async function resendVerification(request, env, url) {
 const email = String((await request.formData()).get("email") ?? "");
 const owner = await pendingOwner(env.DB, email);
 if (owner && !owner.activated_at) {
 const company = await env.DB.prepare("SELECT name FROM companies WHERE id = ?").bind(owner.company_id).first();
 const token = await issueVerification(env.DB, owner.id, owner.company_id);
 const link = `${url.origin}/verify/${token}`;
 try {
 await sendVerificationEmail(env, { to: email, companyName: company?.name ?? "your company", link });
 } catch (error) {
 return html(pendingPage({ email, warning: error.message || "The email could not be sent. Use the on-page link below.", verifyLink: link }));
 }
 return html(pendingPage({ email, verifyLink: link }));
 }
 return html(pendingPage({ email }));
}

async function verifyEmail(request, env, url) {
 const token = decodeURIComponent(url.pathname.slice("/verify/".length));
 try {
 const row = await markEmailVerified(env.DB, token);
 return html(verifyPage({ companyName: row.company_name, token, verified: true }));
 } catch (error) {
 if (!error.status) throw error;
 return html(verifyPage({ companyName: "This workspace", token, error: error.message }), error.status);
 }
}

function platformAdmins(env) {
 return String(env.PLATFORM_ADMINS || "info@redface.co.za")
 .split(",")
 .map((item) => item.trim().toLowerCase())
 .filter(Boolean);
}

function platformAdminEmail(env) {
 return platformAdmins(env)[0] || "info@redface.co.za";
}

function isPlatformAdmin(env, email) {
 return platformAdmins(env).includes(String(email || "").toLowerCase());
}

function secureEqual(left, right) {
 const a = String(left ?? "");
 const b = String(right ?? "");
 const max = Math.max(a.length, b.length);
 let difference = a.length === b.length ? 0 : 1;
 for (let index = 0; index < max; index += 1) {
 difference |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
 }
 return difference === 0;
}

function platformAdminPasswordOk(env, password) {
 const expected = String(env.PLATFORM_ADMIN_PASSWORD || "");
 if (!expected || !password) return false;
 return secureEqual(expected, String(password));
}

async function documentsFor(env, applications) {
 const documentsByCompany = {};
 for (const item of applications) {
 if (item.status === "active") continue;
 documentsByCompany[item.id] = await listBusinessDocuments(env.DB, item.id);
 }
 return documentsByCompany;
}

async function platformReview(request, env, url) {
 const ownerEmail = platformAdminEmail(env);
 if (url.pathname === "/admin/logout" && request.method === "POST") {
 return redirect("/admin", clearAdminCookie());
 }
 if (url.pathname === "/admin/login" && request.method === "POST") {
 const form = await request.formData();
 const email = String(form.get("email") || "").trim().toLowerCase();
 const password = String(form.get("password") || "");
 const allowed = isPlatformAdmin(env, email);
 let passwordOk = allowed && platformAdminPasswordOk(env, password);
 if (allowed && !passwordOk && password) {
 try {
 const account = await authenticate(env.DB, email, password);
 if (account && isPlatformAdmin(env, account.email || email)) passwordOk = true;
 } catch {
 passwordOk = false;
 }
 }
 if (!allowed || !passwordOk) {
 return html(adminGate({ error: "Sign-in failed." }), 401);
 }
 const cookieToken = await signSession(env.SESSION_SECRET, {
 uid: "platform-admin",
 companyId: "platform",
 role: "platform",
 email,
 exp: Date.now() + 12 * 60 * 60 * 1000,
 });
 return redirect("/admin", adminCookie(cookieToken));
 }
 if (url.pathname === "/admin/enter") {
 // Legacy emailed links still redeem once, then use the same cookie desk.
 const session = await openToken(env.SESSION_SECRET, url.searchParams.get("token"));
 if (session?.role !== "platform" || !isPlatformAdmin(env, session.email)) {
 return html(adminGate({ error: "Sign-in failed." }), 401);
 }
 const cookieToken = await signSession(env.SESSION_SECRET, {
 uid: "platform-admin",
 companyId: "platform",
 role: "platform",
 email: session.email,
 exp: Date.now() + 12 * 60 * 60 * 1000,
 });
 return redirect("/admin", adminCookie(cookieToken));
 }
 const admin = await platformOwner(request, env);
 if (!admin) return html(adminGate());
 const documentMatch = url.pathname.match(/^\/admin\/documents\/([^/]+)$/);
 if (documentMatch) {
 const document = await businessDocument(env.DB, documentMatch[1]);
 if (!document) return new Response("Not found.", { status: 404 });
 const object = await env.FILES.get(document.object_key);
 if (!object) return new Response("Not found.", { status: 404 });
 return new Response(object.body, {
 headers: {
 "content-type": document.content_type,
 "content-disposition": `attachment; filename="${String(document.filename).replaceAll('"', "")}"`,
 "cache-control": "private, no-store",
 },
 });
 }
 const reviewMatch = url.pathname.match(/^\/admin\/companies\/([^/]+)$/);
 if (reviewMatch && request.method === "POST") {
 const form = await request.formData();
 const action = String(form.get("action") ?? "");
 const note = form.get("note");
 try {
 if (action === "resend_verify") {
 const owner = await ownerForCompany(env.DB, reviewMatch[1]);
 if (!owner) throw httpError("That business was not found.", 404, "company_missing");
 if (owner.email_verified_at) {
 return redirect("/admin?notice=" + encodeURIComponent("Email is already verified."));
 }
 const token = await issueVerification(env.DB, owner.id, reviewMatch[1]);
 await sendVerificationEmail(env, {
 to: owner.email,
 companyName: owner.company_name,
 link: `${url.origin}/verify/${token}`,
 });
 await env.DB.prepare(
 "INSERT INTO verification_events (id, company_id, actor_email, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
 ).bind(crypto.randomUUID(), reviewMatch[1], admin.email || ownerEmail, "resend_verify", note ? String(note).slice(0, 200) : null, new Date().toISOString()).run();
 return redirect("/admin?notice=" + encodeURIComponent(`Verification email sent to ${owner.email}. Ask them to check inbox and spam.`));
 }
 if (action === "mark_verified") {
 const owner = await markOwnerEmailVerified(env.DB, reviewMatch[1], admin.email || ownerEmail, note);
 return redirect("/admin?notice=" + encodeURIComponent(`Marked ${owner.email} as verified. You can approve now.`));
 }
 await reviewCompany(env.DB, reviewMatch[1], action, admin.email || ownerEmail, note);
 if (action === "approve" || action === "reactivate") {
 try {
 const company = await env.DB.prepare("SELECT industry, industry_template_applied_at FROM companies WHERE id = ?").bind(reviewMatch[1]).first();
 if (company && !company.industry_template_applied_at) {
 await applyIndustryTemplate(env.DB, reviewMatch[1], company.industry || "Other", { actorUserId: null });
 }
 } catch (templateError) {
 console.log(JSON.stringify({ event: "industry_template_auto_failed", error: String(templateError?.message || templateError) }));
 }
 }
 return redirect("/admin");
 } catch (error) {
 try {
 await recordIncident(env.DB, { path: url.pathname, status: error.status || 500, code: error.code || "review_failed", message: error.message });
 } catch { /* ignore incident write failures */ }
 const applications = await listApplications(env.DB);
 return html(reviewPage({
 applications,
 documentsByCompany: await documentsFor(env, applications),
 incidents: await listIncidents(env.DB),
 email: admin.email || ownerEmail,
 error: error.message || "The review could not be saved.",
 }), error.status || 400);
 }
 }
 const applications = await listApplications(env.DB);
 const notice = url.searchParams.get("notice") || "";
 return html(reviewPage({
 applications,
 documentsByCompany: await documentsFor(env, applications),
 incidents: await listIncidents(env.DB),
 email: admin.email || ownerEmail,
 notice,
 }));
}

async function platformOwner(request, env) {
 const admin = await readAdminSession(request, env.SESSION_SECRET);
 if (!admin) return null;
 if (!isPlatformAdmin(env, admin.email)) return null;
 return admin;
}

async function login(request, env) {
 if (request.method !== "POST") return html(loginPage());
 const form = await request.formData();
 try {
 const account = await authenticate(env.DB, form.get("email"), form.get("password"));
 return redirect("/app", await sessionCookieFor(env, account));
 } catch (error) {
 if (!error.status) throw error;
 return html(loginPage({ error: error.message }), error.status);
 }
}

async function dashboard(request, env, url, ctx) {
 const user = await currentUser(env.DB, await readSession(request, env.SESSION_SECRET));
 if (!user) return redirect("/login");
 const path = url.pathname;
 if (user.company_status !== "active") {
 if (path === "/app/verification-documents" && request.method === "POST") {
 await saveBusinessDocument(env.DB, env.FILES, user.company_id, "extra", (await request.formData()).get("extra"));
 return redirect("/app");
 }
 if (path === "/app/billing/checkout" && request.method === "POST") {
 return paystackCheckout(env, user, await request.formData(), url.origin);
 }
 const notice = path === "/app" || path === "/app/billing" ? await confirmPaystackReturn(env, user, url) : "";
 return html(holdPage({
 user,
 documents: await listBusinessDocuments(env.DB, user.company_id),
 notice,
 pricing: PRICING,
 complimentary: isComplimentaryEmail(user.email) || isComplimentaryEmail(user.contact_email),
 }));
 }

 const local = zonedNow(new Date(), user.timezone);
 const guard = (action) => {
 if (!can(user.role, action)) throw httpError("You cannot open that section.", 403, "forbidden");
 };
 const todayBoard = () => board(env.DB, user.company_id, local.workDate, user.timezone, user.default_start || "08:00");

 if (path === "/app") {
 guard("overview");
 return html(overviewPage({ user, board: await todayBoard(), workDate: local.dateLabel }));
 }

 if (path === "/app/employees") {
 if (!can(user.role, "employees")) throw httpError("You cannot manage employees.", 403, "forbidden");
 if (request.method === "POST") {
 const form = await request.formData();
 try {
 const createdId = await createEmployee(env.DB, user.company_id, Object.fromEntries(form));
 await notifyEmployeeAdded(env, user, createdId);
 return redirect(`/app/employees/${createdId}?added=1`);
 } catch (error) {
 if (!error.status) throw error;
 const listed = await listEmployees(env.DB, user.company_id, 0);
 return html(employeesPage({ user, ...listed, page: 0, error: error.message }), error.status);
 }
 }
 const page = Number(url.searchParams.get("page") || 0);
 const listed = await listEmployees(env.DB, user.company_id, Number.isFinite(page) ? page : 0);
 return html(employeesPage({ user, ...listed, page: Number.isFinite(page) ? page : 0 }));
 }

 const credentialAction = path.match(/^\/app\/employees\/([^/]+)\/(nfc|qr|pin|consent)$/);
 if (credentialAction && request.method === "POST") {
 guard("credentials");
 const employeeId = credentialAction[1];
 const action = credentialAction[2];
 if (action === "consent") {
 guard("face");
 await recordConsent(env.DB, user.company_id, employeeId);
 return redirect("/app/face");
 }
 if (action === "pin") {
 const form = await request.formData();
 await issuePin(env.DB, user.company_id, employeeId, form.get("pin"));
 return redirect(`/app/employees/${employeeId}`);
 }
 const issued = await issueCredential(env.DB, user.company_id, employeeId, action);
 const link = `${url.origin}/t/${issued.token}`;
 const employee = await employeeInCompany(env.DB, user.company_id, employeeId);
 return employeeView(env, user, employee, {
 issued: { id: issued.id, method: action, url: link, png: action === "qr" ? await qrPng(link) : "" },
 });
 }

 const faceDelete = path.match(/^\/app\/employees\/([^/]+)\/face\/delete$/);
 if (faceDelete && request.method === "POST") {
 guard("face");
 await deleteFace(env.DB, user.company_id, faceDelete[1]);
 await syncFaceIndex(env, user.company_id, faceDelete[1]);
 return redirect(`/app/employees/${faceDelete[1]}`);
 }
 const consentWithdraw = path.match(/^\/app\/employees\/([^/]+)\/consent\/withdraw$/);
 if (consentWithdraw && request.method === "POST") {
 guard("face");
 await withdrawFaceConsent(env.DB, user.company_id, consentWithdraw[1], user.id);
 await syncFaceIndex(env, user.company_id, consentWithdraw[1]);
 return redirect(`/app/employees/${consentWithdraw[1]}?withdrawn=1`);
 }
 const erasureMatch = path.match(/^\/app\/employees\/([^/]+)\/erasure$/);
 if (erasureMatch && request.method === "POST") {
 guard("settings");
 const form = await request.formData();
 await completeErasure(env.DB, user.company_id, erasureMatch[1], {
 reason: String(form.get("reason") || ""),
 actorUserId: user.id,
 });
 await syncFaceIndex(env, user.company_id, erasureMatch[1]);
 return redirect("/app/employees?erased=1");
 }
 const payMatch = path.match(/^\/app\/employees\/([^/]+)\/pay$/);
 if (payMatch && request.method === "POST") {
 guard("settings");
 if (!hasFeature(await subscriptionFor(env.DB, user.company_id), "payroll")) throw httpError("Payroll is not included on this subscription.", 402, "plan_feature");
 await saveEmployeePay(env.DB, user.company_id, payMatch[1], Object.fromEntries(await request.formData()));
 return redirect(`/app/employees/${payMatch[1]}`);
 }

 const faceMatch = path.match(/^\/app\/employees\/([^/]+)\/face$/);
 if (faceMatch && request.method === "POST") {
 guard("face");
 const body = await request.json();
 if (body.consent !== true) throw httpError("Confirm biometric consent before saving a face template.", 400, "consent_required");
 await saveFaceTemplate(env.DB, user.company_id, faceMatch[1], body.samples);
 await notifyFaceEnrolled(env, user.company_id, faceMatch[1]);
 await syncFaceIndex(env, user.company_id, faceMatch[1]);
 return json({ ok: true });
 }

 const photoMatch = path.match(/^\/app\/employees\/([^/]+)\/photo$/);
 if (photoMatch && request.method === "POST") {
 guard("employees");
 await savePhoto(env.DB, env.FILES, user.company_id, photoMatch[1], (await request.formData()).get("photo"));
 return redirect(`/app/employees/${photoMatch[1]}`);
 }
 if (photoMatch) {
 const employee = await employeeInCompany(env.DB, user.company_id, photoMatch[1]);
 if (!employee?.photo_key) throw httpError("No photograph is saved.", 404, "photo_missing");
 const object = await env.FILES.get(employee.photo_key);
 if (!object) throw httpError("No photograph is saved.", 404, "photo_missing");
 return new Response(object.body, { headers: { "content-type": object.httpMetadata?.contentType || "image/jpeg", "cache-control": "private, max-age=60" } });
 }

 const employeeMatch = path.match(/^\/app\/employees\/([^/]+)$/);
 if (employeeMatch) {
 const employee = await employeeInCompany(env.DB, user.company_id, employeeMatch[1]);
 if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
 return employeeView(env, user, employee, { added: url.searchParams.get("added") === "1" });
 }

 const documentMatch = path.match(/^\/app\/employees\/([^/]+)\/documents$/);
 if (documentMatch && request.method === "POST") {
 if (!can(user.role, "employees")) throw httpError("You cannot manage employees.", 403, "forbidden");
 const form = await request.formData();
 try {
 await saveDocument(env.DB, env.FILES, user.company_id, documentMatch[1], form.get("file"));
 return redirect(`/app/employees/${documentMatch[1]}`);
 } catch (error) {
 if (!error.status) throw error;
 const employee = await employeeInCompany(env.DB, user.company_id, documentMatch[1]);
 return html(employeePage({ user, employee: employee ?? { first_name: "Employee", last_name: "", role_title: "" }, error: error.message }), error.status);
 }
 }

 if (path === "/app/stations") {
 if (!can(user.role, "stations")) throw httpError("You cannot manage stations.", 403, "forbidden");
 if (request.method === "POST") {
 const form = await request.formData();
 try {
 await createStation(env.DB, user.company_id, form.get("name"), form.get("location"));
 return redirect("/app/stations");
 } catch (error) {
 if (!error.status) throw error;
 return html(stationsPage({ user, stations: await listStations(env.DB, user.company_id), origin: url.origin, error: error.message }), error.status);
 }
 }
 return html(stationsPage({ user, stations: await listStations(env.DB, user.company_id), origin: url.origin }));
 }

 const stationMatch = path.match(/^\/app\/stations\/([^/]+)$/);
 if (stationMatch) {
 guard("stations");
 const station = (await listStations(env.DB, user.company_id)).find((item) => item.id === stationMatch[1]);
 if (!station) throw httpError("That station is not in this company.", 404, "station_missing");
 if (request.method === "POST") {
 await updateStation(env.DB, user.company_id, station.id, Object.fromEntries(await request.formData()));
 return redirect(`/app/stations/${station.id}`);
 }
 return html(stationPreview({ user, station, origin: url.origin }));
 }

 if (path === "/app/access") {
 guard("credentials");
 return html(accessPage({ user, credentials: await listCredentials(env.DB, user.company_id) }));
 }
 const revoke = path.match(/^\/app\/credentials\/([^/]+)\/revoke$/);
 if (revoke && request.method === "POST") {
 guard("credentials");
 await revokeCredential(env.DB, user.company_id, revoke[1]);
 return redirect("/app/access");
 }
 const confirm = path.match(/^\/app\/credentials\/([^/]+)\/confirm$/);
 if (confirm && request.method === "POST") {
 guard("credentials");
 await confirmCredential(env.DB, user.company_id, confirm[1]);
 return redirect("/app/access");
 }
 if (path === "/app/face") {
 guard("face");
 return html(facePage({ user, people: await consentRows(env.DB, user.company_id) }));
 }
 if (path === "/app/attendance") {
 guard("attendance");
 return html(attendancePage({ user, board: await todayBoard() }));
 }
 if (path === "/app/zones" || path.startsWith("/app/zones/")) {
 guard("zones");
 if (request.method === "POST") {
 try {
 const form = Object.fromEntries(await request.formData());
 if (path === "/app/zones/site") {
 await createSite(env.DB, user.company_id, form.name);
 } else if (path === "/app/zones/station") {
 const stationId = String(form.stationId || "");
 if (form.zoneId) {
 await setStationZone(env.DB, user.company_id, stationId, form.zoneId);
 } else {
 await setStationZone(env.DB, user.company_id, stationId, null);
 if (form.siteId) await setStationSite(env.DB, user.company_id, stationId, form.siteId);
 }
 } else if (path === "/app/zones/capacity") {
 await updateZoneCapacity(env.DB, user.company_id, form.zoneId, form.capacity);
 } else if (path === "/app/zones") {
 await createZone(env.DB, user.company_id, {
 siteId: form.siteId,
 name: form.name,
 code: form.code,
 capacity: form.capacity,
 });
 }
 return redirect("/app/zones");
 } catch (error) {
 if (!error.status) throw error;
 return html(zonesPage({
 user,
 sites: await listSites(env.DB, user.company_id),
 zones: await zoneOccupancySummary(env.DB, user.company_id),
 stations: await listStations(env.DB, user.company_id),
 presence: await listZonePresence(env.DB, user.company_id),
 accessLog: await recentZoneAccess(env.DB, user.company_id),
 error: error.message,
 }), error.status);
 }
 }
 return html(zonesPage({
 user,
 sites: await listSites(env.DB, user.company_id),
 zones: await zoneOccupancySummary(env.DB, user.company_id),
 stations: await listStations(env.DB, user.company_id),
 presence: await listZonePresence(env.DB, user.company_id),
 accessLog: await recentZoneAccess(env.DB, user.company_id),
 }));
 }
 if (path === "/app/visitors" || path.startsWith("/app/visitors/")) {
 guard("visitors");
 if (request.method === "POST") {
 try {
 const form = Object.fromEntries(await request.formData());
 if (path === "/app/visitors") {
 const id = await createVisitor(env.DB, user.company_id, {
 firstName: form.firstName,
 lastName: form.lastName,
 hostNote: form.hostNote,
 actorUserId: user.id,
 });
 return redirect(`/app/visitors?created=${encodeURIComponent(id)}`);
 }
 if (path === "/app/visitors/permission") {
 const toIso = (value) => {
 const text = String(value || "").trim();
 if (!text) return null;
 return new Date(text).toISOString();
 };
 await grantZonePermission(env.DB, {
 companyId: user.company_id,
 subjectId: String(form.subjectId || ""),
 zoneId: String(form.zoneId || ""),
 windowStart: toIso(form.windowStart),
 windowEnd: toIso(form.windowEnd),
 actorUserId: user.id,
 });
 return redirect("/app/visitors?granted=1");
 }
 if (path === "/app/visitors/qr") {
 const expiresLocal = String(form.expiresAt || "").trim();
 if (!expiresLocal) throw httpError("Set an expiry.", 400, "expires_required");
 const issued = await issueVisitorQr(env.DB, user.company_id, String(form.subjectId || ""), {
 expiresAt: new Date(expiresLocal).toISOString(),
 label: form.label,
 actorUserId: user.id,
 });
 const link = `${url.origin}/t/${issued.token}`;
 return html(visitorsPage({
 user,
 visitors: await listVisitors(env.DB, user.company_id),
 zones: await listZones(env.DB, user.company_id),
 issued: { ...issued, png: await qrPng(link) },
 notice: "Visitor QR issued. Scan it at a station linked to their permitted zone.",
 }));
 }
 return redirect("/app/visitors");
 } catch (error) {
 if (!error.status) throw error;
 return html(visitorsPage({
 user,
 visitors: await listVisitors(env.DB, user.company_id),
 zones: await listZones(env.DB, user.company_id),
 error: error.message,
 }), error.status);
 }
 }
 const notice = url.searchParams.get("granted") === "1"
 ? "Zone permission granted."
 : url.searchParams.get("created")
 ? "Visitor registered."
 : "";
 return html(visitorsPage({
 user,
 visitors: await listVisitors(env.DB, user.company_id),
 zones: await listZones(env.DB, user.company_id),
 notice,
 }));
 }
 if (path === "/app/assets" || path.startsWith("/app/assets/")) {
 guard("assets");
 const listed = await listEmployees(env.DB, user.company_id, 0);
 const people = listed.employees ?? [];
 if (path === "/app/assets" && request.method === "POST") {
 try {
 const form = Object.fromEntries(await request.formData());
 await createAsset(env.DB, user.company_id, { name: form.name, tag: form.tag, actorUserId: user.id });
 return redirect("/app/assets");
 } catch (error) {
 if (!error.status) throw error;
 return html(assetsPage({ user, assets: await listAssets(env.DB, user.company_id), employees: people, error: error.message }), error.status);
 }
 }
 const assetMatch = path.match(/^\/app\/assets\/([^/]+)(?:\/(checkout|return))?$/);
 if (assetMatch) {
 const assetId = assetMatch[1];
 const action = assetMatch[2] || "";
 if (request.method === "POST" && action === "checkout") {
 try {
 const form = Object.fromEntries(await request.formData());
 await checkoutAsset(env.DB, {
 companyId: user.company_id,
 assetId,
 subjectId: String(form.subjectId || ""),
 actorUserId: user.id,
 });
 return redirect(`/app/assets/${assetId}`);
 } catch (error) {
 if (!error.status) throw error;
 const assets = await listAssets(env.DB, user.company_id);
 const selected = assets.find((row) => row.id === assetId) || null;
 return html(assetsPage({
 user,
 assets,
 employees: people,
 selected,
 trail: selected ? await assetTrail(env.DB, user.company_id, assetId) : [],
 error: error.message,
 }), error.status);
 }
 }
 if (request.method === "POST" && action === "return") {
 try {
 await returnAsset(env.DB, { companyId: user.company_id, assetId, actorUserId: user.id });
 return redirect(`/app/assets/${assetId}`);
 } catch (error) {
 if (!error.status) throw error;
 const assets = await listAssets(env.DB, user.company_id);
 const selected = assets.find((row) => row.id === assetId) || null;
 return html(assetsPage({
 user,
 assets,
 employees: people,
 selected,
 trail: selected ? await assetTrail(env.DB, user.company_id, assetId) : [],
 error: error.message,
 }), error.status);
 }
 }
 const assets = await listAssets(env.DB, user.company_id);
 const selected = assets.find((row) => row.id === assetId) || null;
 if (!selected) throw httpError("That asset was not found.", 404, "asset_missing");
 return html(assetsPage({
 user,
 assets,
 employees: people,
 selected,
 trail: await assetTrail(env.DB, user.company_id, assetId),
 }));
 }
 return html(assetsPage({ user, assets: await listAssets(env.DB, user.company_id), employees: people }));
 }
 if (path === "/app/jobs" || path.startsWith("/app/jobs/")) {
 guard("jobs");
 const listed = await listEmployees(env.DB, user.company_id, 0);
 const people = listed.employees ?? [];
 const sites = await listSites(env.DB, user.company_id);
 const siteId = url.searchParams.get("siteId") || "";
 if (path === "/app/jobs" && request.method === "POST") {
 try {
 const form = Object.fromEntries(await request.formData());
 const job = await createAssignment(env.DB, {
 companyId: user.company_id,
 title: form.title,
 reference: form.reference,
 subjectId: form.subjectId || null,
 siteId: form.siteId || null,
 actorUserId: user.id,
 });
 return redirect(`/app/jobs/${job.id}`);
 } catch (error) {
 if (!error.status) throw error;
 return html(jobsPage({
 user,
 jobs: await listAssignments(env.DB, user.company_id, { siteId: siteId || undefined }),
 employees: people,
 sites,
 siteId,
 error: error.message,
 }), error.status);
 }
 }
 if (path === "/app/jobs") {
 return html(jobsPage({
 user,
 jobs: await listAssignments(env.DB, user.company_id, { siteId: siteId || undefined }),
 employees: people,
 sites,
 siteId,
 }));
 }
 const jobMatch = path.match(/^\/app\/jobs\/([^/]+)(?:\/(assign|start|evidence|request-approval|approve))?$/);
 if (!jobMatch) throw httpError("That job page was not found.", 404, "not_found");
 const assignmentId = jobMatch[1];
 const action = jobMatch[2] || "";
 if (request.method === "POST" && action) {
 try {
 const form = await request.formData();
 if (action === "assign") {
 await assignEmployee(env.DB, {
 companyId: user.company_id,
 assignmentId,
 subjectId: String(form.get("subjectId") || ""),
 actorUserId: user.id,
 });
 } else if (action === "start") {
 await startAssignment(env.DB, {
 companyId: user.company_id,
 assignmentId,
 actorUserId: user.id,
 });
 } else if (action === "evidence") {
 await attachEvidence(env.DB, env.FILES, {
 companyId: user.company_id,
 assignmentId,
 kind: String(form.get("kind") || "note"),
 note: String(form.get("note") || ""),
 file: form.get("photo"),
 actorUserId: user.id,
 });
 } else if (action === "request-approval") {
 const job = await requestApproval(env.DB, {
 companyId: user.company_id,
 assignmentId,
 actorUserId: user.id,
 });
 scheduleApprovalAlert(ctx, env, {
 companyId: user.company_id,
 assignment: job,
 stage: "requested",
 });
 } else if (action === "approve") {
 const decision = String(form.get("decision") || "");
 const job = await decideApproval(env.DB, {
 companyId: user.company_id,
 assignmentId,
 decision,
 note: String(form.get("note") || ""),
 actorUserId: user.id,
 method: "admin-session",
 });
 scheduleApprovalAlert(ctx, env, {
 companyId: user.company_id,
 assignment: job,
 stage: "decided",
 decision,
 });
 } else {
 throw httpError("Unknown job action.", 404, "not_found");
 }
 return redirect(`/app/jobs/${assignmentId}`);
 } catch (error) {
 if (!error.status) throw error;
 const job = await getAssignment(env.DB, user.company_id, assignmentId);
 if (!job) throw httpError("That job was not found.", 404, "assignment_missing");
 return html(jobDetailPage({
 user,
 job,
 trail: await listAssignmentTrail(env.DB, user.company_id, assignmentId),
 employees: people,
 error: error.message,
 }), error.status);
 }
 }
 const job = await getAssignment(env.DB, user.company_id, assignmentId);
 if (!job) throw httpError("That job was not found.", 404, "assignment_missing");
 return html(jobDetailPage({
 user,
 job,
 trail: await listAssignmentTrail(env.DB, user.company_id, assignmentId),
 employees: people,
 }));
 }
 if (path === "/app/shifts" || path.startsWith("/app/shifts/")) {
 guard("shifts");
 const listedPeople = await listEmployees(env.DB, user.company_id, 0);
 const people = listedPeople.employees ?? [];
 const policy = await payPolicy(env.DB, user.company_id);
 if (path === "/app/shifts/hours" && request.method === "POST") {
 try {
 const form = Object.fromEntries(await request.formData());
 await saveCompanyHours(env.DB, user.company_id, {
 defaultStart: form.defaultStart,
 defaultEnd: form.defaultEnd,
 });
 return redirect("/app/shifts?saved=1");
 } catch (error) {
 if (!error.status) throw error;
 return html(shiftsPage({
 user,
 start: user.default_start || policy.dayStart || "08:00",
 end: policy.dayEnd || "17:00",
 shifts: await listShifts(env.DB, user.company_id),
 employees: people,
 error: error.message,
 }), error.status);
 }
 }
 if (path === "/app/shifts/delete" && request.method === "POST") {
 try {
 const form = await request.formData();
 await deleteShift(env.DB, user.company_id, String(form.get("shiftId") || ""));
 return redirect("/app/shifts");
 } catch (error) {
 if (!error.status) throw error;
 return html(shiftsPage({
 user,
 start: user.default_start || policy.dayStart || "08:00",
 end: policy.dayEnd || "17:00",
 shifts: await listShifts(env.DB, user.company_id),
 employees: people,
 error: error.message,
 }), error.status);
 }
 }
 if (path === "/app/shifts" && request.method === "POST") {
 try {
 await createShift(env.DB, user.company_id, Object.fromEntries(await request.formData()));
 return redirect("/app/shifts?saved=1");
 } catch (error) {
 if (!error.status) throw error;
 return html(shiftsPage({
 user,
 start: user.default_start || policy.dayStart || "08:00",
 end: policy.dayEnd || "17:00",
 shifts: await listShifts(env.DB, user.company_id),
 employees: people,
 error: error.message,
 }), error.status);
 }
 }
 return html(shiftsPage({
 user,
 start: user.default_start || policy.dayStart || "08:00",
 end: policy.dayEnd || "17:00",
 shifts: await listShifts(env.DB, user.company_id),
 employees: people,
 notice: url.searchParams.get("saved") === "1" ? "Shift settings saved." : "",
 }));
 }
 if (path === "/app/leave") {
 guard("leave");
 if (request.method === "POST") {
 try {
 await createLeave(env.DB, user.company_id, Object.fromEntries(await request.formData()));
 return redirect("/app/leave");
 } catch (error) {
 if (!error.status) throw error;
 const listed = await listEmployees(env.DB, user.company_id, 0);
 return html(leavePage({ user, leave: await listLeave(env.DB, user.company_id), employees: listed.employees, error: error.message }), error.status);
 }
 }
 const listed = await listEmployees(env.DB, user.company_id, 0);
 return html(leavePage({ user, leave: await listLeave(env.DB, user.company_id), employees: listed.employees }));
 }
 if (path === "/app/reports" || path.startsWith("/app/reports/")) {
 guard("reports");
 const subscription = await subscriptionFor(env.DB, user.company_id);
 const requested = url.searchParams.get("month") || local.workDate.slice(0, 7);
 const siteId = url.searchParams.get("siteId") || "";
 const sites = await listSites(env.DB, user.company_id);
 if (!hasFeature(subscription, "reports")) return html(reportsPage({ user, locked: true, month: requested, report: { rows: [], policy: {}, status: "estimated" }, sites, siteId }));
 if (path === "/app/reports/policy" && request.method === "POST") {
 guard("settings");
 if (!hasFeature(subscription, "payroll")) throw httpError("Payroll is not included on this subscription.", 402, "plan_feature");
 const form = Object.fromEntries(await request.formData());
 await savePayPolicy(env.DB, user.company_id, form);
 return redirect("/app/reports");
 }
 if (path === "/app/reports/finalise" && request.method === "POST") {
 guard("settings");
 const form = await request.formData();
 await finalisePayroll(env.DB, user.company_id, String(form.get("month") || requested), user.timezone);
 return redirect(`/app/reports?month=${encodeURIComponent(String(form.get("month") || requested))}`);
 }
 if (path === "/app/reports/email" && request.method === "POST") {
 const form = await request.formData();
 const month = String(form.get("month") || requested);
 const mailSiteId = String(form.get("siteId") || siteId || "");
 const report = await monthlyReport(env.DB, user.company_id, month, user.timezone, { siteId: mailSiteId || null });
 const to = user.email || user.contact_email;
 if (!to) throw httpError("No owner email on this account.", 400, "missing_email");
 const hours = report.rows.reduce((sum, row) => sum + row.workedMinutes, 0) / 60;
 const lateEvents = report.rows.reduce((sum, row) => sum + (row.lateMinutes > 0 ? 1 : 0), 0);
 const absences = report.rows.reduce((sum, row) => sum + row.absences, 0);
 const siteQuery = mailSiteId ? `&siteId=${encodeURIComponent(mailSiteId)}` : "";
 await sendMonthlyReportEmail(env, {
 to,
 companyName: user.company_name,
 periodLabel: `${month}${report.siteName ? ` · ${report.siteName}` : ""} · ${report.status}`,
 summaryRows: [
 ["People", String(report.rows.length)],
 ["Hours", hours.toFixed(1)],
 ["Late events", String(lateEvents)],
 ["Absences", String(absences)],
 ["Status", report.status],
 ],
 reportUrl: `${url.origin}/app/reports?month=${encodeURIComponent(month)}${siteQuery}`,
 });
 return redirect(`/app/reports?month=${encodeURIComponent(month)}${siteQuery}&mailed=1`);
 }
 const report = await monthlyReport(env.DB, user.company_id, requested, user.timezone, { siteId: siteId || null });
 if (path === "/app/reports/export.csv") {
 return new Response(reportCsv(report), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="attendance-${requested}.csv"` } });
 }
 if (path === "/app/reports/export.pdf") {
 return new Response(reportPdf(report, user.company_name), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="attendance-${requested}.pdf"` } });
 }
 if (path === "/app/reports/export.html") {
 return new Response(reportHtml({ report, company: user.company_name }), { headers: { "content-type": "text/html; charset=utf-8" } });
 }
 const notice = url.searchParams.get("mailed") === "1" ? "Summary emailed to the owner address." : "";
 return html(reportsPage({ user, report, month: requested, notice, sites, siteId }));
 }
 if (path === "/app/billing/checkout" && request.method === "POST") {
 guard("billing");
 return paystackCheckout(env, user, await request.formData(), url.origin);
 }
 if (path === "/app/billing/resend-receipt" && request.method === "POST") {
 guard("billing");
 if (!user.paid_at) throw httpError("Setup is not paid yet.", 400, "setup_unpaid");
 const to = user.email || user.contact_email;
 if (!to) throw httpError("No owner email on this account.", 400, "missing_email");
 await sendPaymentReceivedEmail(env, {
 to,
 companyName: user.company_name,
 amountLabel: setupProductLabel(),
 reference: user.payment_reference || "setup",
 });
 return redirect("/app/billing?receipt=1");
 }
 if (path === "/app/billing" || path === "/app/subscription") {
 guard("billing");
 const notice = url.searchParams.get("receipt") === "1"
 ? "Receipt email resent."
 : await confirmPaystackReturn(env, user, url);
 const listed = await listEmployees(env.DB, user.company_id, 0);
 const fresh = await currentUser(env.DB, await readSession(request, env.SESSION_SECRET));
 return html(billingPage({ user: fresh || user, subscription: await subscriptionFor(env.DB, user.company_id), used: listed.total, notice }));
 }
 if (path === "/app/settings" || path === "/app/team") {
 guard("settings");
 if (request.method === "POST" && path === "/app/settings") {
 await saveCompany(env.DB, user.company_id, Object.fromEntries(await request.formData()));
 return redirect("/app/settings");
 }
 const notice = url.searchParams.get("template") === "1"
 ? "Industry template applied."
 : url.searchParams.get("webhook") === "1"
 ? "Webhook saved. Copy the signing secret below."
 : url.searchParams.get("trust") === "1"
 ? "Trust settings saved."
 : "";
 return html(await settingsView(env, request, user, { notice }));
 }
 if (path === "/app/settings/trust" && request.method === "POST") {
 guard("settings");
 try {
 await saveTrustSettings(env.DB, user.company_id, Object.fromEntries(await request.formData()));
 return redirect("/app/settings?trust=1");
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/settings/industry" && request.method === "POST") {
 guard("settings");
 try {
 const form = Object.fromEntries(await request.formData());
 const result = await applyIndustryTemplate(env.DB, user.company_id, form.industry || user.industry || "Other", {
 actorUserId: user.id,
 forcePolicy: form.forcePolicy === "on",
 });
 return html(await settingsView(env, request, user, {
 notice: `${result.pack.label} template applied.`,
 templateSummary: result.summary,
 }));
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/audit" || path.startsWith("/app/audit/")) {
 guard("audit");
 if (path === "/app/audit/correct" && request.method === "POST") {
 try {
 const form = await request.formData();
 await recordCorrectiveEvent(env.DB, {
 companyId: user.company_id,
 priorEventId: String(form.get("priorEventId") || ""),
 note: String(form.get("note") || ""),
 actorUserId: user.id,
 });
 return redirect("/app/audit?corrected=1");
 } catch (error) {
 if (!error.status) throw error;
 const events = await listAuditEvents(env.DB, user.company_id, {});
 return html(auditPage({ user, events, error: error.message }), error.status);
 }
 }
 const q = url.searchParams.get("q") || "";
 const entityType = url.searchParams.get("entityType") || "";
 const events = await listAuditEvents(env.DB, user.company_id, { q, entityType });
 const notice = url.searchParams.get("corrected") === "1" ? "Correction recorded as a new audit event." : "";
 return html(auditPage({ user, events, q, entityType, notice }));
 }
 if (path === "/app/settings/api-keys" && request.method === "POST") {
 guard("settings");
 try {
 const form = Object.fromEntries(await request.formData());
 const issued = await issueCompanyApiKey(env.DB, user.company_id, form.label || "Integration");
 return html(await settingsView(env, request, user, {
        notice: "API key issued. Copy it now. It is shown once.",
 issuedApiKey: issued.token,
 }));
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/settings/api-keys/revoke" && request.method === "POST") {
 guard("settings");
 try {
 const form = await request.formData();
 await revokeCompanyApiKey(env.DB, user.company_id, String(form.get("keyId") || ""));
 return redirect("/app/settings");
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/settings/webhooks" && request.method === "POST") {
 guard("settings");
 try {
 const form = await request.formData();
 const created = await createWebhook(env.DB, user.company_id, {
 url: form.get("url"),
 events: form.getAll("events"),
 });
 return html(await settingsView(env, request, user, {
        notice: "Webhook saved. Copy the signing secret below. It is shown once.",
 webhookSecret: created.secret,
 }));
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/settings/webhooks/delete" && request.method === "POST") {
 guard("settings");
 try {
 const form = await request.formData();
 await deleteWebhook(env.DB, user.company_id, String(form.get("webhookId") || ""));
 return redirect("/app/settings");
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }
 if (path === "/app/settings/team" && request.method === "POST") {
 guard("settings");
 const form = await request.formData();
 try {
 await inviteUser(env.DB, user, Object.fromEntries(form));
 return redirect("/app/settings");
 } catch (error) {
 if (!error.status) throw error;
 return html(await settingsView(env, request, user, { error: error.message }), error.status);
 }
 }

 return json({ error: "Not found." }, 404);
}

async function kioskPayload(env, url) {
 const code = url.searchParams.get("code") ?? "";
 const snapshot = await kioskSnapshot(env.DB, code);
 if (!snapshot) throw httpError("This clocking station is not registered.", 404, "station_missing");
 const local = zonedNow(new Date(), snapshot.station.timezone);
 return { ...snapshot, greeting: local.greeting, dateLabel: local.dateLabel };
}

async function createQr(request, env, url) {
 const body = await request.json();
 const token = randomToken();
 const expiresAt = new Date(Date.now() + 120_000).toISOString();
 await openChallenge(env.DB, { token, employeeId: body.employeeId, stationId: body.stationId, expiresAt });
 return { token, expiresAt, svg: renderSVG(`${url.origin}/v/${token}`, { pixelSize: 8, ecc: "M" }) };
}

async function qrStatus(token, env) {
 const challenge = await challengeStatus(env.DB, token);
 if (!challenge) return { status: "missing" };
 if (challenge.consumed_at) return { status: "used" };
 if (Date.parse(challenge.expires_at) <= Date.now()) return { status: "expired" };
 if (challenge.confirmed_at) return { status: "confirmed" };
 return { status: "pending" };
}

async function identify(request, env) {
 const body = await request.json();
 const resolved = await resolveEmployee(env.DB, body, env.SESSION_SECRET, env.FACE_INDEX);
 const kind = resolved.employee.kind || "employee";
 const visitorAccess = kind === "visitor" && Boolean(resolved.station.zone_id);
 const inside = visitorAccess
 ? await getPresence(env.DB, resolved.station.company_id, resolved.station.zone_id, resolved.employee.id)
 : null;
 const latest = visitorAccess ? null : await latestEvent(env.DB, resolved.employee.id, resolved.station.company_id);
 const local = latest ? zonedNow(new Date(latest.occurred_at), resolved.station.timezone) : null;
 const hasFace = body.method === "face" ? true : await employeeHasFace(env.DB, resolved.station.company_id, resolved.employee.id);
 const response = {
 employee: publicEmployee(resolved.employee, { hasFace }),
 suggestedAction: visitorAccess
 ? (inside ? "ZONE_EXIT" : "ZONE_ENTER")
 : latest?.event_type === "CLOCK_IN" ? "CLOCK_OUT" : "CLOCK_IN",
 sinceLabel: local ? local.timeLabel : (inside ? zonedNow(new Date(inside.entered_at), resolved.station.timezone).timeLabel : null),
 accessMode: visitorAccess ? (inside ? "zone_exit" : "zone_enter") : "attendance",
 present: Boolean(inside),
 };
 if (body.method === "face") {
 if (kind === "visitor") throw httpError("Visitors use QR or NFC at access stations, not face.", 403, "visitor_face_blocked");
 response.faceTicket = await issueFaceTicket(env.SESSION_SECRET, {
 employeeId: resolved.employee.id,
 stationId: resolved.station.id,
 companyId: resolved.station.company_id,
 distance: resolved.faceMatch?.distance ?? null,
 });
 if (resolved.faceMatch?.matchMs != null) response.matchMs = resolved.faceMatch.matchMs;
 if (resolved.faceMatch?.gallery != null) response.gallery = resolved.faceMatch.gallery;
 }
 return response;
}

async function clock(request, env, ctx) {
 const body = await request.json();
 const resolved = await resolveEmployee(env.DB, body, env.SESSION_SECRET, env.FACE_INDEX);
 const kind = resolved.employee.kind || "employee";
 const visitorAccess = kind === "visitor" && Boolean(resolved.station.zone_id);
 if (visitorAccess || body.action === "ZONE_ENTER" || body.action === "ZONE_EXIT") {
 if (kind !== "visitor") throw httpError("Zone access is for visitors.", 400, "not_visitor");
 const recorded = await recordAccessEnter(env.DB, {
 employee: resolved.employee,
 station: resolved.station,
 method: body.method,
 action: body.action || "ZONE_ENTER",
 });
 const isExit = recorded.kind === "zone_exit";
 const webhookType = isExit ? "access.zone_exit" : "access.zone_enter";
 scheduleWebhook(ctx, env.DB, resolved.station.company_id, webhookType, {
 action_id: recorded.id,
 subject_id: resolved.employee.id,
 station_id: resolved.station.id,
 site_id: resolved.station.site_id || null,
 zone_id: resolved.station.zone_id,
 method: body.method,
 occurred_at: recorded.occurred_at || new Date().toISOString(),
 occupancy: recorded.occupancy ?? null,
 capacity: recorded.capacity ?? null,
 enter_action_id: recorded.enter_action_id || null,
 });
 const now = zonedNow(new Date(), resolved.station.timezone);
 return {
 employee: publicEmployee(resolved.employee, { hasFace: false }),
 businessName: resolved.station.company_name,
 eventType: isExit ? "ZONE_EXIT" : "ZONE_ENTER",
 method: body.method,
 methodLabel: METHODS[body.method] ?? body.method,
 timeLabel: now.timeLabel,
 dateLabel: now.dateLabel,
 workDate: now.workDate,
 accessMode: isExit ? "zone_exit" : "zone_enter",
 actionId: recorded.id,
 occupancy: recorded.occupancy ?? null,
 capacity: recorded.capacity ?? null,
 };
 }
 if (kind === "visitor") {
 throw httpError("Link this station to a zone before visitor QR access will work.", 403, "zone_missing");
 }
 if (body.method === "qr") {
 if (!body.pin) throw httpError("Enter the employee PIN. A QR pass does not record attendance by itself.", 401, "pin_required");
 const pinCheck = await resolveEmployee(env.DB, {
 method: "pin",
 stationId: body.stationId,
 employeeId: resolved.employee.id,
 pin: body.pin,
 }, env.SESSION_SECRET, env.FACE_INDEX);
 if (pinCheck.employee.id !== resolved.employee.id) throw httpError("That PIN does not match this pass.", 401, "pin_rejected");
 }
 const now = zonedNow(new Date(), resolved.station.timezone);
 const recorded = await recordAttendance(env.DB, {
 employee: resolved.employee,
 station: resolved.station,
 method: body.method,
 action: body.action,
 clientEventId: body.clientEventId,
 token: resolved.token,
 gps: body.gps || null,
 now: { iso: new Date().toISOString(), workDate: now.workDate },
 });
 const webhookType = recorded.event_type === "CLOCK_OUT" ? "attendance.clock_out" : "attendance.clock_in";
 scheduleWebhook(ctx, env.DB, resolved.station.company_id, webhookType, {
 attendance_event_id: recorded.id,
 employee_id: resolved.employee.id,
 subject_id: resolved.employee.id,
 email: resolved.employee.email || null,
 station_id: resolved.station.id,
 site_id: resolved.station.site_id || null,
 method: recorded.method,
 event_type: recorded.event_type,
 work_date: recorded.work_date,
 occurred_at: recorded.occurred_at,
 latitude: recorded.latitude ?? null,
 longitude: recorded.longitude ?? null,
 accuracy_m: recorded.accuracy_m ?? null,
 gps:
 recorded.latitude != null && recorded.longitude != null
 ? {
 latitude: recorded.latitude,
 longitude: recorded.longitude,
 accuracy_m: recorded.accuracy_m,
 }
 : null,
 });
 scheduleClockAlerts(ctx, env, {
 companyId: resolved.station.company_id,
 employee: resolved.employee,
 eventType: recorded.event_type,
 method: recorded.method,
 timeLabel: now.timeLabel,
 workDate: recorded.work_date,
 occurredAt: recorded.occurred_at,
 });
 const hasFace = body.method === "face" || body.faceTicket
 ? true
 : await employeeHasFace(env.DB, resolved.station.company_id, resolved.employee.id);
 return {
 employee: publicEmployee(resolved.employee, { hasFace }),
 businessName: resolved.station.company_name,
 eventType: recorded.event_type,
 method: recorded.method,
 methodLabel: METHODS[recorded.method] ?? recorded.method,
 timeLabel: now.timeLabel,
 dateLabel: now.dateLabel,
 workDate: recorded.work_date,
 attendanceEventId: recorded.id,
 gps:
 recorded.latitude != null && recorded.longitude != null
 ? {
 latitude: recorded.latitude,
 longitude: recorded.longitude,
 accuracy_m: recorded.accuracy_m,
 }
 : null,
 };
}

async function phone(request, env, url, ctx) {
 const token = decodeURIComponent(url.pathname.slice(3));
 const challenge = await challengeStatus(env.DB, token);
 if (!challenge || challenge.consumed_at || Date.parse(challenge.expires_at) <= Date.now()) {
 return html(phonePage({ title: "Code expired", body: "Choose your name on the station and scan a new code." }), 410);
 }
 const employee = await env.DB.prepare("SELECT first_name, employee_number FROM employees WHERE id = ? AND company_id = ?").bind(challenge.employee_id, challenge.company_id).first();
 const station = await env.DB.prepare("SELECT companies.timezone FROM stations JOIN companies ON companies.id = stations.company_id WHERE stations.id = ?").bind(challenge.station_id).first();
 const latest = await latestEvent(env.DB, challenge.employee_id, challenge.company_id);
 const action = latest?.event_type === "CLOCK_IN" ? "CLOCK_OUT" : "CLOCK_IN";
 if (request.method === "POST") {
 const form = await request.formData();
 try {
 const resolved = await resolveEmployee(env.DB, {
 method: "pin",
 stationId: challenge.station_id,
 employeeNumber: employee?.employee_number,
 pin: form.get("pin"),
 });
 const now = zonedNow(new Date(), station?.timezone || "Africa/Johannesburg");
 const recorded = await recordAttendance(env.DB, {
 employee: resolved.employee,
 station: resolved.station,
 method: "qr",
 action,
 token,
 now: { iso: new Date().toISOString(), workDate: now.workDate },
 });
 const webhookType = recorded.event_type === "CLOCK_OUT" ? "attendance.clock_out" : "attendance.clock_in";
 scheduleWebhook(ctx, env.DB, resolved.station.company_id, webhookType, {
 attendance_event_id: recorded.id,
 subject_id: resolved.employee.id,
 station_id: resolved.station.id,
 site_id: resolved.station.site_id || null,
 method: recorded.method,
 event_type: recorded.event_type,
 work_date: recorded.work_date,
 occurred_at: recorded.occurred_at,
 });
 scheduleClockAlerts(ctx, env, {
 companyId: resolved.station.company_id,
 employee: resolved.employee,
 eventType: recorded.event_type,
 method: recorded.method,
 timeLabel: now.timeLabel,
 workDate: recorded.work_date,
 occurredAt: recorded.occurred_at,
 });
 const verb = action === "CLOCK_OUT" ? "Clock-out recorded" : "Clock-in recorded";
 return html(phonePage({ title: verb, body: `${resolved.employee.first_name}, your attendance is recorded. You can put the phone away.` }));
 } catch (error) {
 if (!error.status) throw error;
 return html(phoneConfirmPage({ name: employee?.first_name ?? "there", action, token, error: error.message }), error.status);
 }
 }
 return html(phoneConfirmPage({ name: employee?.first_name ?? "there", action, token }));
}

async function apiEmployees(request, env, url) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const company = await env.DB.prepare("SELECT name FROM companies WHERE id = ? AND status = 'active'").bind(companyId).first();
 if (!company) throw httpError("That company is not active.", 404, "company_missing");
 const page = Math.max(0, Number(url.searchParams.get("page") || 0) || 0);
 const listed = await listEmployees(env.DB, companyId, page);
 return {
  company: company.name,
  companyId,
  page: listed.page ?? page,
  pageSize: listed.pageSize,
  total: listed.total,
  employees: (listed.employees || []).map((row) => ({
   id: row.id,
   employeeNumber: row.employee_number,
   firstName: row.first_name,
   lastName: row.last_name,
   fullName: `${row.first_name || ""} ${row.last_name || ""}`.trim(),
   email: row.email || null,
   roleTitle: row.role_title || null,
   department: row.department_name || null,
   status: row.status,
   faceReady: Number(row.face_ready) === 1,
  })),
 };
}

async function apiCreateEmployee(request, env) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const body = await request.json();
 const id = await createEmployee(env.DB, companyId, {
  firstName: body.firstName || body.first_name,
  lastName: body.lastName || body.last_name,
  email: body.email,
  phone: body.phone,
  roleTitle: body.roleTitle || body.role_title || body.title,
  employeeNumber: body.employeeNumber || body.employee_number,
  department: body.department,
  pin: body.pin,
 });
 await notifyEmployeeAdded(env, { company_id: companyId, email: "api" }, id);
 const row = await env.DB.prepare(
  `SELECT id, employee_number, first_name, last_name, email, role_title, status FROM employees WHERE id = ? AND company_id = ?`,
 ).bind(id, companyId).first();
 return {
  ok: true,
  employee: {
   id: row.id,
   employeeNumber: row.employee_number,
   firstName: row.first_name,
   lastName: row.last_name,
   fullName: `${row.first_name || ""} ${row.last_name || ""}`.trim(),
   email: row.email || null,
   roleTitle: row.role_title || null,
   status: row.status,
   faceReady: false,
   faceEnrollUrl: `${new URL(request.url).origin}/app/employees/${row.id}`,
  },
 };
}

async function apiUpdateEmployee(request, env, employeeId) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const body = await request.json();
 const row = await updateEmployeeClockIdentity(env.DB, companyId, employeeId, body || {});
 return {
  ok: true,
  employee: {
   id: row.id,
   employeeNumber: row.employee_number,
   firstName: row.first_name,
   lastName: row.last_name,
   fullName: `${row.first_name || ""} ${row.last_name || ""}`.trim(),
   email: row.email || null,
  },
 };
}

async function notifyOps(env, { companyId, title, summary, rows }) {
 try {
  const company = await env.DB.prepare("SELECT name, contact_email FROM companies WHERE id = ?").bind(companyId).first();
  const recipients = [...new Set([
   "info@redface.co.za",
   "manace@redfacepay.co.za",
   "info@redfacepay.co.za",
   company?.contact_email,
  ].filter(Boolean).map((item) => String(item).trim().toLowerCase()))];
  for (const to of recipients) {
   await sendOpsAlert(env, {
    to,
    companyName: company?.name || "Clok It",
    title,
    summary,
    rows,
    ctaHref: "https://tryclockin.co.za/app/employees",
    ctaLabel: "Open employees",
   });
  }
 } catch (error) {
  console.log(JSON.stringify({ event: "ops_notify_failed", error: String(error?.message || error) }));
 }
}

async function notifyEmployeeAdded(env, user, employeeId) {
 const row = await employeeInCompany(env.DB, user.company_id, employeeId);
 if (!row) return;
 const name = `${row.first_name || ""} ${row.last_name || ""}`.trim() || "Employee";
 await notifyOps(env, {
  companyId: user.company_id,
  title: `New employee on Clok It · ${name}`,
  summary: `${name} was added to Clok It. Register their face so they can clock in. If the face fails they can use employee number and PIN.`,
  rows: [
   ["Person", name],
   ["Employee number", row.employee_number || ""],
   ["Email", row.email || ""],
  ],
 });
}

async function notifyFaceEnrolled(env, companyId, employeeId) {
 const row = await employeeInCompany(env.DB, companyId, employeeId);
 if (!row) return;
 const name = `${row.first_name || ""} ${row.last_name || ""}`.trim() || "Employee";
 await notifyOps(env, {
  companyId,
  title: `Face registered · ${name}`,
  summary: `${name} registered a face on Clok It and can clock with the camera.`,
  rows: [
   ["Person", name],
   ["Employee number", row.employee_number || ""],
  ],
 });
}

async function apiStations(request, env) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const company = await env.DB.prepare("SELECT name FROM companies WHERE id = ? AND status = 'active'").bind(companyId).first();
 if (!company) throw httpError("That company is not active.", 404, "company_missing");
 const stations = await listStations(env.DB, companyId);
 const origin = new URL(request.url).origin;
 return {
  company: company.name,
  stations: (stations || []).map((station) => ({
   id: station.id,
   name: station.name,
   status: station.status,
   publicCode: station.public_code,
   location: station.location || null,
   methods: String(station.methods || "nfc,qr,pin,face").split(","),
   liveUrl: station.public_code ? `${origin}/s/${station.public_code}` : null,
  })),
 };
}

async function apiAttendanceEvent(request, env, eventId) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const id = String(eventId || "").trim();
 if (!/^[0-9a-f-]{36}$/i.test(id)) throw httpError("That attendance event was not found.", 404, "event_missing");
 const row = await env.DB.prepare(
  `SELECT e.id, e.employee_id, e.event_type, e.method, e.occurred_at, e.work_date,
          e.latitude, e.longitude, e.accuracy_m,
          emp.email, emp.first_name, emp.last_name, emp.status
   FROM attendance_events e
   JOIN employees emp ON emp.id = e.employee_id
   WHERE e.id = ? AND e.company_id = ?`,
 ).bind(id, companyId).first();
 if (!row) throw httpError("That attendance event was not found.", 404, "event_missing");
 const latest = await latestEvent(env.DB, row.employee_id, companyId);
 return {
  event: {
   id: row.id,
   employee_id: row.employee_id,
   email: row.email || null,
   first_name: row.first_name || null,
   last_name: row.last_name || null,
   status: row.status || null,
   event_type: row.event_type,
   method: row.method,
   occurred_at: row.occurred_at,
   work_date: row.work_date,
   open: Boolean(latest?.id === row.id && row.event_type === "CLOCK_IN"),
   latitude: row.latitude ?? null,
   longitude: row.longitude ?? null,
   accuracy_m: row.accuracy_m ?? null,
  },
 };
}

async function apiAttendance(request, env, url) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const company = await env.DB.prepare("SELECT name, timezone FROM companies WHERE id = ? AND status = 'active'").bind(companyId).first();
 if (!company) throw httpError("That company is not active.", 404, "company_missing");
 const month = url.searchParams.get("month") || zonedNow(new Date(), company.timezone).workDate.slice(0, 7);
 const siteId = url.searchParams.get("siteId") || null;
 if (siteId) {
 const site = await env.DB.prepare("SELECT id, name FROM sites WHERE id = ? AND company_id = ?").bind(siteId, companyId).first();
 if (!site) throw httpError("That site was not found.", 404, "site_missing");
 }
 const report = await monthlyReport(env.DB, companyId, month, company.timezone, { siteId });
 return {
 company: company.name,
 month,
 siteId: report.siteId || null,
 siteName: report.siteName || null,
 status: report.status,
 employees: report.rows.map((row) => ({
 name: row.name,
 number: row.number,
 hours: Number((row.workedMinutes / 60).toFixed(2)),
 overtimeHours: Number((row.overtimeMinutes / 60).toFixed(2)),
 lateMinutes: row.lateMinutes,
 absences: row.absences,
 })),
 };
}

async function apiSites(request, env) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const company = await env.DB.prepare("SELECT name FROM companies WHERE id = ? AND status = 'active'").bind(companyId).first();
 if (!company) throw httpError("That company is not active.", 404, "company_missing");
 const sites = await listSites(env.DB, companyId);
 return {
 company: company.name,
 sites: sites.map((site) => ({ id: site.id, name: site.name, status: site.status })),
 };
}

async function apiPresence(request, env, url) {
 const companyId = await readApiCompany(env.DB, env.SESSION_SECRET, request.headers.get("authorization"));
 if (!companyId) throw httpError("Use the company API token from Settings.", 401, "api_rejected");
 const company = await env.DB.prepare("SELECT name FROM companies WHERE id = ? AND status = 'active'").bind(companyId).first();
 if (!company) throw httpError("That company is not active.", 404, "company_missing");
 const zoneId = url.searchParams.get("zoneId") || null;
 if (zoneId) {
 const zone = await env.DB.prepare("SELECT id, name FROM zones WHERE id = ? AND company_id = ?").bind(zoneId, companyId).first();
 if (!zone) throw httpError("That zone was not found.", 404, "zone_missing");
 }
 const summary = await zoneOccupancySummary(env.DB, companyId);
 const filtered = zoneId ? summary.filter((row) => row.id === zoneId) : summary;
 return {
 company: company.name,
 zones: filtered.map((zone) => ({
 id: zone.id,
 name: zone.name,
 siteName: zone.site_name,
 occupancy: zone.occupancy,
 capacity: zone.capacity,
 full: zone.full,
 people: (zone.people || []).map((person) => ({
 id: person.subject_id,
 name: `${person.first_name} ${person.last_name}`.trim(),
 number: person.employee_number,
 kind: person.kind,
 enteredAt: person.entered_at,
 station: person.station_name || null,
 })),
 })),
 };
}

async function settingsView(env, request, user, extras = {}) {
 let webhooks = [];
 let apiKeys = [];
 try {
 webhooks = await listWebhooks(env.DB, user.company_id);
 } catch (error) {
 console.log(JSON.stringify({ event: "webhook_settings_list_failed", error: String(error?.message || error) }));
 }
 try {
 apiKeys = await listCompanyApiKeys(env.DB, user.company_id);
 } catch (error) {
 console.log(JSON.stringify({ event: "api_keys_list_failed", error: String(error?.message || error) }));
 }
 return settingsPage({
 user: extras.user || (await currentUser(env.DB, await readSession(request, env.SESSION_SECRET))) || user,
 team: await listTeam(env.DB, user.company_id),
 apiToken: await companyApiToken(env.SESSION_SECRET, user.company_id),
 apiKeys,
 issuedApiKey: extras.issuedApiKey || "",
 webhooks,
 webhookEvents: supportedWebhookEvents(),
 notice: extras.notice || "",
 error: extras.error || "",
 templateSummary: extras.templateSummary || null,
 webhookSecret: extras.webhookSecret || "",
 });
}

async function redfacePay(env, path, body) {
 const secret = String(env.REDFACE_PAY_SECRET || "").trim();
 if (!secret) throw httpError("Card payments are not connected yet.", 503, "paystack_missing");
 const response = await fetch(`https://www.redfacepay.co.za${path}`, {
 method: "POST",
 headers: {
  authorization: `Bearer ${secret}`,
  "content-type": "application/json",
 },
 body: JSON.stringify(body),
 });
 const payload = await response.json();
 if (!response.ok || payload.ok === false) {
  throw httpError(payload.error || "RedFace Pay did not start that payment.", response.status >= 400 ? response.status : 502, "paystack_rejected");
 }
 return payload;
}

async function paystackCheckout(env, user, form, origin) {
 if (!env.REDFACE_PAY_SECRET) throw httpError("Card payments are not connected yet.", 503, "paystack_missing");
 if (isComplimentaryEmail(user.email) || isComplimentaryEmail(user.contact_email)) {
 throw httpError("Red Face workspaces stay complimentary. No Paystack charge is required.", 400, "complimentary");
 }
 const kind = String(form.get("kind") || "");
 let seats = PRICING.includedSeats;
 if (kind === "plan") {
 const listed = await listEmployees(env.DB, user.company_id, 0);
 seats = Math.max(PRICING.includedSeats, Number(listed.total) || 0);
 }
 const products = {
 setup: PRICING.setupZarCents,
 plan: monthlyZarCents(seats),
 card: PRICING.cardZarCents,
 card_setup: PRICING.cardSetupZarCents,
 };
 const amount = products[kind];
 if (!amount) throw httpError("Choose business setup, the monthly plan, an NFC card, or card setup.", 400, "product_rejected");
 const callbackPath = user.company_status === "active" ? "/app/billing" : "/app";
 const payload = await redfacePay(env, "/api/ecosystem/pay/initialize", {
  app: "clockin",
  email: user.email,
  amount_cents: amount,
  callback_url: `${origin}${callbackPath}`,
  metadata: { kind, companyId: user.company_id, seats: kind === "plan" ? seats : undefined },
 });
 if (!payload.authorization_url) throw httpError("RedFace Pay did not return a checkout link.", 502, "paystack_rejected");
 return redirect(payload.authorization_url);
}

async function confirmPaystackReturn(env, user, url) {
 const reference = url.searchParams.get("reference") || url.searchParams.get("trxref");
 if (!reference || !env.REDFACE_PAY_SECRET) return "";
 const payload = await redfacePay(env, "/api/ecosystem/pay/verify", { reference }).catch(() => null);
 const data = payload || {};
 if (!payload || data.status !== "success") return "That payment was not completed.";
 const meta = data.metadata && typeof data.metadata === "object" ? data.metadata : {};
 if (meta.companyId && meta.companyId !== user.company_id) return "That payment belongs to another company.";
 if (meta.kind === "setup") {
 await markCompanySetupPaid(env.DB, user.company_id, reference);
 try {
 await sendPaymentReceivedEmail(env, {
 to: user.email || user.contact_email,
 companyName: user.company_name,
 amountLabel: setupProductLabel(),
 reference,
 });
 } catch (error) {
 console.log(JSON.stringify({ event: "payment_mail_failed", error: String(error?.message || error) }));
 }
 return `Business setup paid (${setupProductLabel()}). A receipt email is on the way. Red Face can verify and unlock.`;
 }
 if (meta.kind === "plan") {
 await activatePaidPlan(env.DB, user.company_id);
 return `Subscription active (${subscriptionProductLabel(meta.seats || PRICING.includedSeats)}). Monthly maintenance is compulsory.`;
 }
 return meta.kind === "card" ? "NFC card payment received." : "Card setup payment received.";
}

async function employeeView(env, user, employee, extra = {}) {
 const history = (await employeeAttendance(env.DB, user.company_id, employee.id)).map((event) => ({
 ...event,
 timeLabel: zonedNow(new Date(event.occurred_at), user.timezone).timeLabel,
 }));
 return html(employeePage({
 user,
 employee,
 credentials: await listCredentials(env.DB, user.company_id, employee.id),
 history,
 faceReady: await employeeHasFace(env.DB, user.company_id, employee.id),
 ...extra,
 }));
}

async function sessionCookieFor(env, account) {
 const token = await signSession(env.SESSION_SECRET, {
 uid: account.uid,
 companyId: account.companyId,
 role: account.role,
 exp: Date.now() + 12 * 60 * 60 * 1000,
 });
 return sessionCookie(token);
}

function json(payload, status = 200) {
 return new Response(JSON.stringify(payload), {
 status,
 headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
 });
}

function html(body, status = 200, cache = "no-store") {
 return new Response(body, {
 status,
 headers: { "content-type": "text/html; charset=utf-8", "cache-control": cache },
 });
}

async function qrPng(text) {
 const result = encode(text, { ecc: "M" });
 const scale = 10;
 const quiet = 4;
 const modules = result.size + quiet * 2;
 const size = modules * scale;
 const raw = new Uint8Array((size + 1) * size);
 for (let y = 0; y < size; y += 1) {
 const row = Math.floor(y / scale) - quiet;
 raw[y * (size + 1)] = 0;
 for (let x = 0; x < size; x += 1) {
 const col = Math.floor(x / scale) - quiet;
 const dark = row >= 0 && col >= 0 && row < result.size && col < result.size && result.data[row][col];
 raw[y * (size + 1) + 1 + x] = dark ? 0 : 255;
 }
 }
 const zipped = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
 const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
 const ihdr = new Uint8Array(13);
 const view = new DataView(ihdr.buffer);
 view.setUint32(0, size);
 view.setUint32(4, size);
 ihdr[8] = 8;
 const png = concatBytes([signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", zipped), pngChunk("IEND", new Uint8Array())]);
 let binary = "";
 for (const byte of png) binary += String.fromCharCode(byte);
 return `data:image/png;base64,${btoa(binary)}`;
}

function pngChunk(type, data) {
 const body = new Uint8Array(4 + data.length);
 body.set(new TextEncoder().encode(type), 0);
 body.set(data, 4);
 const out = new Uint8Array(12 + data.length);
 new DataView(out.buffer).setUint32(0, data.length);
 out.set(body, 4);
 new DataView(out.buffer).setUint32(8 + data.length, crc32(body));
 return out;
}

function crc32(bytes) {
 let crc = ~0;
 for (const byte of bytes) {
 crc ^= byte;
 for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
 }
 return ~crc >>> 0;
}

function concatBytes(parts) {
 const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
 let offset = 0;
 for (const part of parts) {
 out.set(part, offset);
 offset += part.length;
 }
 return out;
}

function redirect(location, cookie) {
 const headers = new Headers({ location });
 for (const item of [].concat(cookie || [])) headers.append("set-cookie", item);
 return new Response(null, { status: 303, headers });
}

function timed(response, started) {
 response.headers.set("server-timing", `app;dur=${Math.round(performance.now() - started)}`);
 return response;
}

function escapeText(value) {
 return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
