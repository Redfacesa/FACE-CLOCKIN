import { lookupKey, randomToken } from "./crypto.js";

function httpError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function auditStatement(db, {
  companyId,
  actorUserId = null,
  actorSubjectId = null,
  subjectId = null,
  entityType,
  entityId,
  eventName,
  method = null,
  correlationId = null,
  payload = null,
  createdAt,
}) {
  return db
    .prepare(
      `INSERT INTO audit_events
       (id, company_id, actor_user_id, actor_subject_id, subject_id, entity_type, entity_id, event_name, method, correlation_id, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      crypto.randomUUID(),
      companyId,
      actorUserId,
      actorSubjectId,
      subjectId,
      entityType,
      entityId,
      eventName,
      method,
      correlationId,
      payload ? JSON.stringify(payload) : null,
      createdAt,
    );
}

/** who + where + when + what */
export async function evaluatePermission(db, { companyId, subjectId, zoneId = null, actionKind, at = new Date().toISOString() }) {
  const subject = await db
    .prepare("SELECT id, kind, status FROM employees WHERE id = ? AND company_id = ?")
    .bind(subjectId, companyId)
    .first();
  if (!subject || subject.status !== "active") {
    return { allow: false, reason: "subject_inactive", snapshot: { companyId, subjectId, zoneId, actionKind, at } };
  }
  const kind = subject.kind || "employee";

  if ((actionKind === "clock_in" || actionKind === "clock_out") && kind === "employee") {
    return {
      allow: true,
      reason: "workforce_default",
      snapshot: { companyId, subjectId, zoneId, actionKind, at, kind, source: "workforce_default" },
    };
  }

  if (actionKind === "handover" && (kind === "employee" || kind === "contractor")) {
    const explicit = await matchingPermission(db, { companyId, subjectId, zoneId: null, actionKind, at });
    if (explicit) {
      return { allow: true, reason: "permission_row", snapshot: { companyId, subjectId, zoneId, actionKind, at, kind, permissionId: explicit.id } };
    }
    return {
      allow: true,
      reason: "workforce_custody_default",
      snapshot: { companyId, subjectId, zoneId, actionKind, at, kind, source: "workforce_custody_default" },
    };
  }

  const row = await matchingPermission(db, { companyId, subjectId, zoneId, actionKind, at });
  if (!row) {
    return {
      allow: false,
      reason: kind === "visitor" ? "visitor_permission_required" : "permission_missing",
      snapshot: { companyId, subjectId, zoneId, actionKind, at, kind },
    };
  }
  return {
    allow: true,
    reason: "permission_row",
    snapshot: { companyId, subjectId, zoneId, actionKind, at, kind, permissionId: row.id, windowStart: row.window_start, windowEnd: row.window_end },
  };
}

async function matchingPermission(db, { companyId, subjectId, zoneId, actionKind, at }) {
  const rows = await db
    .prepare(
      `SELECT id, zone_id, window_start, window_end
       FROM permissions
       WHERE company_id = ? AND subject_id = ? AND action_kind = ? AND status = 'active'
         AND (zone_id IS NULL OR zone_id = ?)`,
    )
    .bind(companyId, subjectId, actionKind, zoneId)
    .all();
  for (const row of rows.results ?? []) {
    if (row.window_start && at < row.window_start) continue;
    if (row.window_end && at > row.window_end) continue;
    return row;
  }
  return null;
}

export async function listSites(db, companyId) {
  const rows = await db.prepare("SELECT id, name, status, created_at FROM sites WHERE company_id = ? ORDER BY name").bind(companyId).all();
  return rows.results ?? [];
}

export async function ensureMainSite(db, companyId) {
  const existing = await db.prepare("SELECT id, name FROM sites WHERE company_id = ? ORDER BY created_at LIMIT 1").bind(companyId).first();
  if (existing) return existing;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare(
    "INSERT INTO sites (id, company_id, name, status, created_at, updated_at) VALUES (?, ?, 'Main site', 'active', ?, ?)",
  ).bind(id, companyId, now, now).run();
  return { id, name: "Main site" };
}

export async function createSite(db, companyId, name) {
  const cleaned = String(name || "").trim();
  if (!cleaned) throw httpError("Enter a site name.", 400, "site_name");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare(
    "INSERT INTO sites (id, company_id, name, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)",
  ).bind(id, companyId, cleaned, now, now).run();
  return id;
}

export async function listZones(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT zones.*, sites.name AS site_name
       FROM zones
       JOIN sites ON sites.id = zones.site_id AND sites.company_id = zones.company_id
       WHERE zones.company_id = ?
       ORDER BY sites.name, zones.name`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function createZone(db, companyId, { siteId, name, code = "" }) {
  const cleaned = String(name || "").trim();
  if (!cleaned) throw httpError("Enter a zone name.", 400, "zone_name");
  let site = siteId
    ? await db.prepare("SELECT id FROM sites WHERE id = ? AND company_id = ?").bind(siteId, companyId).first()
    : null;
  if (!site) site = await ensureMainSite(db, companyId);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO zones (id, company_id, site_id, name, code, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
  ).bind(id, companyId, site.id, cleaned, String(code || "").trim() || null, now, now).run();
  return id;
}

export async function setStationZone(db, companyId, stationId, zoneId) {
  const station = await db.prepare("SELECT id FROM stations WHERE id = ? AND company_id = ?").bind(stationId, companyId).first();
  if (!station) throw httpError("That station was not found.", 404, "station_missing");
  let siteId = null;
  if (zoneId) {
    const zone = await db
      .prepare("SELECT id, site_id FROM zones WHERE id = ? AND company_id = ? AND status = 'active'")
      .bind(zoneId, companyId)
      .first();
    if (!zone) throw httpError("That zone was not found.", 404, "zone_missing");
    siteId = zone.site_id;
  } else {
    const existing = await db
      .prepare("SELECT site_id FROM stations WHERE id = ? AND company_id = ?")
      .bind(stationId, companyId)
      .first();
    siteId = existing?.site_id || (await ensureMainSite(db, companyId)).id;
  }
  await db
    .prepare("UPDATE stations SET zone_id = ?, site_id = ? WHERE id = ? AND company_id = ?")
    .bind(zoneId || null, siteId, stationId, companyId)
    .run();
}

export async function setStationSite(db, companyId, stationId, siteId) {
  const station = await db.prepare("SELECT id, zone_id FROM stations WHERE id = ? AND company_id = ?").bind(stationId, companyId).first();
  if (!station) throw httpError("That station was not found.", 404, "station_missing");
  const site = await db.prepare("SELECT id FROM sites WHERE id = ? AND company_id = ? AND status = 'active'").bind(siteId, companyId).first();
  if (!site) throw httpError("That site was not found.", 404, "site_missing");
  if (station.zone_id) {
    const zone = await db
      .prepare("SELECT site_id FROM zones WHERE id = ? AND company_id = ?")
      .bind(station.zone_id, companyId)
      .first();
    if (zone && zone.site_id !== siteId) {
      throw httpError("Clear the station zone before moving it to another site.", 400, "zone_site_mismatch");
    }
  }
  await db.prepare("UPDATE stations SET site_id = ? WHERE id = ? AND company_id = ?").bind(siteId, stationId, companyId).run();
}

export async function listVisitors(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT employees.id, employees.employee_number, employees.first_name, employees.last_name, employees.role_title, employees.status, employees.created_at,
              (SELECT COUNT(*) FROM credentials WHERE credentials.employee_id = employees.id AND credentials.status = 'active') AS active_credentials
       FROM employees
       WHERE employees.company_id = ? AND employees.kind = 'visitor'
       ORDER BY employees.created_at DESC
       LIMIT 100`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function nextVisitorNumber(db, companyId) {
  const rows = await db.prepare("SELECT employee_number FROM employees WHERE company_id = ? AND kind = 'visitor'").bind(companyId).all();
  let max = 0;
  for (const row of rows.results ?? []) {
    const match = /^VIS-(\d+)$/i.exec(String(row.employee_number ?? ""));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `VIS-${String(max + 1).padStart(3, "0")}`;
}

export async function createVisitor(db, companyId, { firstName, lastName, hostNote = "", actorUserId = null }) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim() || "Visitor";
  if (!first) throw httpError("Enter the visitor's first name.", 400, "name_required");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const number = await nextVisitorNumber(db, companyId);
  await db.batch([
    db
      .prepare(
        `INSERT INTO employees
         (id, business_id, company_id, employee_number, first_name, last_name, role_title, status, kind, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 'visitor', ?)`,
      )
      .bind(id, companyId, companyId, number, first, last, String(hostNote || "").trim() || "Visitor", now),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: id,
      entityType: "subject",
      entityId: id,
      eventName: "subject.created",
      method: "admin-session",
      correlationId: crypto.randomUUID(),
      payload: { kind: "visitor", number },
      createdAt: now,
    }),
  ]);
  return id;
}

export async function grantZonePermission(db, {
  companyId,
  subjectId,
  zoneId,
  actionKind = "zone_enter",
  windowStart = null,
  windowEnd = null,
  actorUserId = null,
}) {
  const subject = await db.prepare("SELECT id FROM employees WHERE id = ? AND company_id = ?").bind(subjectId, companyId).first();
  if (!subject) throw httpError("That person was not found.", 404, "subject_missing");
  const zone = await db.prepare("SELECT id FROM zones WHERE id = ? AND company_id = ?").bind(zoneId, companyId).first();
  if (!zone) throw httpError("That zone was not found.", 404, "zone_missing");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `INSERT INTO permissions
         (id, company_id, subject_id, zone_id, action_kind, window_start, window_end, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      )
      .bind(id, companyId, subjectId, zoneId, actionKind, windowStart || null, windowEnd || null, now),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId,
      entityType: "permission",
      entityId: id,
      eventName: "permission.changed",
      method: "admin-session",
      correlationId: crypto.randomUUID(),
      payload: { actionKind, zoneId, windowStart, windowEnd },
      createdAt: now,
    }),
  ]);
  return id;
}

export async function revokePermission(db, companyId, permissionId, actorUserId = null) {
  const row = await db.prepare("SELECT id, subject_id FROM permissions WHERE id = ? AND company_id = ?").bind(permissionId, companyId).first();
  if (!row) throw httpError("That permission was not found.", 404, "permission_missing");
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("UPDATE permissions SET status = 'revoked' WHERE id = ? AND company_id = ?").bind(permissionId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: row.subject_id,
      entityType: "permission",
      entityId: permissionId,
      eventName: "permission.changed",
      method: "admin-session",
      correlationId: crypto.randomUUID(),
      payload: { status: "revoked" },
      createdAt: now,
    }),
  ]);
}

export async function listSubjectPermissions(db, companyId, subjectId) {
  const rows = await db
    .prepare(
      `SELECT permissions.*, zones.name AS zone_name
       FROM permissions
       LEFT JOIN zones ON zones.id = permissions.zone_id AND zones.company_id = permissions.company_id
       WHERE permissions.company_id = ? AND permissions.subject_id = ?
       ORDER BY permissions.created_at DESC`,
    )
    .bind(companyId, subjectId)
    .all();
  return rows.results ?? [];
}

export async function issueVisitorQr(db, companyId, subjectId, { expiresAt, label = "Visitor pass", actorUserId = null }) {
  const subject = await db
    .prepare("SELECT id, kind FROM employees WHERE id = ? AND company_id = ? AND status = 'active'")
    .bind(subjectId, companyId)
    .first();
  if (!subject || subject.kind !== "visitor") throw httpError("Choose a visitor.", 404, "visitor_missing");
  if (!expiresAt) throw httpError("Set an expiry for the visitor pass.", 400, "expires_required");
  const now = new Date().toISOString();
  const token = randomToken();
  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare("UPDATE credentials SET status = 'revoked', revoked_at = ? WHERE company_id = ? AND employee_id = ? AND method = 'qr' AND status = 'active'")
      .bind(now, companyId, subjectId),
    db
      .prepare(
        `INSERT INTO credentials
         (id, company_id, employee_id, method, lookup, status, issued_at, expires_at, label)
         VALUES (?, ?, ?, 'qr', ?, 'active', ?, ?, ?)`,
      )
      .bind(id, companyId, subjectId, await lookupKey(token), now, expiresAt, String(label || "Visitor pass").slice(0, 80)),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId,
      entityType: "credential",
      entityId: id,
      eventName: "credential.issued",
      method: "admin-session",
      correlationId: crypto.randomUUID(),
      payload: { method: "qr", expiresAt },
      createdAt: now,
    }),
  ]);
  return { id, token, expiresAt };
}

export async function recordZoneEnter(db, {
  companyId,
  subjectId,
  stationId,
  zoneId,
  method,
  permissionSnapshot,
  occurredAt = new Date().toISOString(),
}) {
  const actionId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `INSERT INTO actions
         (id, company_id, assignment_id, subject_id, kind, method, station_id, attendance_event_id, occurred_at, result, permission_snapshot_json, created_at)
         VALUES (?, ?, NULL, ?, 'zone_enter', ?, ?, NULL, ?, 'accepted', ?, ?)`,
      )
      .bind(actionId, companyId, subjectId, method, stationId, occurredAt, JSON.stringify(permissionSnapshot || {}), occurredAt),
    auditStatement(db, {
      companyId,
      actorSubjectId: subjectId,
      subjectId,
      entityType: "action",
      entityId: actionId,
      eventName: "action.accepted",
      method,
      correlationId,
      payload: { kind: "zone_enter", zoneId, stationId },
      createdAt: occurredAt,
    }),
  ]);
  return { id: actionId, kind: "zone_enter", occurred_at: occurredAt };
}

export async function recentZoneEnters(db, companyId, limit = 40) {
  const rows = await db
    .prepare(
      `SELECT actions.id, actions.occurred_at, actions.method, actions.station_id, actions.permission_snapshot_json,
              employees.first_name, employees.last_name, employees.employee_number, employees.kind,
              stations.name AS station_name, zones.name AS zone_name
       FROM actions
       JOIN employees ON employees.id = actions.subject_id AND employees.company_id = actions.company_id
       LEFT JOIN stations ON stations.id = actions.station_id AND stations.company_id = actions.company_id
       LEFT JOIN zones ON zones.id = stations.zone_id AND zones.company_id = stations.company_id
       WHERE actions.company_id = ? AND actions.kind = 'zone_enter'
       ORDER BY actions.occurred_at DESC
       LIMIT ?`,
    )
    .bind(companyId, limit)
    .all();
  return rows.results ?? [];
}

export async function listAssets(db, companyId) {
  const rows = await db
    .prepare(
      `SELECT assets.*,
              asset_custody.subject_id AS holder_id,
              asset_custody.held_since,
              asset_custody.assignment_id,
              employees.first_name AS holder_first_name,
              employees.last_name AS holder_last_name
       FROM assets
       LEFT JOIN asset_custody ON asset_custody.asset_id = assets.id
       LEFT JOIN employees ON employees.id = asset_custody.subject_id AND employees.company_id = assets.company_id
       WHERE assets.company_id = ?
       ORDER BY assets.name
       LIMIT 200`,
    )
    .bind(companyId)
    .all();
  return rows.results ?? [];
}

export async function createAsset(db, companyId, { name, tag = "", actorUserId = null }) {
  const cleaned = String(name || "").trim();
  if (!cleaned) throw httpError("Enter an asset name.", 400, "asset_name");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare("INSERT INTO assets (id, company_id, name, tag, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'in_store', ?, ?)")
      .bind(id, companyId, cleaned, String(tag || "").trim() || null, now, now),
    auditStatement(db, {
      companyId,
      actorUserId,
      entityType: "asset",
      entityId: id,
      eventName: "asset.created",
      method: "admin-session",
      correlationId: crypto.randomUUID(),
      payload: { name: cleaned, tag: String(tag || "").trim() || null },
      createdAt: now,
    }),
  ]);
  return id;
}

export async function checkoutAsset(db, {
  companyId,
  assetId,
  subjectId,
  actorUserId = null,
  method = "admin-session",
}) {
  const asset = await db.prepare("SELECT * FROM assets WHERE id = ? AND company_id = ?").bind(assetId, companyId).first();
  if (!asset) throw httpError("That asset was not found.", 404, "asset_missing");
  if (asset.status === "retired") throw httpError("That asset is retired.", 409, "asset_retired");
  if (asset.status === "in_custody") throw httpError("That asset is already checked out.", 409, "asset_held");
  const subject = await db.prepare("SELECT id, first_name, last_name, kind FROM employees WHERE id = ? AND company_id = ? AND status = 'active'").bind(subjectId, companyId).first();
  if (!subject) throw httpError("Choose who will hold the asset.", 404, "subject_missing");
  const permission = await evaluatePermission(db, { companyId, subjectId, actionKind: "handover" });
  if (!permission.allow) throw httpError("That person may not take custody.", 403, "permission_denied");

  const now = new Date().toISOString();
  const assignmentId = crypto.randomUUID();
  const actionId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  const title = `Custody · ${asset.name}`;
  await db.batch([
    db
      .prepare(
        `INSERT INTO assignments
         (id, company_id, subject_id, type, reference, title, status, metadata_json, created_at, updated_at)
         VALUES (?, ?, ?, 'custody', ?, ?, 'in_progress', ?, ?, ?)`,
      )
      .bind(assignmentId, companyId, subjectId, asset.tag || asset.id.slice(0, 8), title, JSON.stringify({ assetId }), now, now),
    db
      .prepare(
        `INSERT INTO actions
         (id, company_id, assignment_id, subject_id, kind, method, station_id, attendance_event_id, occurred_at, result, permission_snapshot_json, created_at)
         VALUES (?, ?, ?, ?, 'handover', ?, NULL, NULL, ?, 'accepted', ?, ?)`,
      )
      .bind(actionId, companyId, assignmentId, subjectId, method, now, JSON.stringify({ ...permission.snapshot, direction: "out", assetId }), now),
    db.prepare("UPDATE assets SET status = 'in_custody', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assetId, companyId),
    db
      .prepare("INSERT INTO asset_custody (asset_id, company_id, subject_id, assignment_id, held_since) VALUES (?, ?, ?, ?, ?)")
      .bind(assetId, companyId, subjectId, assignmentId, now),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId,
      entityType: "action",
      entityId: actionId,
      eventName: "action.accepted",
      method,
      correlationId,
      payload: { kind: "handover", direction: "out", assetId, assignmentId },
      createdAt: now,
    }),
  ]);
  return { assignmentId, actionId };
}

export async function returnAsset(db, {
  companyId,
  assetId,
  actorUserId = null,
  method = "admin-session",
  note = "",
}) {
  const asset = await db.prepare("SELECT * FROM assets WHERE id = ? AND company_id = ?").bind(assetId, companyId).first();
  if (!asset) throw httpError("That asset was not found.", 404, "asset_missing");
  const custody = await db.prepare("SELECT * FROM asset_custody WHERE asset_id = ? AND company_id = ?").bind(assetId, companyId).first();
  if (!custody) throw httpError("That asset is not checked out.", 409, "asset_free");
  const now = new Date().toISOString();
  const actionId = crypto.randomUUID();
  const approvalId = crypto.randomUUID();
  const outcomeId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  const assignmentId = custody.assignment_id;
  await db.batch([
    db
      .prepare(
        `INSERT INTO actions
         (id, company_id, assignment_id, subject_id, kind, method, station_id, attendance_event_id, occurred_at, result, permission_snapshot_json, created_at)
         VALUES (?, ?, ?, ?, 'handover', ?, NULL, NULL, ?, 'accepted', ?, ?)`,
      )
      .bind(
        actionId,
        companyId,
        assignmentId,
        custody.subject_id,
        method,
        now,
        JSON.stringify({ direction: "in", assetId, note: String(note || "").trim() || null }),
        now,
      ),
    db
      .prepare(
        `INSERT INTO approvals
         (id, company_id, assignment_id, action_id, approver_user_id, approver_subject_id, method, decision, decided_at, note)
         VALUES (?, ?, ?, ?, ?, NULL, ?, 'approved', ?, ?)`,
      )
      .bind(approvalId, companyId, assignmentId, actionId, actorUserId, method, now, String(note || "").trim() || "Returned to store"),
    db
      .prepare(
        `INSERT INTO outcomes (id, company_id, assignment_id, action_id, kind, payload_json, recorded_at)
         VALUES (?, ?, ?, ?, 'custody.returned', ?, ?)`,
      )
      .bind(outcomeId, companyId, assignmentId, actionId, JSON.stringify({ assetId, approvalId }), now),
    db.prepare("UPDATE assignments SET status = 'completed', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
    db.prepare("UPDATE assets SET status = 'in_store', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assetId, companyId),
    db.prepare("DELETE FROM asset_custody WHERE asset_id = ? AND company_id = ?").bind(assetId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: custody.subject_id,
      entityType: "outcome",
      entityId: outcomeId,
      eventName: "outcome.recorded",
      method,
      correlationId,
      payload: { kind: "custody.returned", assetId },
      createdAt: now,
    }),
  ]);
  return { assignmentId, outcomeId };
}

export async function assetTrail(db, companyId, assetId) {
  const rows = await db
    .prepare(
      `SELECT actions.id, actions.kind, actions.method, actions.occurred_at, actions.permission_snapshot_json,
              employees.first_name, employees.last_name
       FROM actions
       LEFT JOIN employees ON employees.id = actions.subject_id AND employees.company_id = actions.company_id
       WHERE actions.company_id = ?
         AND actions.kind = 'handover'
         AND actions.permission_snapshot_json LIKE ?
       ORDER BY actions.occurred_at DESC
       LIMIT 40`,
    )
    .bind(companyId, `%"assetId":"${assetId}"%`)
    .all();
  return rows.results ?? [];
}
