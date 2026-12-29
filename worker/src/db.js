import { classifyFace, punchCooldownActive, suggestedAction } from "./clock.js";
import { lookupKey, verifyFaceTicket, verifySecret } from "./crypto.js";
import { companyFaceIndexComplete, loadActiveFaceTemplates, queryFaceCandidates } from "./face-index.js";
import { clockDualWriteStatements, soleOpenJobId } from "./ops.js";
import { evaluatePermission, getPresence, recordZoneEnter, recordZoneExit } from "./access.js";

export async function kioskSnapshot(db, code) {
  const station = await db
    .prepare(
      `SELECT stations.id, stations.name AS station_name, stations.status, stations.public_code,
              stations.location, stations.methods, stations.zone_id,
              companies.id AS company_id, companies.name AS company_name, companies.timezone
       FROM stations
       JOIN companies ON companies.id = stations.company_id
       WHERE stations.public_code = ? AND stations.status = 'online' AND companies.status = 'active'`,
    )
    .bind(code)
    .first();
  if (!station) return null;
  return {
    station: {
      id: station.id,
      name: station.station_name,
      status: station.status,
      code: station.public_code,
      location: station.location,
      methods: String(station.methods ?? "nfc,qr,pin").split(","),
      companyId: station.company_id,
      businessName: station.company_name,
      timezone: station.timezone,
      zoneId: station.zone_id || null,
    },
  };
}

export async function latestEvent(db, employeeId, companyId) {
  return db
    .prepare(
      `SELECT id, event_type, occurred_at, method
       FROM attendance_events
       WHERE employee_id = ? AND company_id = ?
       ORDER BY occurred_at DESC, id DESC
       LIMIT 1`,
    )
    .bind(employeeId, companyId)
    .first();
}

function presentedToken(value) {
  const text = String(value ?? "").trim();
  const match = text.match(/\/t\/([A-Za-z0-9_-]+)/);
  return match?.[1] || text;
}

function stationAllows(station, method) {
  const allowed = String(station.methods ?? "nfc,qr,pin").split(",");
  if (!allowed.includes(method)) {
    throw httpError("This station does not accept that method.", 403, "method_disabled");
  }
}

export async function resolveEmployee(db, { method, stationId, employeeId, employeeNumber, pin, cardUid, token, descriptor, faceTicket }, sessionSecret = "", faceIndex = null) {
  const station = await db
    .prepare(
      `SELECT stations.id, stations.company_id, stations.methods, stations.zone_id, stations.site_id, companies.timezone, companies.name AS company_name
       FROM stations
       JOIN companies ON companies.id = stations.company_id
       WHERE stations.id = ? AND stations.status = 'online' AND companies.status = 'active'`,
    )
    .bind(stationId)
    .first();
  if (!station) {
    throw httpError("This clocking station is offline.", 404, "station_offline");
  }
  stationAllows(station, method);

  if (method === "pin") {
    const number = String(employeeNumber ?? "").trim().toUpperCase();
    const employee = number
      ? await db.prepare("SELECT * FROM employees WHERE company_id = ? AND upper(employee_number) = ? AND status = 'active'").bind(station.company_id, number).first()
      : await activeEmployee(db, employeeId, station.company_id);
    if (!employee) throw httpError("That employee number is not registered.", 404, "employee_missing");
    if ((employee.kind || "employee") === "visitor") {
      throw httpError("Visitors use a QR pass at an access station, not a PIN punch.", 403, "visitor_pin_blocked");
    }
    const pins = await db.prepare("SELECT secret_hash FROM credentials WHERE company_id = ? AND employee_id = ? AND method = 'pin' AND status = 'active' AND (expires_at IS NULL OR expires_at >= ?)").bind(station.company_id, employee.id, new Date().toISOString()).all();
    let matched = false;
    for (const credential of pins.results ?? []) {
      if (await verifySecret(pin ?? "", credential.secret_hash)) matched = true;
    }
    if (!matched && !(await verifySecret(pin ?? "", employee.pin_hash))) {
      throw httpError("That PIN is not correct.", 401, "pin_rejected");
    }
    return { employee, station };
  }

  if (method === "nfc" || method === "qr") {
    const secret = presentedToken(token || cardUid);
    const nowIso = new Date().toISOString();
    const credential = await db
      .prepare(
        `SELECT employees.*, credentials.expires_at AS credential_expires_at, credentials.label AS credential_label
         FROM credentials
         JOIN employees ON employees.id = credentials.employee_id AND employees.company_id = credentials.company_id
         WHERE credentials.company_id = ? AND credentials.method = ? AND credentials.lookup = ? AND credentials.status = 'active' AND employees.status = 'active'
           AND (credentials.expires_at IS NULL OR credentials.expires_at >= ?)`,
      )
      .bind(station.company_id, method, await lookupKey(secret), nowIso)
      .first();
    if (credential) return { employee: credential, station };
    if (method === "nfc") {
      const employee = await db
        .prepare("SELECT * FROM employees WHERE company_id = ? AND status = 'active' AND nfc_lookup = ?")
        .bind(station.company_id, await lookupKey(cardUid ?? secret))
        .first();
      if (employee && (await verifySecret(cardUid ?? secret, employee.nfc_hash))) return { employee, station };
    }
    throw httpError(method === "nfc" ? "This card is not registered." : "This QR code is not registered.", 401, "credential_rejected");
  }

  if (method === "face") {
    if (faceTicket) {
      const claims = await verifyFaceTicket(sessionSecret, faceTicket);
      if (!claims || claims.stationId !== station.id || claims.companyId !== station.company_id) {
        throw httpError("Face verification expired. Look at the camera again.", 401, "face_ticket_rejected");
      }
      return {
        employee: await activeEmployee(db, claims.employeeId, station.company_id),
        station,
        faceMatch: { reusedTicket: true, distance: claims.distance ?? null },
      };
    }
    const started = Date.now();
    let source = "d1_center";
    let templates = null;
    const companyTemplates = async () => {
      const rows = await loadActiveFaceTemplates(db, { companyId: station.company_id });
      return rows.map((row) => ({ employeeId: row.employeeId, descriptor: row.descriptor }));
    };
    try {
      const complete = faceIndex ? await companyFaceIndexComplete(db, station.company_id) : false;
      if (complete) {
        const indexed = await queryFaceCandidates(faceIndex, { companyId: station.company_id, descriptor });
        let employeeIds = [...(indexed?.employeeIds ?? [])];
        if (!employeeIds.length && indexed?.templateIds?.length) {
          const fromTemplates = await loadActiveFaceTemplates(db, { companyId: station.company_id, templateIds: indexed.templateIds });
          employeeIds = [...new Set(fromTemplates.map((row) => row.employeeId))];
        }
        if (employeeIds.length) {
          const shortlist = await loadActiveFaceTemplates(db, { companyId: station.company_id, employeeIds });
          const candidateTemplates = shortlist.map((row) => ({ employeeId: row.employeeId, descriptor: row.descriptor }));
          if (candidateTemplates.length) {
            const shortlistVerdict = classifyFace(descriptor, candidateTemplates);
            const companyEmployeeIds = [...new Set((await loadActiveFaceTemplates(db, { companyId: station.company_id })).map((row) => row.employeeId))];
            const covered = companyEmployeeIds.every((employeeId) => employeeIds.includes(employeeId));
            if (shortlistVerdict.status === "match" && covered) {
              templates = candidateTemplates;
              source = "vectorize";
            } else if (shortlistVerdict.status === "match") {
              const confirmed = classifyFace(descriptor, await companyTemplates());
              if (confirmed.status === "match" && confirmed.employeeId === shortlistVerdict.employeeId) {
                templates = candidateTemplates;
                source = "vectorize";
              } else {
                templates = await companyTemplates();
                source = "d1_confirm";
              }
            }
          }
        }
      } else if (faceIndex) {
        console.log(JSON.stringify({ event: "face_index_incomplete", companyId: station.company_id }));
      }
    } catch (error) {
      console.log(JSON.stringify({ event: "face_index_query_failed", error: String(error?.message || error) }));
    }
    if (!templates) {
      const centered = await db.prepare(
        "SELECT employee_id, descriptor FROM face_templates WHERE company_id = ? AND status = 'active' AND pose = 'center'",
      ).bind(station.company_id).all();
      templates = (centered.results ?? []).map((row) => ({ employeeId: row.employee_id, descriptor: JSON.parse(row.descriptor) }));
      if (!templates.length) {
        templates = await companyTemplates();
        source = "d1_full";
      }
    }
    const verdict = classifyFace(descriptor, templates);
    const matchMs = Date.now() - started;
    console.log(JSON.stringify({
      event: "face_match",
      companyId: station.company_id,
      stationId: station.id,
      gallery: templates.length,
      source,
      status: verdict.status,
      matchMs,
    }));
    if (verdict.status === "low_confidence") throw httpError("Try again. Look straight at the camera.", 401, "face_low_confidence");
    if (verdict.status !== "match") throw httpError("Face not recognised.", 401, "face_rejected");
    return {
      employee: await activeEmployee(db, verdict.employeeId, station.company_id),
      station,
      faceMatch: { reusedTicket: false, distance: verdict.distance, matchMs, gallery: templates.length, source },
    };
  }

  throw httpError("Choose NFC, QR, face, or PIN.", 400, "method_rejected");
}

async function activeEmployee(db, employeeId, companyId) {
  const employee = await db
    .prepare("SELECT * FROM employees WHERE id = ? AND company_id = ?")
    .bind(employeeId, companyId)
    .first();
  if (!employee || employee.status !== "active") {
    throw httpError("Choose a registered employee.", 404, "employee_missing");
  }
  return employee;
}

export async function openChallenge(db, { token, employeeId, stationId, expiresAt }) {
  const station = await db.prepare("SELECT company_id FROM stations WHERE id = ?").bind(stationId).first();
  if (!station) throw httpError("This clocking station is not registered.", 404, "station_missing");
  await activeEmployee(db, employeeId, station.company_id);
  await db
    .prepare(
      `INSERT INTO qr_challenges (token, employee_id, station_id, company_id, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(token, employeeId, stationId, station.company_id, expiresAt)
    .run();
}

export async function challengeStatus(db, token) {
  return db.prepare("SELECT token, employee_id, station_id, company_id, expires_at, confirmed_at, consumed_at FROM qr_challenges WHERE token = ?").bind(token).first();
}

export async function confirmChallenge(db, token) {
  const challenge = await challengeStatus(db, token);
  if (!challenge) return { ok: false, reason: "missing" };
  if (challenge.consumed_at) return { ok: false, reason: "used" };
  if (Date.parse(challenge.expires_at) <= Date.now()) return { ok: false, reason: "expired" };
  if (!challenge.confirmed_at) {
    await db.prepare("UPDATE qr_challenges SET confirmed_at = ? WHERE token = ?").bind(new Date().toISOString(), token).run();
  }
  const employee = await db.prepare("SELECT first_name, last_name, role_title FROM employees WHERE id = ?").bind(challenge.employee_id).first();
  const station = await db
    .prepare(
      `SELECT companies.name AS business_name
       FROM stations JOIN companies ON companies.id = stations.company_id
       WHERE stations.id = ?`,
    )
    .bind(challenge.station_id)
    .first();
  return { ok: true, employee, businessName: station?.business_name ?? "" };
}

function normalizeGps(gps) {
  if (!gps || typeof gps !== "object") return null;
  const latitude = Number(gps.latitude ?? gps.lat);
  const longitude = Number(gps.longitude ?? gps.lng ?? gps.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const accuracy = Number(gps.accuracy_m ?? gps.accuracy);
  return {
    latitude,
    longitude,
    accuracy_m: Number.isFinite(accuracy) ? accuracy : null,
  };
}

export async function recordAttendance(db, { employee, station, method, action, clientEventId, token, now, gps }) {
  if (clientEventId) {
    const existing = await db
      .prepare("SELECT id, event_type, method, occurred_at, work_date FROM attendance_events WHERE client_event_id = ?")
      .bind(clientEventId)
      .first();
    if (existing) return existing;
  }

  const latest = await latestEvent(db, employee.id, station.company_id);
  const expected = suggestedAction(latest?.event_type ?? null);
  if (action !== expected) {
    const conflict = httpError(
      expected === "CLOCK_OUT" ? "You are already clocked in." : "You are already clocked out.",
      409,
      "action_conflict",
    );
    conflict.attendanceEventId = latest?.id || null;
    conflict.eventType = latest?.event_type || null;
    throw conflict;
  }
  if (punchCooldownActive(latest?.occurred_at)) {
    throw httpError("Attendance already recorded. Step away, then clock again when you leave.", 409, "punch_cooldown");
  }

  const id = crypto.randomUUID();
  const assignmentId = await soleOpenJobId(db, station.company_id, employee.id);
  const location = normalizeGps(gps);
  const statements = [
    db
      .prepare(
        `INSERT INTO attendance_events
         (id, employee_id, business_id, company_id, station_id, event_type, method, occurred_at, work_date, client_event_id, latitude, longitude, accuracy_m)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        employee.id,
        station.company_id,
        station.company_id,
        station.id,
        action,
        method,
        now.iso,
        now.workDate,
        clientEventId ?? null,
        location?.latitude ?? null,
        location?.longitude ?? null,
        location?.accuracy_m ?? null,
      ),
    ...clockDualWriteStatements(db, {
      companyId: station.company_id,
      employeeId: employee.id,
      assignmentId,
      stationId: station.id,
      attendanceEventId: id,
      action,
      method,
      occurredAt: now.iso,
    }),
  ];
  if (token) {
    statements.push(
      db.prepare("UPDATE qr_challenges SET consumed_at = ? WHERE token = ? AND consumed_at IS NULL").bind(now.iso, token),
    );
  }
  await db.batch(statements);
  return {
    id,
    event_type: action,
    method,
    occurred_at: now.iso,
    work_date: now.workDate,
    assignment_id: assignmentId,
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    accuracy_m: location?.accuracy_m ?? null,
  };
}

/** Visitor access at a zoned station: enter or exit (no attendance punch). */
export async function recordAccessEnter(db, { employee, station, method, action = "ZONE_ENTER" }) {
  const kind = employee.kind || "employee";
  if (kind !== "visitor") {
    throw httpError("Only visitors use zone access on this path.", 400, "not_visitor");
  }
  if (!station.zone_id) {
    throw httpError("This station is not linked to an access zone.", 403, "zone_missing");
  }
  const at = new Date().toISOString();
  const inside = await getPresence(db, station.company_id, station.zone_id, employee.id);
  const wantsExit = action === "ZONE_EXIT" || (action !== "ZONE_ENTER" && inside);

  if (wantsExit) {
    // Allow exit if currently inside even when the visit window has ended.
    if (!inside) {
      throw httpError("Not currently inside this zone. Scan to enter first.", 409, "not_inside");
    }
    const recorded = await recordZoneExit(db, {
      companyId: station.company_id,
      subjectId: employee.id,
      stationId: station.id,
      zoneId: station.zone_id,
      method,
      occurredAt: at,
    });
    return { ...recorded, zone_id: station.zone_id, permission: { allow: true, reason: "presence_exit" } };
  }

  const permission = await evaluatePermission(db, {
    companyId: station.company_id,
    subjectId: employee.id,
    zoneId: station.zone_id,
    actionKind: "zone_enter",
    at,
  });
  if (!permission.allow) {
    throw httpError("This visitor is not permitted in that zone right now.", 403, "permission_denied");
  }
  const recorded = await recordZoneEnter(db, {
    companyId: station.company_id,
    subjectId: employee.id,
    stationId: station.id,
    zoneId: station.zone_id,
    method,
    permissionSnapshot: permission.snapshot,
    occurredAt: at,
  });
  return { ...recorded, zone_id: station.zone_id, permission };
}

export function httpError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}
