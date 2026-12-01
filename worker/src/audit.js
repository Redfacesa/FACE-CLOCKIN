/** Append-only audit trail helpers (Phase 8). */

export function auditStatement(db, {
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
  priorEventId = null,
  createdAt,
}) {
  return db
    .prepare(
      `INSERT INTO audit_events
       (id, company_id, actor_user_id, actor_subject_id, subject_id, entity_type, entity_id, event_name, method, correlation_id, payload_json, prior_event_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      priorEventId,
      createdAt,
    );
}

export async function listAuditEvents(db, companyId, { limit = 80, entityType = "", q = "" } = {}) {
  const clauses = ["audit_events.company_id = ?"];
  const binds = [companyId];
  if (entityType) {
    clauses.push("audit_events.entity_type = ?");
    binds.push(entityType);
  }
  if (q) {
    clauses.push("(audit_events.event_name LIKE ? OR audit_events.entity_id LIKE ? OR audit_events.payload_json LIKE ?)");
    const like = `%${q}%`;
    binds.push(like, like, like);
  }
  const capped = Math.min(Math.max(Number(limit) || 80, 10), 200);
  binds.push(capped);
  const rows = await db
    .prepare(
      `SELECT audit_events.id, audit_events.entity_type, audit_events.entity_id, audit_events.event_name,
              audit_events.method, audit_events.subject_id, audit_events.prior_event_id,
              audit_events.payload_json, audit_events.created_at,
              company_users.full_name AS actor_name,
              employees.first_name AS subject_first, employees.last_name AS subject_last
       FROM audit_events
       LEFT JOIN company_users ON company_users.id = audit_events.actor_user_id
       LEFT JOIN employees ON employees.id = audit_events.subject_id AND employees.company_id = audit_events.company_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY audit_events.created_at DESC
       LIMIT ?`,
    )
    .bind(...binds)
    .all();
  return (rows.results ?? []).map((row) => ({
    ...row,
    payload: safeJson(row.payload_json),
    subject_name: [row.subject_first, row.subject_last].filter(Boolean).join(" "),
  }));
}

export async function recordCorrectiveEvent(db, {
  companyId,
  priorEventId,
  note,
  actorUserId = null,
}) {
  const prior = await db
    .prepare(
      `SELECT id, entity_type, entity_id, event_name, subject_id
       FROM audit_events WHERE id = ? AND company_id = ?`,
    )
    .bind(priorEventId, companyId)
    .first();
  if (!prior) {
    const error = new Error("That audit event was not found.");
    error.status = 404;
    error.code = "audit_missing";
    throw error;
  }
  const text = String(note || "").trim();
  if (text.length < 3) {
    const error = new Error("Enter a correction note.");
    error.status = 400;
    error.code = "note_required";
    throw error;
  }
  const now = new Date().toISOString();
  await auditStatement(db, {
    companyId,
    actorUserId,
    subjectId: prior.subject_id,
    entityType: prior.entity_type,
    entityId: prior.entity_id,
    eventName: "audit.correction",
    method: "admin-session",
    priorEventId: prior.id,
    payload: {
      note: text.slice(0, 2000),
      corrects: prior.event_name,
      prior_event_id: prior.id,
    },
    createdAt: now,
  }).run();
  return prior.id;
}

function safeJson(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}
