import { summariseDay } from "./payroll.js";

const OPEN_JOB_STATUSES = new Set(["draft", "open", "in_progress"]);

function httpError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

export async function listAssignments(db, companyId, { status, siteId } = {}) {
  const clauses = ["assignments.company_id = ?"];
  const binds = [companyId];
  if (status) {
    clauses.push("assignments.status = ?");
    binds.push(status);
  }
  if (siteId) {
    clauses.push("assignments.site_id = ?");
    binds.push(siteId);
  }
  const where = clauses.join(" AND ");
  const order = status
    ? "ORDER BY assignments.updated_at DESC"
    : `ORDER BY CASE assignments.status
         WHEN 'in_progress' THEN 0
         WHEN 'open' THEN 1
         WHEN 'draft' THEN 2
         WHEN 'awaiting_approval' THEN 3
         WHEN 'completed' THEN 4
         ELSE 5 END, assignments.updated_at DESC
       LIMIT 100`;
  const rows = await db
    .prepare(
      `SELECT assignments.*, employees.first_name, employees.last_name, employees.employee_number, sites.name AS site_name
       FROM assignments
       LEFT JOIN employees ON employees.id = assignments.subject_id AND employees.company_id = assignments.company_id
       LEFT JOIN sites ON sites.id = assignments.site_id AND sites.company_id = assignments.company_id
       WHERE ${where}
       ${order}`,
    )
    .bind(...binds)
    .all();
  return rows.results ?? [];
}

export async function getAssignment(db, companyId, assignmentId) {
  return db
    .prepare(
      `SELECT assignments.*, employees.first_name, employees.last_name, employees.employee_number, sites.name AS site_name
       FROM assignments
       LEFT JOIN employees ON employees.id = assignments.subject_id AND employees.company_id = assignments.company_id
       LEFT JOIN sites ON sites.id = assignments.site_id AND sites.company_id = assignments.company_id
       WHERE assignments.company_id = ? AND assignments.id = ?`,
    )
    .bind(companyId, assignmentId)
    .first();
}

export async function createAssignment(db, {
  companyId,
  title,
  reference = "",
  subjectId = null,
  siteId = null,
  actorUserId = null,
  type = "job",
}) {
  const cleaned = String(title || "").trim();
  if (!cleaned) throw httpError("Give the job a title.", 400, "title_required");
  if (subjectId) {
    const employee = await db
      .prepare("SELECT id FROM employees WHERE id = ? AND company_id = ? AND status = 'active'")
      .bind(subjectId, companyId)
      .first();
    if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  }
  let resolvedSiteId = siteId || null;
  if (resolvedSiteId) {
    const site = await db
      .prepare("SELECT id FROM sites WHERE id = ? AND company_id = ? AND status = 'active'")
      .bind(resolvedSiteId, companyId)
      .first();
    if (!site) throw httpError("That site was not found.", 404, "site_missing");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const correlationId = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `INSERT INTO assignments
         (id, company_id, subject_id, type, reference, title, status, site_id, metadata_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', ?, NULL, ?, ?)`,
      )
      .bind(id, companyId, subjectId || null, type, String(reference || "").trim() || null, cleaned, resolvedSiteId, now, now),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId,
      entityType: "assignment",
      entityId: id,
      eventName: "assignment.created",
      method: "admin-session",
      correlationId,
      payload: { title: cleaned, reference: String(reference || "").trim() || null, siteId: resolvedSiteId },
      createdAt: now,
    }),
  ]);
  return getAssignment(db, companyId, id);
}

export async function startAssignment(db, { companyId, assignmentId, actorUserId = null, method = "admin-session" }) {
  const assignment = await requireAssignable(db, companyId, assignmentId);
  if (!assignment.subject_id) throw httpError("Assign an employee before starting this job.", 400, "subject_required");
  if (!OPEN_JOB_STATUSES.has(assignment.status) || assignment.status === "in_progress") {
    if (assignment.status === "in_progress") return assignment;
    throw httpError("This job cannot be started from its current status.", 409, "status_conflict");
  }
  const now = new Date().toISOString();
  const actionId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  await db.batch([
    db.prepare("UPDATE assignments SET status = 'in_progress', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
    actionStatement(db, {
      id: actionId,
      companyId,
      assignmentId,
      subjectId: assignment.subject_id,
      kind: "job_start",
      method,
      occurredAt: now,
      result: "accepted",
      createdAt: now,
    }),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: assignment.subject_id,
      entityType: "action",
      entityId: actionId,
      eventName: "action.accepted",
      method,
      correlationId,
      payload: { kind: "job_start", assignmentId },
      createdAt: now,
    }),
  ]);
  return getAssignment(db, companyId, assignmentId);
}

export async function assignEmployee(db, { companyId, assignmentId, subjectId, actorUserId = null }) {
  const assignment = await requireAssignable(db, companyId, assignmentId);
  if (!["draft", "open"].includes(assignment.status)) {
    throw httpError("Only open jobs can change the assigned employee.", 409, "status_conflict");
  }
  const employee = await db
    .prepare("SELECT id FROM employees WHERE id = ? AND company_id = ? AND status = 'active'")
    .bind(subjectId, companyId)
    .first();
  if (!employee) throw httpError("That employee is not in this company.", 404, "employee_missing");
  const now = new Date().toISOString();
  const correlationId = crypto.randomUUID();
  await db.batch([
    db
      .prepare("UPDATE assignments SET subject_id = ?, status = 'open', updated_at = ? WHERE id = ? AND company_id = ?")
      .bind(subjectId, now, assignmentId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId,
      entityType: "assignment",
      entityId: assignmentId,
      eventName: "assignment.updated",
      method: "admin-session",
      correlationId,
      payload: { subjectId },
      createdAt: now,
    }),
  ]);
  return getAssignment(db, companyId, assignmentId);
}

export async function attachEvidence(db, bucket, {
  companyId,
  assignmentId,
  kind,
  note = "",
  file = null,
  actorUserId = null,
  capturedBy = null,
}) {
  const assignment = await requireAssignable(db, companyId, assignmentId);
  if (["completed", "cancelled"].includes(assignment.status)) {
    throw httpError("Completed jobs cannot take new evidence.", 409, "status_conflict");
  }
  const evidenceKind = kind === "photo" ? "photo" : "note";
  let objectKey = null;
  let payload = null;
  if (evidenceKind === "photo") {
    if (!file || typeof file.arrayBuffer !== "function" || !file.size) {
      throw httpError("Choose a photograph.", 400, "file_missing");
    }
    if (file.size > 5_000_000) throw httpError("Photographs must be 5 MB or smaller.", 400, "file_too_large");
    if (!String(file.type || "").startsWith("image/")) throw httpError("Choose an image.", 400, "file_type");
    const id = crypto.randomUUID();
    objectKey = `companies/${companyId}/assignments/${assignmentId}/evidence/${id}`;
    await bucket.put(objectKey, await file.arrayBuffer(), { httpMetadata: { contentType: file.type || "image/jpeg" } });
    payload = { filename: String(file.name || "photo").slice(0, 180), contentType: file.type || "image/jpeg" };
  } else {
    const text = String(note || "").trim();
    if (!text) throw httpError("Add a note.", 400, "note_required");
    payload = { note: text.slice(0, 4000) };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const correlationId = crypto.randomUUID();
  const nextStatus = assignment.status === "open" ? "in_progress" : assignment.status;
  const statements = [
    db
      .prepare(
        `INSERT INTO evidence
         (id, company_id, action_id, assignment_id, kind, object_key, payload_json, captured_at, captured_by)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, companyId, assignmentId, evidenceKind, objectKey, JSON.stringify(payload), now, capturedBy || actorUserId || assignment.subject_id || null),
    db.prepare("UPDATE assignments SET status = ?, updated_at = ? WHERE id = ? AND company_id = ?").bind(nextStatus, now, assignmentId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: assignment.subject_id,
      entityType: "evidence",
      entityId: id,
      eventName: "evidence.attached",
      method: "admin-session",
      correlationId,
      payload: { kind: evidenceKind, assignmentId },
      createdAt: now,
    }),
  ];
  await db.batch(statements);
  return id;
}

export async function requestApproval(db, { companyId, assignmentId, actorUserId = null }) {
  const assignment = await requireAssignable(db, companyId, assignmentId);
  if (!["open", "in_progress", "awaiting_approval"].includes(assignment.status)) {
    throw httpError("This job is not ready for approval.", 409, "status_conflict");
  }
  const now = new Date().toISOString();
  const correlationId = crypto.randomUUID();
  await db.batch([
    db.prepare("UPDATE assignments SET status = 'awaiting_approval', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: assignment.subject_id,
      entityType: "assignment",
      entityId: assignmentId,
      eventName: "assignment.awaiting_approval",
      method: "admin-session",
      correlationId,
      createdAt: now,
    }),
  ]);
  return getAssignment(db, companyId, assignmentId);
}

export async function decideApproval(db, {
  companyId,
  assignmentId,
  decision,
  note = "",
  actorUserId = null,
  method = "admin-session",
}) {
  const assignment = await requireAssignable(db, companyId, assignmentId);
  if (!["in_progress", "awaiting_approval", "open"].includes(assignment.status)) {
    throw httpError("This job cannot be approved from its current status.", 409, "status_conflict");
  }
  const allowed = new Set(["approved", "rejected", "requested_changes"]);
  if (!allowed.has(decision)) throw httpError("Choose approved, rejected, or requested changes.", 400, "decision_invalid");
  const now = new Date().toISOString();
  const approvalId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  const statements = [
    db
      .prepare(
        `INSERT INTO approvals
         (id, company_id, assignment_id, action_id, approver_user_id, approver_subject_id, method, decision, decided_at, note)
         VALUES (?, ?, ?, NULL, ?, NULL, ?, ?, ?, ?)`,
      )
      .bind(approvalId, companyId, assignmentId, actorUserId, method, decision, now, String(note || "").trim() || null),
    auditStatement(db, {
      companyId,
      actorUserId,
      subjectId: assignment.subject_id,
      entityType: "approval",
      entityId: approvalId,
      eventName: "approval.decided",
      method,
      correlationId,
      payload: { decision, assignmentId },
      createdAt: now,
    }),
  ];
  if (decision === "approved") {
    const outcomeId = crypto.randomUUID();
    statements.push(
      db
        .prepare(
          `INSERT INTO outcomes (id, company_id, assignment_id, action_id, kind, payload_json, recorded_at)
           VALUES (?, ?, ?, NULL, 'assignment.completed', ?, ?)`,
        )
        .bind(outcomeId, companyId, assignmentId, JSON.stringify({ approvalId }), now),
      db.prepare("UPDATE assignments SET status = 'completed', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
      auditStatement(db, {
        companyId,
        actorUserId,
        subjectId: assignment.subject_id,
        entityType: "outcome",
        entityId: outcomeId,
        eventName: "outcome.recorded",
        method,
        correlationId,
        payload: { kind: "assignment.completed", assignmentId },
        createdAt: now,
      }),
    );
  } else if (decision === "rejected") {
    statements.push(
      db.prepare("UPDATE assignments SET status = 'cancelled', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
    );
  } else {
    statements.push(
      db.prepare("UPDATE assignments SET status = 'in_progress', updated_at = ? WHERE id = ? AND company_id = ?").bind(now, assignmentId, companyId),
    );
  }
  await db.batch(statements);
  return getAssignment(db, companyId, assignmentId);
}

export async function listAssignmentTrail(db, companyId, assignmentId) {
  const [actions, evidenceRows, approvals, outcomes] = await db.batch([
    db
      .prepare("SELECT id, kind, method, occurred_at, result, attendance_event_id FROM actions WHERE company_id = ? AND assignment_id = ? ORDER BY occurred_at")
      .bind(companyId, assignmentId),
    db
      .prepare("SELECT id, kind, object_key, payload_json, captured_at, captured_by FROM evidence WHERE company_id = ? AND assignment_id = ? ORDER BY captured_at")
      .bind(companyId, assignmentId),
    db
      .prepare("SELECT id, decision, method, decided_at, note FROM approvals WHERE company_id = ? AND assignment_id = ? ORDER BY decided_at")
      .bind(companyId, assignmentId),
    db
      .prepare("SELECT id, kind, recorded_at, payload_json FROM outcomes WHERE company_id = ? AND assignment_id = ? ORDER BY recorded_at")
      .bind(companyId, assignmentId),
  ]);
  return {
    actions: actions.results ?? [],
    evidence: (evidenceRows.results ?? []).map((row) => ({
      ...row,
      payload: safeJson(row.payload_json),
    })),
    approvals: approvals.results ?? [],
    outcomes: outcomes.results ?? [],
  };
}

/** Sole open/in-progress job for an employee, or null if zero/many. */
export async function soleOpenJobId(db, companyId, employeeId) {
  const rows = await db
    .prepare(
      `SELECT id FROM assignments
       WHERE company_id = ? AND subject_id = ? AND type = 'job' AND status IN ('open', 'in_progress')
       ORDER BY updated_at DESC LIMIT 2`,
    )
    .bind(companyId, employeeId)
    .all();
  const list = rows.results ?? [];
  return list.length === 1 ? list[0].id : null;
}

/** Prepared statements to dual-write a clock punch into actions + audit. */
export function clockDualWriteStatements(db, {
  companyId,
  employeeId,
  assignmentId = null,
  stationId = null,
  attendanceEventId,
  action,
  method,
  occurredAt,
}) {
  const actionId = crypto.randomUUID();
  const correlationId = crypto.randomUUID();
  const kind = action === "CLOCK_OUT" ? "clock_out" : "clock_in";
  return [
    actionStatement(db, {
      id: actionId,
      companyId,
      assignmentId,
      subjectId: employeeId,
      kind,
      method,
      stationId,
      attendanceEventId,
      occurredAt,
      result: "accepted",
      createdAt: occurredAt,
    }),
    auditStatement(db, {
      companyId,
      actorSubjectId: employeeId,
      subjectId: employeeId,
      entityType: "action",
      entityId: actionId,
      eventName: "action.accepted",
      method,
      correlationId,
      payload: { kind, attendanceEventId, assignmentId },
      createdAt: occurredAt,
    }),
  ];
}

export async function assignmentHoursForMonth(db, companyId, month) {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!match) return [];
  const start = `${month}-01`;
  const endDate = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0));
  const end = endDate.toISOString().slice(0, 10);
  const rows = await db
    .prepare(
      `SELECT actions.assignment_id, actions.subject_id, actions.kind, actions.occurred_at,
              assignments.title, assignments.reference,
              employees.first_name, employees.last_name
       FROM actions
       JOIN assignments ON assignments.id = actions.assignment_id AND assignments.company_id = actions.company_id
       LEFT JOIN employees ON employees.id = actions.subject_id AND employees.company_id = actions.company_id
       WHERE actions.company_id = ?
         AND actions.assignment_id IS NOT NULL
         AND actions.kind IN ('clock_in', 'clock_out')
         AND actions.occurred_at >= ? AND actions.occurred_at < ?
       ORDER BY actions.assignment_id, actions.occurred_at`,
    )
    .bind(companyId, `${start}T00:00:00.000Z`, `${end}T23:59:59.999Z`)
    .all();
  const byAssignment = new Map();
  for (const row of rows.results ?? []) {
    const bucket = byAssignment.get(row.assignment_id) ?? {
      assignmentId: row.assignment_id,
      title: row.title,
      reference: row.reference,
      subjectName: [row.first_name, row.last_name].filter(Boolean).join(" "),
      events: [],
    };
    bucket.events.push({
      event_type: row.kind === "clock_out" ? "CLOCK_OUT" : "CLOCK_IN",
      occurred_at: row.occurred_at,
      work_date: String(row.occurred_at).slice(0, 10),
    });
    byAssignment.set(row.assignment_id, bucket);
  }
  return [...byAssignment.values()].map((item) => {
    const byDay = new Map();
    for (const event of item.events) {
      const list = byDay.get(event.work_date) ?? [];
      list.push(event);
      byDay.set(event.work_date, list);
    }
    let worked = 0;
    for (const dayEvents of byDay.values()) worked += summariseDay(dayEvents).worked;
    return {
      assignmentId: item.assignmentId,
      title: item.title,
      reference: item.reference,
      subjectName: item.subjectName,
      workedMinutes: worked,
    };
  });
}

async function requireAssignable(db, companyId, assignmentId) {
  const assignment = await getAssignment(db, companyId, assignmentId);
  if (!assignment) throw httpError("That job was not found.", 404, "assignment_missing");
  return assignment;
}

function actionStatement(db, {
  id,
  companyId,
  assignmentId = null,
  subjectId = null,
  kind,
  method = null,
  stationId = null,
  attendanceEventId = null,
  occurredAt,
  result = "accepted",
  permissionSnapshot = null,
  createdAt,
}) {
  return db
    .prepare(
      `INSERT INTO actions
       (id, company_id, assignment_id, subject_id, kind, method, station_id, attendance_event_id, occurred_at, result, permission_snapshot_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      companyId,
      assignmentId,
      subjectId,
      kind,
      method,
      stationId,
      attendanceEventId,
      occurredAt,
      result,
      permissionSnapshot ? JSON.stringify(permissionSnapshot) : null,
      createdAt,
    );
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

function safeJson(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}
