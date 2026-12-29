/** Tenant-scoped Vectorize search. D1 remains the identity authority. */

export const VECTOR_ID_MAX_BYTES = 64;
export const FACE_POSES = ["center", "left", "right", "up", "down"];

const textEncoder = new TextEncoder();

export function vectorIdBytes(id) {
  return textEncoder.encode(String(id ?? "")).length;
}

export function isValidVectorId(id) {
  const value = String(id ?? "");
  return Boolean(value) && vectorIdBytes(value) <= VECTOR_ID_MAX_BYTES;
}

/** Vectorize IDs are the D1 template IDs: 36-byte UUIDs, well under the 64-byte limit. */
export function vectorIdForTemplate(templateId) {
  const id = String(templateId ?? "");
  if (!isValidVectorId(id)) {
    throw new Error(`Vectorize ID exceeds ${VECTOR_ID_MAX_BYTES} bytes.`);
  }
  return id;
}

export function legacyVectorId(companyId, employeeId, pose) {
  return `${companyId}:${employeeId}:${pose ?? ""}`;
}

function parseDescriptor(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try { return JSON.parse(value); } catch { return null; }
  }
  return null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(operation, attempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(40 * (2 ** (attempt - 1)));
    }
  }
  throw lastError;
}

function logIndexEvent(event, detail = {}) {
  try {
    console.log(JSON.stringify({ event, ...detail }));
  } catch (_) {}
}

async function recordSyncRow(db, row) {
  if (!db) return;
  await db.prepare(
    `INSERT INTO face_vector_sync (
      template_id, company_id, employee_id, pose, vector_id, status, attempts, last_error, mutation_id, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(template_id) DO UPDATE SET
      company_id = excluded.company_id,
      employee_id = excluded.employee_id,
      pose = excluded.pose,
      vector_id = excluded.vector_id,
      status = excluded.status,
      attempts = excluded.attempts,
      last_error = excluded.last_error,
      mutation_id = excluded.mutation_id,
      updated_at = excluded.updated_at`,
  ).bind(
    row.templateId,
    row.companyId,
    row.employeeId,
    row.pose ?? null,
    row.vectorId,
    row.status,
    row.attempts ?? 0,
    row.lastError ?? null,
    row.mutationId ?? null,
    row.updatedAt ?? new Date().toISOString(),
  ).run();
}

async function recordIndexRun(db, run) {
  if (!db) return;
  await db.prepare(
    `INSERT INTO face_index_runs (id, kind, started_at, finished_at, status, expected, indexed, failed, detail)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    run.id,
    run.kind,
    run.startedAt,
    run.finishedAt ?? null,
    run.status,
    run.expected ?? null,
    run.indexed ?? null,
    run.failed ?? null,
    run.detail ?? null,
  ).run();
}

export async function loadActiveFaceTemplates(db, { companyId = null, employeeId = null, employeeIds = null, templateIds = null } = {}) {
  if (!db) return [];
  let sql = "SELECT id, company_id, employee_id, descriptor, pose, status FROM face_templates WHERE status = 'active'";
  const binds = [];
  if (companyId) {
    sql += " AND company_id = ?";
    binds.push(companyId);
  }
  if (employeeId) {
    sql += " AND employee_id = ?";
    binds.push(employeeId);
  }
  if (Array.isArray(employeeIds) && employeeIds.length) {
    sql += ` AND employee_id IN (${employeeIds.map(() => "?").join(",")})`;
    binds.push(...employeeIds);
  }
  if (Array.isArray(templateIds) && templateIds.length) {
    sql += ` AND id IN (${templateIds.map(() => "?").join(",")})`;
    binds.push(...templateIds);
  }
  const rows = await db.prepare(sql).bind(...binds).all();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    companyId: row.company_id,
    employeeId: row.employee_id,
    pose: row.pose ?? null,
    descriptor: parseDescriptor(row.descriptor),
    status: row.status,
  })).filter((row) => Array.isArray(row.descriptor) && row.descriptor.length === 128);
}

export async function loadEmployeeFaceTemplates(db, companyId, employeeId, statuses = ["active", "replaced", "deleted"]) {
  if (!db) return [];
  const placeholders = statuses.map(() => "?").join(",");
  const rows = await db.prepare(
    `SELECT id, company_id, employee_id, descriptor, pose, status
     FROM face_templates
     WHERE company_id = ? AND employee_id = ? AND status IN (${placeholders})`,
  ).bind(companyId, employeeId, ...statuses).all();
  return rows.results ?? [];
}

function vectorsFromTemplates(templates) {
  return templates.map((template) => {
    const descriptor = parseDescriptor(template.descriptor);
    if (!Array.isArray(descriptor) || descriptor.length !== 128) {
      throw new Error("Face template descriptor is unusable.");
    }
    return {
      id: vectorIdForTemplate(template.id),
      values: descriptor,
      metadata: {
        companyId: String(template.companyId),
        employeeId: String(template.employeeId),
        pose: String(template.pose ?? ""),
        templateId: String(template.id),
      },
    };
  });
}

export async function upsertFaceVectors(index, templates, db = null) {
  if (!index) {
    const error = "index_missing";
    for (const template of templates ?? []) {
      await recordSyncRow(db, {
        templateId: template.id,
        companyId: template.companyId,
        employeeId: template.employeeId,
        pose: template.pose,
        vectorId: template.id,
        status: "failed",
        attempts: 1,
        lastError: error,
      });
    }
    logIndexEvent("face_index_upsert_failed", { reason: error, count: templates?.length ?? 0 });
    return { ok: false, reason: error, count: 0 };
  }
  const rows = Array.isArray(templates) ? templates : [];
  if (!rows.length) return { ok: true, count: 0 };
  try {
    const vectors = vectorsFromTemplates(rows);
    const result = await withRetry(() => index.upsert(vectors));
    const mutationId = result?.mutationId || result?.ids?.[0] || null;
    for (const template of rows) {
      await recordSyncRow(db, {
        templateId: template.id,
        companyId: template.companyId,
        employeeId: template.employeeId,
        pose: template.pose,
        vectorId: vectorIdForTemplate(template.id),
        status: "indexed",
        attempts: 1,
        mutationId,
      });
    }
    logIndexEvent("face_index_upserted", { count: vectors.length, mutationId });
    return { ok: true, count: vectors.length, mutationId };
  } catch (error) {
    const message = String(error?.message || error);
    for (const template of rows) {
      await recordSyncRow(db, {
        templateId: template.id,
        companyId: template.companyId,
        employeeId: template.employeeId,
        pose: template.pose,
        vectorId: isValidVectorId(template.id) ? template.id : "",
        status: "failed",
        attempts: 3,
        lastError: message,
      });
    }
    logIndexEvent("face_index_upsert_failed", { error: message, count: rows.length });
    return { ok: false, reason: message, count: 0 };
  }
}

export async function deleteFaceVectors(index, ids, db = null) {
  const vectorIds = [...new Set((ids ?? []).map((id) => String(id)).filter(isValidVectorId))];
  if (!vectorIds.length) return { ok: true, count: 0 };
  if (!index) {
    logIndexEvent("face_index_delete_failed", { reason: "index_missing", count: vectorIds.length });
    return { ok: false, reason: "index_missing", count: 0 };
  }
  try {
    const result = await withRetry(() => index.deleteByIds(vectorIds));
    if (db) {
      const now = new Date().toISOString();
      for (const id of vectorIds) {
        await db.prepare(
          "UPDATE face_vector_sync SET status = 'deleted', last_error = NULL, updated_at = ? WHERE template_id = ? OR vector_id = ?",
        ).bind(now, id, id).run();
      }
    }
    logIndexEvent("face_index_deleted", { count: vectorIds.length, mutationId: result?.mutationId || null });
    return { ok: true, count: vectorIds.length };
  } catch (error) {
    const message = String(error?.message || error);
    logIndexEvent("face_index_delete_failed", { error: message, count: vectorIds.length });
    return { ok: false, reason: message, count: 0 };
  }
}

/**
 * Query Vectorize for candidate employees in one tenant.
 * Returned IDs are only a shortlist; descriptors must be reloaded from D1.
 */
export async function queryFaceCandidates(index, { companyId, descriptor, topK = 50 }) {
  if (!index) return null;
  if (!companyId) throw new Error("Face candidate search requires a company.");
  const result = await index.query(descriptor, {
    topK,
    returnValues: false,
    returnMetadata: "all",
    filter: { companyId },
  });
  const matches = result?.matches ?? [];
  const employeeIds = [];
  const templateIds = [];
  const seenEmployees = new Set();
  const seenTemplates = new Set();
  for (const match of matches) {
    const metadataCompany = match.metadata?.companyId ? String(match.metadata.companyId) : "";
    if (metadataCompany && metadataCompany !== String(companyId)) continue;
    const templateId = match.metadata?.templateId || match.id || null;
    const employeeId = match.metadata?.employeeId || null;
    if (templateId && isValidVectorId(templateId) && !seenTemplates.has(templateId)) {
      seenTemplates.add(templateId);
      templateIds.push(String(templateId));
    }
    if (employeeId && !seenEmployees.has(employeeId)) {
      seenEmployees.add(employeeId);
      employeeIds.push(String(employeeId));
    }
  }
  return { employeeIds, templateIds, count: matches.length };
}

export async function companyFaceIndexComplete(db, companyId) {
  if (!db || !companyId) return false;
  try {
    const active = await db.prepare(
      "SELECT COUNT(*) AS n FROM face_templates WHERE company_id = ? AND status = 'active'",
    ).bind(companyId).first();
    const indexed = await db.prepare(
      `SELECT COUNT(*) AS n
       FROM face_templates
       JOIN face_vector_sync ON face_vector_sync.template_id = face_templates.id
       WHERE face_templates.company_id = ? AND face_templates.status = 'active'
         AND face_vector_sync.status = 'indexed' AND face_vector_sync.vector_id = face_templates.id`,
    ).bind(companyId).first();
    const expected = Number(active?.n || 0);
    return expected > 0 && Number(indexed?.n || 0) === expected;
  } catch (error) {
    logIndexEvent("face_index_coverage_failed", { companyId, error: String(error?.message || error) });
    return false;
  }
}

export async function syncEmployeeFaceIndex(db, index, { companyId, employeeId }) {
  const rows = await loadEmployeeFaceTemplates(db, companyId, employeeId);
  const active = rows.filter((row) => row.status === "active").map((row) => ({
    id: row.id,
    companyId: row.company_id,
    employeeId: row.employee_id,
    pose: row.pose,
    descriptor: row.descriptor,
  }));
  const staleIds = rows.filter((row) => row.status !== "active").map((row) => row.id);
  const deleted = await deleteFaceVectors(index, staleIds, db);
  const upserted = await upsertFaceVectors(index, active, db);
  return {
    ok: Boolean(deleted.ok && upserted.ok),
    indexed: upserted.count,
    deleted: deleted.count,
    reason: upserted.reason || deleted.reason || null,
  };
}

export async function backfillFaceIndex(db, index, { companyId = null } = {}) {
  const startedAt = new Date().toISOString();
  const runId = crypto.randomUUID();
  const templates = await loadActiveFaceTemplates(db, { companyId });
  const invalid = templates.filter((template) => !isValidVectorId(template.id));
  let indexed = 0;
  let failed = invalid.length;
  const batchSize = 40;
  for (let offset = 0; offset < templates.length; offset += batchSize) {
    const batch = templates.slice(offset, offset + batchSize).filter((template) => isValidVectorId(template.id));
    const result = await upsertFaceVectors(index, batch, db);
    if (result.ok) indexed += result.count;
    else failed += batch.length;
  }
  const status = failed ? (indexed ? "partial" : "failed") : "ok";
  const detail = JSON.stringify({
    companyId,
    invalidIds: invalid.map((template) => template.id),
    accounted: templates.length,
  });
  await recordIndexRun(db, {
    id: runId,
    kind: "backfill",
    startedAt,
    finishedAt: new Date().toISOString(),
    status,
    expected: templates.length,
    indexed,
    failed,
    detail,
  });
  logIndexEvent("face_index_backfill", { status, expected: templates.length, indexed, failed, companyId });
  return { ok: status === "ok", status, expected: templates.length, indexed, failed, invalidIds: invalid.map((template) => template.id) };
}

export async function reconcileFaceIndex(db, index) {
  const startedAt = new Date().toISOString();
  const runId = crypto.randomUUID();
  const active = await loadActiveFaceTemplates(db);
  let staleIds = [];
  try {
    const stale = await db.prepare(
      `SELECT face_templates.id
       FROM face_templates
       LEFT JOIN face_vector_sync ON face_vector_sync.template_id = face_templates.id
       WHERE face_templates.status != 'active'
         AND (face_vector_sync.status IS NULL OR face_vector_sync.status != 'deleted')`,
    ).all();
    staleIds = (stale.results ?? []).map((row) => row.id);
  } catch (_) {}
  if (staleIds.length) await deleteFaceVectors(index, staleIds, db);

  const pending = [];
  for (const template of active) {
    let row = null;
    try {
      row = await db.prepare("SELECT status, vector_id FROM face_vector_sync WHERE template_id = ?").bind(template.id).first();
    } catch (_) {}
    if (!row || row.status !== "indexed" || row.vector_id !== template.id) pending.push(template);
  }

  let indexed = active.length - pending.length;
  let failed = 0;
  if (pending.length) {
    const result = await backfillFaceIndex(db, index);
    indexed = result.indexed;
    failed = result.failed;
  }

  const status = failed ? (indexed ? "partial" : "failed") : "ok";
  await recordIndexRun(db, {
    id: runId,
    kind: "reconcile",
    startedAt,
    finishedAt: new Date().toISOString(),
    status,
    expected: active.length,
    indexed,
    failed,
    detail: JSON.stringify({ pending: pending.length, stale: staleIds.length }),
  });
  logIndexEvent("face_index_reconcile", { status, expected: active.length, indexed, failed, pending: pending.length });
  return { ok: status === "ok", status, expected: active.length, indexed, failed, pending: pending.length };
}

export async function listFaceIndexFailures(db, limit = 50) {
  if (!db) return [];
  try {
    const rows = await db.prepare(
      `SELECT template_id, company_id, employee_id, pose, vector_id, status, attempts, last_error, updated_at
       FROM face_vector_sync WHERE status = 'failed' ORDER BY updated_at DESC LIMIT ?`,
    ).bind(limit).all();
    return rows.results ?? [];
  } catch (_) {
    return [];
  }
}
