/** Phase 2 tenant-scoped face index via Cloudflare Vectorize, with D1 center-first fallback. */

function vectorId(companyId, employeeId, pose) {
  return `${companyId}:${employeeId}:${pose}`;
}

export async function upsertFaceVectors(index, { companyId, employeeId, samples }) {
  if (!index) return { ok: false, reason: "index_missing" };
  const vectors = samples.map((sample) => ({
    id: vectorId(companyId, employeeId, sample.pose),
    values: sample.descriptor,
    metadata: {
      companyId: String(companyId),
      employeeId: String(employeeId),
      pose: String(sample.pose),
    },
  }));
  await index.upsert(vectors);
  return { ok: true, count: vectors.length };
}

export async function deleteFaceVectors(index, { companyId, employeeId, poses = ["center", "left", "right", "up", "down"] }) {
  if (!index) return { ok: false, reason: "index_missing" };
  const ids = poses.map((pose) => vectorId(companyId, employeeId, pose));
  await index.deleteByIds(ids);
  return { ok: true, count: ids.length };
}

/**
 * Query Vectorize for candidate employees in one tenant, then return template rows
 * suitable for classifyFace (employeeId + descriptor).
 */
export async function queryFaceCandidates(index, { companyId, descriptor, topK = 24 }) {
  if (!index) return null;
  const result = await index.query(descriptor, {
    topK,
    returnValues: true,
    returnMetadata: "all",
    filter: { companyId },
  });
  const matches = result?.matches ?? [];
  const templates = [];
  for (const match of matches) {
    const employeeId = match.metadata?.employeeId || String(match.id || "").split(":")[1];
    const values = match.values;
    if (!employeeId || !Array.isArray(values) || values.length !== 128) continue;
    templates.push({
      employeeId,
      descriptor: values,
      score: match.score,
      pose: match.metadata?.pose || null,
    });
  }
  return templates;
}
