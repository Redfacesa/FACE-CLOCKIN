import { can } from "./auth.js";
import { minutesInZone, zonedNow } from "./clock.js";
import { DEFAULT_POLICY, estimateMonth, monthDates } from "./payroll.js";
import { hashSecret, lookupKey, randomToken, verifySecret } from "./crypto.js";
import { httpError } from "./db.js";
import { isComplimentaryEmail, PRICING } from "./pricing.js";

export const INDUSTRIES = ["Restaurant", "Hotel", "Construction", "Retail", "Security", "Factory", "Office", "Cleaning", "Other"];
export const PLANS = {
  free: { label: "Complimentary", limit: 500 },
  /** Base package seats; monthly rises at R200 per employee above this. */
  business: { label: "Business", limit: 10 },
};
export const NOTICE_VERSION = "2026-11-workforce-v1";
const PAGE_SIZE = 24;

export async function currentUser(db, session) {
  if (!session) return null;
  return db
    .prepare(
      `SELECT company_users.id, company_users.company_id, company_users.full_name, company_users.role, company_users.email,
              companies.name AS company_name, companies.timezone, companies.default_start, companies.address, companies.contact_phone,
              companies.contact_email, companies.status AS company_status, companies.review_note, companies.business_type,
              companies.industry, companies.industry_template, companies.industry_template_applied_at,
              companies.paid_at, companies.payment_reference,
              COALESCE(companies.notify_clock, 0) AS notify_clock,
              COALESCE(companies.notify_late, 1) AS notify_late,
              COALESCE(companies.notify_approval, 1) AS notify_approval,
              COALESCE(companies.biometric_retention_days, 365) AS biometric_retention_days
       FROM company_users
       JOIN companies ON companies.id = company_users.company_id
       WHERE company_users.id = ? AND company_users.company_id = ?
         AND company_users.status = 'active' AND companies.status != 'rejected'`,
    )
    .bind(session.uid, session.companyId)
    .first();
}

export async function registerCompany(db, input) {
  const email = cleanEmail(input.email);
  const companyName = required(input.companyName, "Enter the company name.");
  const ownerName = required(input.ownerName, "Enter the account owner's name.");
  if (!email.includes("@")) throw httpError("Enter a valid email address.", 400, "email_invalid");
  if ((input.password ?? "").length < 8) throw httpError("Use a password of at least 8 characters.", 400, "password_short");
  const industry = INDUSTRIES.includes(input.industry) ? input.industry : "Other";
  const timezone = input.timezone?.trim() || "Africa/Johannesburg";
  const taken = await db.prepare("SELECT id FROM company_users WHERE email = ?").bind(email).first();
  if (taken) throw httpError("That email is already registered.", 409, "email_taken");

  const businessType = input.businessType === "sole" ? "sole" : "cipc";
  const registrationNumber = blank(input.registrationNumber);
  if (businessType === "cipc" && !registrationNumber) throw httpError("Enter the CIPC registration number, or choose sole proprietor.", 400, "registration_required");
  if (input.terms !== "on") throw httpError("Accept the terms before submitting the business.", 400, "terms_required");
  const complimentary = isComplimentaryEmail(email);
  const plan = complimentary ? "free" : "business";
  const companyId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const stationId = crypto.randomUUID();
  const subscriptionId = crypto.randomUUID();
  const now = new Date().toISOString();
  const paidAt = complimentary ? now : null;
  const code = randomToken().slice(0, 12);
  const passwordHash = await hashSecret(input.password, userId);
  await db.batch([
    db.prepare(
      `INSERT INTO companies
       (id, name, trading_name, business_type, registration_number, industry, address, contact_email, contact_phone, timezone, status, employee_estimate, owner_id_number, created_at, paid_at, payment_reference)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
    ).bind(
      companyId,
      companyName,
      blank(input.tradingName),
      businessType,
      registrationNumber,
      industry,
      blank(input.address),
      email,
      blank(input.phone),
      timezone,
      Number(input.employeeEstimate) || null,
      blank(input.ownerId),
      now,
      paidAt,
      complimentary ? "redface-complimentary" : null,
    ),
    db.prepare("INSERT INTO businesses (id, name, timezone) VALUES (?, ?, ?)").bind(companyId, companyName, timezone),
    db.prepare(
      `INSERT INTO company_users (id, company_id, email, password_hash, full_name, role, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'owner', 'active', ?)`,
    ).bind(userId, companyId, email, passwordHash, ownerName, now),
    db.prepare(
      `INSERT INTO stations (id, business_id, company_id, name, status, public_code, location, methods)
       VALUES (?, ?, ?, 'Station 01 - Main Entrance', 'online', ?, 'Main entrance', 'nfc,qr,pin,face')`,
    ).bind(stationId, companyId, companyId, code),
    db.prepare(
      `INSERT INTO subscriptions (id, company_id, plan, status, started_at, employee_limit, features)
       VALUES (?, ?, ?, ?, ?, ?, 'reports,payroll')`,
    ).bind(subscriptionId, companyId, plan, complimentary ? "active" : "pending", now, PLANS.business.limit),
  ]);
  return { uid: userId, companyId, role: "owner", name: ownerName, code, complimentary };
}

export async function authenticate(db, email, password) {
  const user = await db
    .prepare(
      `SELECT company_users.id, company_users.company_id, company_users.password_hash, company_users.full_name, company_users.role,
              company_users.status, company_users.email_verified_at, company_users.activated_at, companies.status AS company_status
       FROM company_users
       JOIN companies ON companies.id = company_users.company_id
       WHERE company_users.email = ?`,
    )
    .bind(cleanEmail(email))
    .first();
  if (!user || user.status !== "active" || !(await verifySecret(password ?? "", user.password_hash))) {
    throw httpError("That email or password is not correct.", 401, "login_rejected");
  }
  if (!user.email_verified_at) throw httpError("Confirm the email we sent before signing in.", 403, "email_unverified");
  if (user.company_status === "rejected") throw httpError("This business application was not approved. Check the email we used for the review.", 403, "application_rejected");
  return { uid: user.id, companyId: user.company_id, role: user.role, name: user.full_name };
}

export async function companyHome(db, companyId, workDate) {
  const [counts, events] = await db.batch([
    db.prepare(
      `SELECT
         (SELECT COUNT(*) FROM employees WHERE company_id = ? AND status = 'active') AS employees,
         (SELECT COUNT(*) FROM stations WHERE company_id = ? AND status = 'online') AS stations,
         (SELECT COUNT(*) FROM attendance_events WHERE company_id = ? AND work_date = ?) AS punches`,
    ).bind(companyId, companyId, companyId, workDate),
    db.prepare(
      `SELECT attendance_events.occurred_at, attendance_events.event_type, attendance_events.method,
              employees.first_name, employees.last_name
       FROM attendance_events
       JOIN employees ON employees.id = attendance_events.employee_id AND employees.company_id = attendance_events.company_id
       WHERE attendance_events.company_id = ? AND attendance_events.work_date = ?
       ORDER BY attendance_events.occurred_at DESC
       LIMIT 20`,
    ).bind(companyId, workDate),
  ]);
  return {
    counts: counts.results?.[0] ?? { employees: 0, stations: 0, punches: 0 },
    events: events.results ?? [],
  };
}

export async function listEmployees(db, companyId, page) {
  const offset = Math.max(0, page) * PAGE_SIZE;
  const [rows, total] = await db.batch([
    db.prepare(
      `SELECT employees.id, employees.employee_number, employees.first_name, employees.last_name, employees.role_title, employees.status,
              departments.name AS department_name
       FROM employees
       LEFT JOIN departments ON departments.id = employees.department_id AND departments.company_id = employees.company_id
       WHERE employees.company_id = ? AND COALESCE(employees.kind, 'employee') = 'employee'
       ORDER BY employees.first_name, employees.last_name
       LIMIT ? OFFSET ?`,
    ).bind(companyId, PAGE_SIZE, offset),
    db.prepare("SELECT COUNT(*) AS total FROM employees WHERE company_id = ? AND COALESCE(kind, 'employee') = 'employee'").bind(companyId),
  ]);
  return { employees: rows.results ?? [], total: total.results?.[0]?.total ?? 0, pageSize: PAGE_SIZE };
}

export async function nextEmployeeNumber(db, companyId) {
  const rows = await db.prepare("SELECT employee_number FROM employees WHERE company_id = ?").bind(companyId).all();
  let max = 0;
  for (const row of rows.results ?? []) {
    const match = /^EMP-(\d+)$/i.exec(String(row.employee_number ?? ""));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `EMP-${String(max + 1).padStart(3, "0")}`;
}

export async function createEmployee(db, companyId, input) {
  const firstName = required(input.firstName, "Enter their first name.");
  const lastName = required(input.lastName, "Enter their surname.");
  const roleTitle = String(input.roleTitle ?? "").trim() || "Staff";
  const typedNumber = String(input.employeeNumber ?? "").trim();
  const employeeNumber = (typedNumber || await nextEmployeeNumber(db, companyId)).toUpperCase();
  const subscription = await subscriptionFor(db, companyId);
  const total = await db.prepare("SELECT COUNT(*) AS total FROM employees WHERE company_id = ? AND status = 'active' AND COALESCE(kind, 'employee') = 'employee'").bind(companyId).first();
  const limit = subscription?.employee_limit ?? PLANS.business.limit;
  if ((total?.total ?? 0) >= limit) {
    throw httpError("This workspace has reached its employee limit. Everyone already added can still be opened.", 402, "plan_limit");
  }
  const existingNumber = await db.prepare("SELECT id FROM employees WHERE company_id = ? AND upper(employee_number) = ?").bind(companyId, employeeNumber).first();
  if (existingNumber) throw httpError("That employee number is already used. Leave the number blank and we will choose the next one.", 409, "number_taken");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const departmentId = input.department ? await ensureNamed(db, "departments", companyId, input.department) : null;
  const roleId = await ensureNamed(db, "roles", companyId, roleTitle);
  const pin = String(input.pin ?? "").trim();
  if (pin && !/^[0-9]{4,6}$/.test(pin)) throw httpError("A PIN is 4 to 6 numbers, with no letters.", 400, "pin_invalid");
  await db.prepare(
    `INSERT INTO employees
     (id, business_id, company_id, department_id, role_id, employee_number, first_name, last_name, role_title, phone, email, status, kind, pin_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'employee', ?, ?)`,
  ).bind(id, companyId, companyId, departmentId, roleId, employeeNumber, firstName, lastName, roleTitle, blank(input.phone), blank(input.email), pin ? await hashSecret(pin, id) : null, now).run();
  if (pin) await issuePin(db, companyId, id, pin);
  return id;
}

export async function listStations(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT stations.id, stations.name, stations.status, stations.public_code, stations.location, stations.methods, stations.zone_id, stations.site_id,
              zones.name AS zone_name,
              COALESCE(sites.name, zone_sites.name) AS site_name
       FROM stations
       LEFT JOIN zones ON zones.id = stations.zone_id AND zones.company_id = stations.company_id
       LEFT JOIN sites ON sites.id = stations.site_id AND sites.company_id = stations.company_id
       LEFT JOIN sites AS zone_sites ON zone_sites.id = zones.site_id AND zone_sites.company_id = stations.company_id
       WHERE stations.company_id = ?
       ORDER BY stations.name`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function createStation(db, companyId, name, location) {
  const stationName = required(name, "Enter a station name.");
  const id = crypto.randomUUID();
  const code = randomToken().slice(0, 12);
  let siteId = null;
  try {
    const { ensureMainSite } = await import("./access.js");
    siteId = (await ensureMainSite(db, companyId)).id;
  } catch (error) {
    console.log(JSON.stringify({ event: "station_site_seed_failed", error: String(error?.message || error) }));
  }
  await db.prepare(
    `INSERT INTO stations (id, business_id, company_id, name, status, public_code, location, methods, site_id)
     VALUES (?, ?, ?, ?, 'online', ?, ?, 'nfc,qr,pin,face', ?)`,
  ).bind(id, companyId, companyId, stationName, code, blank(location) ?? "Workplace", siteId).run();
  return { id, code };
}

export async function listTeam(db, companyId) {
  const rows = await db
    .prepare("SELECT id, full_name, email, role, status FROM company_users WHERE company_id = ? ORDER BY full_name")
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function inviteUser(db, actor, input) {
  if (!can(actor.role, "settings")) throw httpError("You cannot add management users.", 403, "forbidden");
  const role = input.role === "admin" && actor.role === "owner" ? "admin" : "manager";
  const email = cleanEmail(input.email);
  const fullName = required(input.fullName, "Enter a name.");
  if (!email.includes("@")) throw httpError("Enter a valid email address.", 400, "email_invalid");
  if ((input.password ?? "").length < 8) throw httpError("Use a password of at least 8 characters.", 400, "password_short");
  const taken = await db.prepare("SELECT id FROM company_users WHERE email = ?").bind(email).first();
  if (taken) throw httpError("That email is already registered.", 409, "email_taken");
  const id = crypto.randomUUID();
  await db.prepare(
    `INSERT INTO company_users (id, company_id, email, password_hash, full_name, role, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
  ).bind(id, actor.company_id, email, await hashSecret(input.password, id), fullName, role, new Date().toISOString()).run();
  const now = new Date().toISOString();
  await db.prepare("UPDATE company_users SET email_verified_at = ?, activated_at = ? WHERE id = ?").bind(now, now, id).run();
}

export async function activatePaidPlan(db, companyId) {
  const current = await subscriptionFor(db, companyId);
  const limit = Math.max(PLANS.business.limit, current?.employee_limit ?? 0);
  if (!current) {
    await db.prepare(
      `INSERT INTO subscriptions (id, company_id, plan, status, started_at, employee_limit, features)
       VALUES (?, ?, 'business', 'active', ?, ?, 'reports,payroll')`,
    ).bind(crypto.randomUUID(), companyId, new Date().toISOString(), limit).run();
    return;
  }
  await db.prepare(
    "UPDATE subscriptions SET plan = 'business', status = 'active', employee_limit = ? WHERE company_id = ?",
  ).bind(limit, companyId).run();
}

export async function markCompanySetupPaid(db, companyId, reference) {
  const company = await db.prepare("SELECT id, paid_at, contact_email, name FROM companies WHERE id = ?").bind(companyId).first();
  if (!company) throw httpError("That business was not found.", 404, "company_missing");
  const now = new Date().toISOString();
  await db.batch([
    db.prepare(
      "UPDATE companies SET paid_at = COALESCE(paid_at, ?), payment_reference = COALESCE(payment_reference, ?) WHERE id = ?",
    ).bind(now, String(reference || "").slice(0, 120) || null, companyId),
    db.prepare(
      "UPDATE subscriptions SET plan = 'business', status = 'active', employee_limit = ? WHERE company_id = ?",
    ).bind(PLANS.business.limit, companyId),
    db.prepare(
      "INSERT INTO verification_events (id, company_id, actor_email, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), companyId, company.contact_email, "setup_paid", `Paystack ${reference || "setup"} · ${PRICING.setupZar}`, now),
  ]);
  await activatePaidPlan(db, companyId);
}

export async function subscriptionFor(db, companyId) {
  return db
    .prepare("SELECT plan, status, started_at, employee_limit, features FROM subscriptions WHERE company_id = ? ORDER BY started_at DESC LIMIT 1")
    .bind(companyId)
    .first();
}

export async function issueVerification(db, userId, companyId) {
  const token = randomToken();
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await db.prepare(
    "INSERT INTO email_verifications (lookup, user_id, company_id, purpose, expires_at) VALUES (?, ?, ?, 'signup', ?)",
  ).bind(await lookupKey(token), userId, companyId, expires).run();
  return token;
}

export async function verificationFor(db, token) {
  const row = await db.prepare(
    `SELECT email_verifications.lookup, email_verifications.user_id, email_verifications.company_id, email_verifications.expires_at, email_verifications.used_at,
            company_users.email, company_users.email_verified_at, company_users.full_name, companies.name AS company_name, companies.status AS company_status
     FROM email_verifications
     JOIN company_users ON company_users.id = email_verifications.user_id
     JOIN companies ON companies.id = email_verifications.company_id
     WHERE email_verifications.lookup = ?`,
  ).bind(await lookupKey(String(token ?? ""))).first();
  if (!row || row.used_at || Date.parse(row.expires_at) <= Date.now()) return null;
  return row;
}

export async function markEmailVerified(db, token) {
  const row = await verificationFor(db, token);
  if (!row) throw httpError("This verification link has expired. Request another email.", 410, "verify_expired");
  if (!row.email_verified_at) {
    await db.prepare("UPDATE company_users SET email_verified_at = ? WHERE id = ?").bind(new Date().toISOString(), row.user_id).run();
    row.email_verified_at = new Date().toISOString();
  }
  return row;
}

export async function activateWorkspace(db, token) {
  const row = await verificationFor(db, token);
  if (!row) throw httpError("This activation link has expired. Request another email.", 410, "verify_expired");
  if (!row.email_verified_at) throw httpError("Verify the email before activating the workspace.", 409, "email_unverified");
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("UPDATE companies SET status = 'active' WHERE id = ?").bind(row.company_id),
    db.prepare("UPDATE company_users SET activated_at = ? WHERE id = ? AND activated_at IS NULL").bind(now, row.user_id),
    db.prepare("UPDATE email_verifications SET used_at = ? WHERE lookup = ?").bind(now, row.lookup),
  ]);
  return row;
}

export async function employeeInCompany(db, companyId, employeeId) {
  return db
    .prepare("SELECT id, employee_number, first_name, last_name, role_title, phone, email, photo_key, status, CASE WHEN pin_hash IS NOT NULL THEN 1 ELSE 0 END AS has_pin FROM employees WHERE id = ? AND company_id = ?")
    .bind(employeeId, companyId)
    .first();
}

export async function pendingOwner(db, email) {
  return db.prepare(
    "SELECT id, company_id, email_verified_at, activated_at FROM company_users WHERE email = ? AND role = 'owner'",
  ).bind(cleanEmail(email)).first();
}

function descriptorDistance(left, right) {
  let sum = 0;
  for (let index = 0; index < left.length; index += 1) sum += (left[index] - right[index]) ** 2;
  return Math.sqrt(sum);
}

function descriptorOrThrow(descriptor) {
  if (!Array.isArray(descriptor) || descriptor.length !== 128 || descriptor.some((item) => typeof item !== "number" || !Number.isFinite(item))) {
    throw httpError("The face scan was not usable. Hold each angle until it is captured.", 400, "face_invalid");
  }
  return descriptor;
}

export async function saveFaceTemplate(db, companyId, employeeId, samples) {
  const requiredPoses = ["center", "left", "right", "up", "down"];
  const captured = requiredPoses.map((pose) => {
    const sample = Array.isArray(samples) ? samples.find((item) => item?.pose === pose) : null;
    return { pose, descriptor: descriptorOrThrow(sample?.descriptor) };
  });
  const center = captured.find((sample) => sample.pose === "center").descriptor;
  for (const sample of captured) {
    if (sample.pose === "center") continue;
    const gap = descriptorDistance(center, sample.descriptor);
    if (gap < 0.02) throw httpError("Each step needs a different angle. Turn your head and register again.", 400, "face_inconsistent");
    if (gap > 0.72) throw httpError("Those angles do not look like the same person. Use better light and register again.", 400, "face_inconsistent");
  }
  const left = captured.find((sample) => sample.pose === "left").descriptor;
  const right = captured.find((sample) => sample.pose === "right").descriptor;
  if (descriptorDistance(left, right) < 0.02) {
    throw httpError("Left and right look the same. Turn clearly each way, then register again.", 400, "face_inconsistent");
  }
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  // Replace active templates only after every sample has passed validation above.
  const statements = [
    db.prepare(
      `INSERT INTO consents (id, company_id, employee_id, purpose, notice_version, consented_at)
       VALUES (?, ?, ?, 'attendance-face', ?, ?)`,
    ).bind(crypto.randomUUID(), companyId, employeeId, NOTICE_VERSION, now),
    db.prepare("UPDATE face_templates SET status = 'replaced' WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId),
  ];
  for (const sample of captured) {
    statements.push(db.prepare(
      "INSERT INTO face_templates (id, company_id, employee_id, descriptor, status, created_at, pose) VALUES (?, ?, ?, ?, 'active', ?, ?)",
    ).bind(crypto.randomUUID(), companyId, employeeId, JSON.stringify(sample.descriptor), now, sample.pose));
  }
  await db.batch(statements);
  return captured;
}

export async function deleteFace(db, companyId, employeeId) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("UPDATE face_templates SET status = 'deleted' WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId),
    db.prepare("UPDATE consents SET withdrawn_at = ? WHERE company_id = ? AND employee_id = ? AND purpose = 'attendance-face' AND withdrawn_at IS NULL").bind(now, companyId, employeeId),
  ]);
}

/** Withdraw face consent and deactivate templates. Attendance history stays append-only. */
export async function withdrawFaceConsent(db, companyId, employeeId, actorUserId = null) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  const { auditStatement } = await import("./audit.js");
  await db.batch([
    db.prepare("UPDATE face_templates SET status = 'deleted' WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId),
    db.prepare("UPDATE consents SET withdrawn_at = ? WHERE company_id = ? AND employee_id = ? AND purpose = 'attendance-face' AND withdrawn_at IS NULL").bind(now, companyId, employeeId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: employeeId,
      entityType: "consent",
      entityId: employeeId,
      eventName: "consent.withdrawn",
      method: "admin-session",
      payload: { purpose: "attendance-face" },
      createdAt: now,
    }),
  ]);
  return employee;
}

/**
 * POPIA-style erasure: deactivate identity credentials/templates and scrub contact fields.
 * Historical attendance / audit rows remain (append-only); subject is marked erased.
 */
export async function completeErasure(db, companyId, employeeId, { reason = "", actorUserId = null } = {}) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  const requestId = crypto.randomUUID();
  const { auditStatement } = await import("./audit.js");
  await db.batch([
    db.prepare(
      `INSERT INTO erasure_requests (id, company_id, employee_id, requested_by, reason, status, completed_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'completed', ?, ?)`,
    ).bind(requestId, companyId, employeeId, actorUserId, String(reason || "").trim().slice(0, 500) || null, now, now),
    db.prepare("UPDATE face_templates SET status = 'deleted' WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId),
    db.prepare("UPDATE consents SET withdrawn_at = ? WHERE company_id = ? AND employee_id = ? AND withdrawn_at IS NULL").bind(now, companyId, employeeId),
    db.prepare("UPDATE credentials SET status = 'revoked' WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId),
    db.prepare(
      `UPDATE employees SET status = 'erased', first_name = 'Erased', last_name = 'Subject', email = NULL, phone = NULL,
       pin_hash = NULL, nfc_hash = NULL, nfc_lookup = NULL WHERE id = ? AND company_id = ?`,
    ).bind(employeeId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: employeeId,
      entityType: "employee",
      entityId: employeeId,
      eventName: "erasure.recorded",
      method: "admin-session",
      payload: { requestId, reason: String(reason || "").trim().slice(0, 500) || null },
      createdAt: now,
    }),
  ]);
  return { requestId, employeeId };
}

export async function saveTrustSettings(db, companyId, input) {
  const notifyClock = input.notifyClock === "on" || input.notifyClock === "1" ? 1 : 0;
  const notifyLate = input.notifyLate === "on" || input.notifyLate === "1" ? 1 : 0;
  const notifyApproval = input.notifyApproval === "on" || input.notifyApproval === "1" ? 1 : 0;
  const retention = Math.min(Math.max(Number(input.biometricRetentionDays) || 365, 30), 3650);
  await db
    .prepare(
      `UPDATE companies SET notify_clock = ?, notify_late = ?, notify_approval = ?, biometric_retention_days = ?
       WHERE id = ?`,
    )
    .bind(notifyClock, notifyLate, notifyApproval, retention, companyId)
    .run();
  return { notifyClock, notifyLate, notifyApproval, biometricRetentionDays: retention };
}

export async function employeeHasFace(db, companyId, employeeId) {
  const row = await db.prepare("SELECT id FROM face_templates WHERE company_id = ? AND employee_id = ? AND status = 'active'").bind(companyId, employeeId).first();
  return Boolean(row);
}

export async function employeeAttendance(db, companyId, employeeId) {
  const rows = await db.prepare(
    "SELECT event_type, method, occurred_at, work_date FROM attendance_events WHERE company_id = ? AND employee_id = ? ORDER BY occurred_at DESC LIMIT 20",
  ).bind(companyId, employeeId).all();
  return rows.results ?? [];
}

export async function stationDirectory(db, code) {
  const station = await db.prepare(
    `SELECT stations.id, stations.company_id
     FROM stations JOIN companies ON companies.id = stations.company_id
     WHERE stations.public_code = ? AND stations.status = 'online' AND companies.status = 'active'`,
  ).bind(code).first();
  if (!station) return null;
  const rows = await db.prepare(
    "SELECT id, first_name, last_name, employee_number FROM employees WHERE company_id = ? AND status = 'active' AND COALESCE(kind, 'employee') = 'employee' ORDER BY first_name, last_name",
  ).bind(station.company_id).all();
  return {
    stationId: station.id,
    people: (rows.results ?? []).map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      employeeNumber: row.employee_number,
    })),
  };
}

export function hasFeature(subscription, feature) {
  return String(subscription?.features || "reports,payroll").split(",").map((item) => item.trim()).includes(feature);
}

export async function payPolicy(db, companyId) {
  const row = await db.prepare("SELECT * FROM pay_policies WHERE company_id = ?").bind(companyId).first();
  if (!row) return { ...DEFAULT_POLICY };
  return {
    workDays: String(row.work_days).split(",").map(Number),
    dayStart: row.day_start,
    dayEnd: row.day_end,
    weeklyMinutes: row.weekly_minutes,
    lunchAllowanceMinutes: row.lunch_allowance_minutes,
    lateGraceMinutes: row.late_grace_minutes,
    overtimeMultiplier: row.overtime_multiplier,
    deductLate: Boolean(row.deduct_late),
    deductExtraBreak: Boolean(row.deduct_extra_break),
    deductAbsence: Boolean(row.deduct_absence),
  };
}

export async function savePayPolicy(db, companyId, input) {
  const days = [0, 1, 2, 3, 4, 5, 6].filter((day) => input[`day${day}`] === "on");
  if (!days.length) throw httpError("Choose at least one working day.", 400, "days_missing");
  const multiplier = Number(input.overtimeMultiplier);
  if (!Number.isFinite(multiplier) || multiplier < 1 || multiplier > 3) throw httpError("Overtime multiplier must be between 1 and 3.", 400, "multiplier_invalid");
  const weeklyHours = Number(input.weeklyHours);
  if (!Number.isFinite(weeklyHours) || weeklyHours < 1 || weeklyHours > 60) throw httpError("Enter expected weekly hours.", 400, "hours_invalid");
  await db.prepare(
    `INSERT INTO pay_policies
      (company_id, day_start, day_end, work_days, weekly_minutes, lunch_allowance_minutes, late_grace_minutes, overtime_multiplier, deduct_late, deduct_extra_break, deduct_absence)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(company_id) DO UPDATE SET
      day_start = excluded.day_start, day_end = excluded.day_end, work_days = excluded.work_days, weekly_minutes = excluded.weekly_minutes,
      lunch_allowance_minutes = excluded.lunch_allowance_minutes, late_grace_minutes = excluded.late_grace_minutes, overtime_multiplier = excluded.overtime_multiplier,
      deduct_late = excluded.deduct_late, deduct_extra_break = excluded.deduct_extra_break, deduct_absence = excluded.deduct_absence`,
  ).bind(
    companyId,
    required(input.dayStart, "Enter the start time."),
    required(input.dayEnd, "Enter the end time."),
    days.join(","),
    Math.round(weeklyHours * 60),
    Number(input.lunchAllowanceMinutes) || 0,
    Number(input.lateGraceMinutes) || 0,
    multiplier,
    input.deductLate === "on" ? 1 : 0,
    input.deductExtraBreak === "on" ? 1 : 0,
    input.deductAbsence === "on" ? 1 : 0,
  ).run();
}

export async function saveEmployeePay(db, companyId, employeeId, input) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const payType = input.payType === "hourly" ? "hourly" : "monthly";
  const amount = Math.round(Number(input.amount) * 100);
  if (!Number.isFinite(amount) || amount < 0) throw httpError("Enter the salary or hourly rate in rands.", 400, "pay_invalid");
  await db.prepare(
    `INSERT INTO employee_pay (employee_id, company_id, pay_type, amount_cents) VALUES (?, ?, ?, ?)
     ON CONFLICT(employee_id) DO UPDATE SET pay_type = excluded.pay_type, amount_cents = excluded.amount_cents, company_id = excluded.company_id`,
  ).bind(employeeId, companyId, payType, amount).run();
}

export async function monthlyReport(db, companyId, month, timeZone, options = {}) {
  const siteId = options.siteId || null;
  if (!siteId) {
    const locked = await db.prepare("SELECT snapshot FROM payroll_runs WHERE company_id = ? AND month = ? AND status = 'finalised'").bind(companyId, month).first();
    if (locked) return { ...JSON.parse(locked.snapshot), status: "finalised", siteId: null };
  }
  const dates = monthDates(month);
  if (!dates.length) throw httpError("Choose a month.", 400, "month_invalid");
  const eventsSql = siteId
    ? `SELECT attendance_events.employee_id, attendance_events.event_type, attendance_events.occurred_at, attendance_events.work_date, attendance_events.station_id
       FROM attendance_events
       JOIN stations ON stations.id = attendance_events.station_id AND stations.company_id = attendance_events.company_id
       WHERE attendance_events.company_id = ? AND attendance_events.work_date >= ? AND attendance_events.work_date <= ?
         AND stations.site_id = ?`
    : `SELECT employee_id, event_type, occurred_at, work_date, station_id
       FROM attendance_events
       WHERE company_id = ? AND work_date >= ? AND work_date <= ?`;
  const eventsStmt = siteId
    ? db.prepare(eventsSql).bind(companyId, dates[0], dates.at(-1), siteId)
    : db.prepare(eventsSql).bind(companyId, dates[0], dates.at(-1));
  const [people, events, leave, pays] = await db.batch([
    db.prepare("SELECT id, first_name, last_name, employee_number FROM employees WHERE company_id = ? AND status = 'active' AND COALESCE(kind, 'employee') = 'employee' ORDER BY first_name").bind(companyId),
    eventsStmt,
    db.prepare("SELECT employee_id, starts_on, ends_on FROM leave_requests WHERE company_id = ? AND status = 'approved' AND ends_on >= ? AND starts_on <= ?").bind(companyId, dates[0], dates.at(-1)),
    db.prepare("SELECT employee_id, pay_type, amount_cents FROM employee_pay WHERE company_id = ?").bind(companyId),
  ]);
  const policy = await payPolicy(db, companyId);
  const payByEmployee = new Map((pays.results ?? []).map((row) => [row.employee_id, row]));
  const eventsByEmployee = new Map();
  for (const event of events.results ?? []) {
    const list = eventsByEmployee.get(event.employee_id) ?? [];
    list.push(event);
    eventsByEmployee.set(event.employee_id, list);
  }
  const today = zonedNow(new Date(), timeZone).workDate;
  let peopleRows = people.results ?? [];
  if (siteId) {
    const activeIds = new Set(eventsByEmployee.keys());
    peopleRows = peopleRows.filter((employee) => activeIds.has(employee.id));
  }
  const rows = peopleRows.map((employee) => {
    const away = new Set();
    for (const item of leave.results ?? []) {
      if (item.employee_id !== employee.id) continue;
      for (const date of dates) if (date >= item.starts_on && date <= item.ends_on) away.add(date);
    }
    return estimateMonth({
      employee,
      dates,
      events: eventsByEmployee.get(employee.id) ?? [],
      leaveDates: away,
      policy,
      pay: payByEmployee.get(employee.id),
      timeZone,
      today,
    });
  });
  let assignmentHours = [];
  try {
    const { assignmentHoursForMonth } = await import("./ops.js");
    assignmentHours = await assignmentHoursForMonth(db, companyId, month);
  } catch (error) {
    console.log(JSON.stringify({ event: "assignment_hours_failed", error: String(error?.message || error) }));
  }
  let siteName = null;
  if (siteId) {
    const site = await db.prepare("SELECT name FROM sites WHERE id = ? AND company_id = ?").bind(siteId, companyId).first();
    siteName = site?.name || null;
  }
  return { month, status: "estimated", rows, policy, assignmentHours, siteId, siteName };
}

export async function finalisePayroll(db, companyId, month, timeZone) {
  const report = await monthlyReport(db, companyId, month, timeZone);
  if (report.status === "finalised") return report;
  const snapshot = { ...report, status: "finalised" };
  await db.prepare(
    "INSERT INTO payroll_runs (id, company_id, month, status, snapshot, created_at) VALUES (?, ?, ?, 'finalised', ?, ?)",
  ).bind(crypto.randomUUID(), companyId, month, JSON.stringify(snapshot), new Date().toISOString()).run();
  return snapshot;
}

export async function savePhoto(db, bucket, companyId, employeeId, file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) throw httpError("Choose a photograph.", 400, "file_missing");
  if (file.size > 2_000_000) throw httpError("Photographs must be 2 MB or smaller.", 400, "file_too_large");
  if (!String(file.type || "").startsWith("image/")) throw httpError("Choose an image.", 400, "file_type");
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const key = `companies/${companyId}/employees/${employeeId}/photo`;
  await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  await db.prepare("UPDATE employees SET photo_key = ? WHERE id = ? AND company_id = ?").bind(key, employeeId, companyId).run();
}

export async function saveDocument(db, bucket, companyId, employeeId, file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw httpError("Choose a file to upload.", 400, "file_missing");
  }
  if (file.size > 5_000_000) throw httpError("Files must be 5 MB or smaller.", 400, "file_too_large");
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const filename = (file.name || "document").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 80) || "document";
  const id = crypto.randomUUID();
  const objectKey = `companies/${companyId}/employees/${employeeId}/${id}-${filename}`;
  await bucket.put(objectKey, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
  });
  await db.prepare(
    `INSERT INTO employee_documents (id, company_id, employee_id, object_key, filename, content_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(id, companyId, employeeId, objectKey, filename, file.type || "application/octet-stream", new Date().toISOString()).run();
  return employee;
}

export async function issueCredential(db, companyId, employeeId, method) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  if (method !== "nfc" && method !== "qr") throw httpError("Choose NFC or QR.", 400, "method_rejected");
  const now = new Date().toISOString();
  await db.prepare("UPDATE credentials SET status = 'revoked', revoked_at = ? WHERE company_id = ? AND employee_id = ? AND method = ? AND status = 'active'").bind(now, companyId, employeeId, method).run();
  const token = randomToken();
  const id = crypto.randomUUID();
  await db.prepare(
    `INSERT INTO credentials (id, company_id, employee_id, method, lookup, status, issued_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?)`,
  ).bind(id, companyId, employeeId, method, await lookupKey(token), now).run();
  return { id, token, employee };
}

export async function issuePin(db, companyId, employeeId, pin) {
  if (!/^[0-9]{4,6}$/.test(pin ?? "")) throw httpError("PIN must be 4 to 6 digits.", 400, "pin_invalid");
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const secret = await hashSecret(pin, id);
  await db.batch([
    db.prepare("UPDATE credentials SET status = 'revoked', revoked_at = ? WHERE company_id = ? AND employee_id = ? AND method = 'pin' AND status = 'active'").bind(now, companyId, employeeId),
    db.prepare("INSERT INTO credentials (id, company_id, employee_id, method, secret_hash, status, issued_at, confirmed_at) VALUES (?, ?, ?, 'pin', ?, 'active', ?, ?)").bind(id, companyId, employeeId, secret, now, now),
    db.prepare("UPDATE employees SET pin_hash = ? WHERE id = ? AND company_id = ?").bind(secret, employeeId, companyId),
  ]);
  return employee;
}

export async function confirmCredential(db, companyId, credentialId) {
  const now = new Date().toISOString();
  const result = await db.prepare("UPDATE credentials SET confirmed_at = ? WHERE id = ? AND company_id = ? AND status = 'active'").bind(now, credentialId, companyId).run();
  if (!result.meta?.changes) throw httpError("That credential is not active.", 404, "credential_missing");
}

export async function revokeCredential(db, companyId, credentialId) {
  const credential = await db.prepare("SELECT id, employee_id, method FROM credentials WHERE id = ? AND company_id = ? AND status = 'active'").bind(credentialId, companyId).first();
  if (!credential) throw httpError("That credential is not active.", 404, "credential_missing");
  const now = new Date().toISOString();
  await db.prepare("UPDATE credentials SET status = 'revoked', revoked_at = ? WHERE id = ? AND company_id = ?").bind(now, credentialId, companyId).run();
  if (credential.method === "pin") {
    await db.prepare("UPDATE employees SET pin_hash = NULL WHERE id = ? AND company_id = ?").bind(credential.employee_id, companyId).run();
  }
}

export async function listCredentials(db, companyId, employeeId = null) {
  const query = employeeId
    ? "SELECT id, employee_id, method, status, issued_at, confirmed_at, revoked_at, expires_at, label FROM credentials WHERE company_id = ? AND employee_id = ? ORDER BY issued_at DESC"
    : `SELECT credentials.id, credentials.employee_id, credentials.method, credentials.status, credentials.issued_at, credentials.confirmed_at,
              credentials.expires_at, credentials.label,
              employees.first_name, employees.last_name, employees.employee_number, employees.kind
       FROM credentials
       JOIN employees ON employees.id = credentials.employee_id AND employees.company_id = credentials.company_id
       WHERE credentials.company_id = ? AND credentials.status = 'active'
       ORDER BY credentials.issued_at DESC`;
  const statement = db.prepare(query);
  const rows = employeeId ? await statement.bind(companyId, employeeId).all() : await statement.bind(companyId).all();
  return rows.results ?? [];
}

export async function recordConsent(db, companyId, employeeId) {
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO consents (id, company_id, employee_id, purpose, notice_version, consented_at)
     VALUES (?, ?, ?, 'attendance-face', ?, ?)`,
  ).bind(crypto.randomUUID(), companyId, employeeId, NOTICE_VERSION, now).run();
  return employee;
}

export async function consentRows(db, companyId) {
  const rows = await db.prepare(
    `SELECT employees.id, employees.first_name, employees.last_name, employees.employee_number,
            consents.consented_at, consents.withdrawn_at,
            CASE WHEN EXISTS (
              SELECT 1 FROM face_templates
              WHERE face_templates.company_id = employees.company_id
                AND face_templates.employee_id = employees.id
                AND face_templates.status = 'active'
            ) THEN 1 ELSE 0 END AS face_ready
     FROM employees
     LEFT JOIN consents ON consents.employee_id = employees.id AND consents.company_id = employees.company_id AND consents.purpose = 'attendance-face' AND consents.withdrawn_at IS NULL
     WHERE employees.company_id = ? AND employees.status = 'active' AND COALESCE(employees.kind, 'employee') = 'employee'
     ORDER BY employees.first_name`,
  ).bind(companyId).all();
  return rows.results ?? [];
}

export async function board(db, companyId, workDate, timeZone, defaultStart = "08:00") {
  const [people, events, leave] = await db.batch([
    db.prepare("SELECT id, first_name, last_name, employee_number, role_title FROM employees WHERE company_id = ? AND status = 'active' AND COALESCE(kind, 'employee') = 'employee' ORDER BY first_name").bind(companyId),
    db.prepare("SELECT employee_id, event_type, occurred_at, method FROM attendance_events WHERE company_id = ? AND work_date = ? ORDER BY occurred_at").bind(companyId, workDate),
    db.prepare("SELECT employee_id FROM leave_requests WHERE company_id = ? AND status = 'approved' AND starts_on <= ? AND ends_on >= ?").bind(companyId, workDate, workDate),
  ]);
  const onLeave = new Set((leave.results ?? []).map((row) => row.employee_id));
  const byEmployee = new Map();
  for (const event of events.results ?? []) {
    const list = byEmployee.get(event.employee_id) ?? [];
    list.push(event);
    byEmployee.set(event.employee_id, list);
  }
  const startMinutes = Number(defaultStart.slice(0, 2)) * 60 + Number(defaultStart.slice(3, 5));
  const rows = (people.results ?? []).map((employee) => {
    const list = byEmployee.get(employee.id) ?? [];
    const last = list.at(-1) ?? null;
    const firstIn = list.find((event) => event.event_type === "CLOCK_IN") ?? null;
    const lastOut = [...list].reverse().find((event) => event.event_type === "CLOCK_OUT") ?? null;
    const state = onLeave.has(employee.id) ? "leave" : last?.event_type === "CLOCK_IN" ? "in" : last?.event_type === "CLOCK_OUT" ? "out" : "absent";
    const late = firstIn ? Math.max(0, minutesInZone(new Date(firstIn.occurred_at), timeZone) - startMinutes) : 0;
    let minutes = 0;
    if (firstIn && lastOut) minutes = Math.max(0, Math.round((Date.parse(lastOut.occurred_at) - Date.parse(firstIn.occurred_at)) / 60000));
    else if (firstIn && state === "in") minutes = Math.max(0, Math.round((Date.now() - Date.parse(firstIn.occurred_at)) / 60000));
    return {
      ...employee,
      state,
      late,
      minutes,
      firstLabel: firstIn ? zonedNow(new Date(firstIn.occurred_at), timeZone).timeLabel : "—",
      lastLabel: last ? zonedNow(new Date(last.occurred_at), timeZone).timeLabel : "—",
      firstMethod: firstIn?.method ?? "",
      lastMethod: last?.method ?? "",
      method: last?.method ?? "",
    };
  });
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  const week = await db.prepare("SELECT work_date, COUNT(*) AS punches FROM attendance_events WHERE company_id = ? AND work_date >= ? GROUP BY work_date ORDER BY work_date").bind(companyId, weekStart.toISOString().slice(0, 10)).all();
  return {
    rows,
    clockedIn: rows.filter((row) => row.state === "in").length,
    clockedOut: rows.filter((row) => row.state === "out").length,
    absent: rows.filter((row) => row.state === "absent").length,
    late: rows.filter((row) => row.late > 0).length,
    hours: Math.round(rows.reduce((sum, row) => sum + row.minutes, 0) / 60),
    activity: (events.results ?? []).slice(-12).reverse().map((event) => {
      const person = (people.results ?? []).find((employee) => employee.id === event.employee_id);
      return { ...event, name: person ? `${person.first_name} ${person.last_name}` : "Employee", timeLabel: zonedNow(new Date(event.occurred_at), timeZone).timeLabel };
    }),
    week: week.results ?? [],
  };
}

export async function listLeave(db, companyId) {
  const rows = await db.prepare(
    `SELECT leave_requests.id, leave_requests.leave_type, leave_requests.starts_on, leave_requests.ends_on, leave_requests.status,
            employees.first_name, employees.last_name
     FROM leave_requests
     JOIN employees ON employees.id = leave_requests.employee_id AND employees.company_id = leave_requests.company_id
     WHERE leave_requests.company_id = ?
     ORDER BY leave_requests.starts_on DESC
     LIMIT 50`,
  ).bind(companyId).all();
  return rows.results ?? [];
}

export async function createLeave(db, companyId, input) {
  const employee = await employeeInCompany(db, companyId, input.employeeId);
  if (!employee) throw httpError("Choose an employee in this company.", 404, "employee_missing");
  const startsOn = required(input.startsOn, "Enter a start date.");
  const endsOn = required(input.endsOn, "Enter an end date.");
  await db.prepare(
    `INSERT INTO leave_requests (id, company_id, employee_id, leave_type, starts_on, ends_on, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'approved', ?)`,
  ).bind(crypto.randomUUID(), companyId, employee.id, required(input.leaveType, "Enter a leave type."), startsOn, endsOn, new Date().toISOString()).run();
}

export async function saveCompany(db, companyId, input) {
  const name = required(input.companyName, "Enter the company name.");
  const start = String(input.defaultStart ?? "08:00");
  if (!/^\d{2}:\d{2}$/.test(start)) throw httpError("Enter the start time as HH:MM.", 400, "time_invalid");
  const timezone = input.timezone?.trim() || "Africa/Johannesburg";
  await db.prepare("UPDATE companies SET name = ?, address = ?, contact_phone = ?, timezone = ?, default_start = ? WHERE id = ?").bind(name, blank(input.address), blank(input.phone), timezone, start, companyId).run();
}

export async function listShifts(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT shifts.*, employees.first_name, employees.last_name, employees.employee_number
       FROM shifts
       JOIN employees ON employees.id = shifts.employee_id AND employees.company_id = shifts.company_id
       WHERE shifts.company_id = ?
       ORDER BY shifts.day_of_week, shifts.start_time, employees.first_name`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function createShift(db, companyId, input) {
  const employeeId = String(input.employeeId || "").trim();
  const employee = await employeeInCompany(db, companyId, employeeId);
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const dayOfWeek = Number(input.dayOfWeek);
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    throw httpError("Choose a weekday.", 400, "day_invalid");
  }
  const startTime = String(input.startTime || "").trim();
  const endTime = String(input.endTime || "").trim();
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    throw httpError("Pick a start and end time.", 400, "time_invalid");
  }
  if (startTime >= endTime) throw httpError("End time must be after start time.", 400, "time_order");
  const effectiveFrom = String(input.effectiveFrom || "").trim() || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) throw httpError("Pick an effective date.", 400, "date_invalid");
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO shifts (id, company_id, employee_id, day_of_week, start_time, end_time, effective_from)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, companyId, employeeId, dayOfWeek, startTime, endTime, effectiveFrom)
    .run();
  return id;
}

export async function deleteShift(db, companyId, shiftId) {
  const row = await db.prepare("SELECT id FROM shifts WHERE id = ? AND company_id = ?").bind(shiftId, companyId).first();
  if (!row) throw httpError("That shift was not found.", 404, "shift_missing");
  await db.prepare("DELETE FROM shifts WHERE id = ? AND company_id = ?").bind(shiftId, companyId).run();
}

export async function saveCompanyHours(db, companyId, { defaultStart, defaultEnd }) {
  const start = String(defaultStart || "").trim();
  const end = String(defaultEnd || "").trim();
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
    throw httpError("Pick company start and end times.", 400, "time_invalid");
  }
  if (start >= end) throw httpError("Company end time must be after start time.", 400, "time_order");
  await db.prepare("UPDATE companies SET default_start = ? WHERE id = ?").bind(start, companyId).run();
  const policy = await payPolicy(db, companyId);
  const days = policy.workDays?.length ? policy.workDays : [1, 2, 3, 4, 5];
  const form = {
    dayStart: start,
    dayEnd: end,
    weeklyHours: String((policy.weeklyMinutes || 2400) / 60),
    lunchAllowanceMinutes: String(policy.lunchAllowanceMinutes ?? 60),
    lateGraceMinutes: String(policy.lateGraceMinutes ?? 5),
    overtimeMultiplier: String(policy.overtimeMultiplier ?? 1.5),
    deductLate: policy.deductLate ? "on" : "",
    deductExtraBreak: policy.deductExtraBreak ? "on" : "",
    deductAbsence: policy.deductAbsence ? "on" : "",
  };
  for (const day of days) form[`day${day}`] = "on";
  await savePayPolicy(db, companyId, form);
}

export async function updateStation(db, companyId, stationId, input) {
  const methods = ["nfc", "qr", "pin", "face"].filter((method) => input[method] === "on").join(",") || "nfc,qr,pin";
  await db.prepare("UPDATE stations SET name = ?, location = ?, methods = ? WHERE id = ? AND company_id = ?").bind(required(input.name, "Enter a station name."), blank(input.location) ?? "Workplace", methods, stationId, companyId).run();
}

async function ensureNamed(db, table, companyId, name) {
  if (table !== "departments" && table !== "roles") throw httpError("Unknown list.", 400, "bad_table");
  const clean = required(name, "Enter a name.").slice(0, 80);
  const existing = await db.prepare(`SELECT id FROM ${table} WHERE company_id = ? AND name = ?`).bind(companyId, clean).first();
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO ${table} (id, company_id, name) VALUES (?, ?, ?)`).bind(id, companyId, clean).run();
  return id;
}

const DOCUMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

export async function saveBusinessDocument(db, bucket, companyId, kind, file) {
  if (!file || typeof file === "string" || !file.size) return null;
  if (file.size > 8_000_000) throw httpError("Each document must be under 8 MB.", 400, "file_large");
  if (!DOCUMENT_TYPES.has(file.type)) throw httpError("Upload a PDF, JPG, or PNG.", 400, "file_type");
  const id = crypto.randomUUID();
  const key = `companies/${companyId}/verification/${id}`;
  await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  const now = new Date().toISOString();
  await db.prepare(
    "INSERT INTO business_documents (id, company_id, kind, object_key, filename, content_type, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).bind(id, companyId, kind, key, String(file.name || "document").slice(0, 180), file.type, now).run();
  return id;
}

export async function listBusinessDocuments(db, companyId) {
  const rows = await db.prepare(
    "SELECT id, kind, filename, content_type, uploaded_at FROM business_documents WHERE company_id = ? ORDER BY uploaded_at",
  ).bind(companyId).all();
  return rows.results ?? [];
}

export async function businessDocument(db, id) {
  return db.prepare("SELECT id, company_id, object_key, filename, content_type FROM business_documents WHERE id = ?").bind(id).first();
}

export async function listApplications(db) {
  const rows = await db.prepare(
    `SELECT companies.id, companies.name, companies.trading_name, companies.business_type, companies.registration_number,
            companies.industry, companies.address, companies.contact_email, companies.contact_phone, companies.status,
            companies.review_note, companies.employee_estimate, companies.owner_id_number, companies.created_at,
            companies.paid_at, companies.payment_reference,
            company_users.full_name, company_users.email, company_users.email_verified_at
     FROM companies
     JOIN company_users ON company_users.company_id = companies.id AND company_users.role = 'owner'
     ORDER BY companies.created_at DESC`,
  ).all();
  return rows.results ?? [];
}

export async function recordIncident(db, incident) {
  const message = String(incident.message || "The platform could not complete that.").slice(0, 180);
  await db.prepare(
    "INSERT INTO platform_incidents (id, created_at, path, status, code, message) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(crypto.randomUUID(), new Date().toISOString(), String(incident.path || "/").slice(0, 120), Number(incident.status) || 500, incident.code || null, message).run();
}

export async function listIncidents(db) {
  const rows = await db.prepare(
    "SELECT created_at, path, status, code, message FROM platform_incidents ORDER BY created_at DESC LIMIT 20",
  ).all();
  return rows.results ?? [];
}

export async function ownerForCompany(db, companyId) {
  return db
    .prepare(
      `SELECT company_users.id, company_users.email, company_users.full_name, company_users.email_verified_at, company_users.activated_at,
              companies.name AS company_name, companies.status AS company_status
       FROM company_users
       JOIN companies ON companies.id = company_users.company_id
       WHERE company_users.company_id = ? AND company_users.role = 'owner'`,
    )
    .bind(companyId)
    .first();
}

export async function markOwnerEmailVerified(db, companyId, actorEmail, note) {
  const owner = await ownerForCompany(db, companyId);
  if (!owner) throw httpError("That business was not found.", 404, "company_missing");
  const now = new Date().toISOString();
  const statements = [
    db.prepare(
      "INSERT INTO verification_events (id, company_id, actor_email, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), companyId, actorEmail, "mark_verified", blank(note) || "Marked verified by platform admin", now),
  ];
  if (!owner.email_verified_at) {
    statements.unshift(db.prepare("UPDATE company_users SET email_verified_at = ? WHERE id = ?").bind(now, owner.id));
  }
  await db.batch(statements);
  return owner;
}

export async function reviewCompany(db, companyId, action, actorEmail, note) {
  const company = await db.prepare("SELECT id, status, paid_at, contact_email, name FROM companies WHERE id = ?").bind(companyId).first();
  if (!company) throw httpError("That business was not found.", 404, "company_missing");
  const allowed = { approve: "active", reject: "rejected", request: "needs_documents", suspend: "suspended", reactivate: "active" };
  const status = allowed[action];
  if (!status) throw httpError("Choose a review action.", 400, "review_action");
  if (action === "approve" || action === "reactivate") {
    const owner = await db.prepare("SELECT email_verified_at, email FROM company_users WHERE company_id = ? AND role = 'owner'").bind(companyId).first();
    if (!owner?.email_verified_at) {
      throw httpError("Owner email is not verified. Resend the link or mark it verified first, then approve.", 409, "email_unverified");
    }
    const complimentary = isComplimentaryEmail(owner?.email) || isComplimentaryEmail(company.contact_email) || /^red face\b/i.test(String(company.name || ""));
    if (!company.paid_at && !complimentary) {
      throw httpError(`Setup payment is outstanding (${PRICING.setupZar} / ${PRICING.setupUsd}). Unlock stays closed until Paystack clears.`, 409, "setup_unpaid");
    }
  }
  const now = new Date().toISOString();
  const statements = [
    db.prepare("UPDATE companies SET status = ?, review_note = ? WHERE id = ?").bind(status, blank(note), companyId),
    db.prepare(
      "INSERT INTO verification_events (id, company_id, actor_email, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), companyId, actorEmail, action, blank(note), now),
  ];
  if (status === "active") {
    statements.push(db.prepare("UPDATE company_users SET activated_at = COALESCE(activated_at, ?) WHERE company_id = ? AND role = 'owner'").bind(now, companyId));
  }
  await db.batch(statements);
}

function cleanEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

function required(value, message) {
  const clean = String(value ?? "").trim();
  if (!clean) throw httpError(message, 400, "missing_field");
  return clean.slice(0, 160);
}

function blank(value) {
  const clean = String(value ?? "").trim();
  return clean ? clean.slice(0, 200) : null;
}
