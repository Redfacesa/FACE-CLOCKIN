import assert from "node:assert/strict";
import test from "node:test";
import { resolveEmployee } from "./db.js";
import {
  backfillFaceIndex,
  companyFaceIndexComplete,
  isValidVectorId,
  legacyVectorId,
  listFaceIndexFailures,
  queryFaceCandidates,
  reconcileFaceIndex,
  syncEmployeeFaceIndex,
  vectorIdBytes,
  vectorIdForTemplate,
} from "./face-index.js";

function descriptor(seed) {
  return Array.from({ length: 128 }, (_, index) => Math.sin((seed + 1) * (index + 1) * 0.017) * 0.35);
}

function createDb(seed = {}) {
  const state = {
    stations: seed.stations ?? [],
    companies: seed.companies ?? [],
    employees: seed.employees ?? [],
    templates: seed.templates ?? [],
    sync: seed.sync ?? [],
    runs: [],
  };

  function matchTemplates({ companyId, employeeId, employeeIds, templateIds, status = "active" } = {}) {
    return state.templates.filter((row) => {
      if (status && row.status !== status) return false;
      if (companyId && row.company_id !== companyId) return false;
      if (employeeId && row.employee_id !== employeeId) return false;
      if (employeeIds?.length && !employeeIds.includes(row.employee_id)) return false;
      if (templateIds?.length && !templateIds.includes(row.id)) return false;
      return true;
    });
  }

  return {
    state,
    prepare(sql) {
      const text = String(sql).replace(/\s+/g, " ").trim();
      return {
        bind(...args) {
          return {
            async first() {
              if (text.includes("FROM stations") && text.includes("stations.id = ?")) {
                const station = state.stations.find((row) => row.id === args[0]);
                if (!station) return null;
                const company = state.companies.find((row) => row.id === station.company_id);
                return { ...station, timezone: company?.timezone, company_name: company?.name };
              }
              if (text.includes("SELECT * FROM employees WHERE id = ? AND company_id = ?")) {
                return state.employees.find((row) => row.id === args[0] && row.company_id === args[1]) ?? null;
              }
              if (text.includes("SELECT COUNT(*) AS n FROM face_templates WHERE company_id = ? AND status = 'active'")) {
                return { n: matchTemplates({ companyId: args[0] }).length };
              }
              if (text.includes("FROM face_templates") && text.includes("JOIN face_vector_sync") && text.includes("COUNT(*)")) {
                const active = matchTemplates({ companyId: args[0] });
                const indexed = active.filter((template) => state.sync.some((row) => (
                  row.template_id === template.id && row.status === "indexed" && row.vector_id === template.id
                )));
                return { n: indexed.length };
              }
              if (text.includes("FROM face_vector_sync WHERE template_id = ?")) {
                return state.sync.find((row) => row.template_id === args[0]) ?? null;
              }
              return null;
            },
            async all() {
              if (text.includes("FROM face_templates") && text.includes("status = 'active'")) {
                let companyId = null;
                let employeeId = null;
                let employeeIds = null;
                let templateIds = null;
                let cursor = 0;
                if (text.includes("company_id = ?")) companyId = args[cursor++];
                if (text.includes("employee_id = ?") && !text.includes("employee_id IN")) employeeId = args[cursor++];
                if (text.includes("employee_id IN")) {
                  const count = (text.match(/employee_id IN \(([^)]+)\)/)?.[1].match(/\?/g) || []).length;
                  employeeIds = args.slice(cursor, cursor + count);
                  cursor += count;
                }
                if (text.includes("id IN")) {
                  const count = (text.match(/id IN \(([^)]+)\)/)?.[1].match(/\?/g) || []).length;
                  templateIds = args.slice(cursor, cursor + count);
                }
                return { results: matchTemplates({ companyId, employeeId, employeeIds, templateIds }) };
              }
              if (text.includes("FROM face_templates") && text.includes("status IN")) {
                return {
                  results: state.templates.filter((row) => row.company_id === args[0] && row.employee_id === args[1] && args.slice(2).includes(row.status)),
                };
              }
              if (text.includes("pose = 'center'")) {
                return { results: matchTemplates({ companyId: args[0] }).filter((row) => row.pose === "center") };
              }
              if (text.includes("FROM face_templates") && text.includes("status != 'active'")) {
                return {
                  results: state.templates.filter((row) => {
                    if (row.status === "active") return false;
                    const sync = state.sync.find((item) => item.template_id === row.id);
                    return !sync || sync.status !== "deleted";
                  }).map((row) => ({ id: row.id })),
                };
              }
              if (text.includes("FROM face_vector_sync WHERE status = 'failed'")) {
                return { results: state.sync.filter((row) => row.status === "failed").slice(0, args[0] ?? 50) };
              }
              return { results: [] };
            },
            async run() {
              if (text.startsWith("INSERT INTO face_vector_sync")) {
                const row = {
                  template_id: args[0],
                  company_id: args[1],
                  employee_id: args[2],
                  pose: args[3],
                  vector_id: args[4],
                  status: args[5],
                  attempts: args[6],
                  last_error: args[7],
                  mutation_id: args[8],
                  updated_at: args[9],
                };
                const index = state.sync.findIndex((item) => item.template_id === row.template_id);
                if (index >= 0) state.sync[index] = row;
                else state.sync.push(row);
              }
              if (text.startsWith("INSERT INTO face_index_runs")) {
                state.runs.push({
                  id: args[0],
                  kind: args[1],
                  status: args[4],
                  expected: args[5],
                  indexed: args[6],
                  failed: args[7],
                });
              }
              if (text.startsWith("UPDATE face_vector_sync SET status = 'deleted'")) {
                for (const row of state.sync) {
                  if (row.template_id === args[1] || row.vector_id === args[2]) {
                    row.status = "deleted";
                    row.updated_at = args[0];
                    row.last_error = null;
                  }
                }
              }
              return { success: true };
            },
          };
        },
      };
    },
  };
}

function createIndex({ failUpsert = false, failQuery = false, leak = null } = {}) {
  const vectors = new Map();
  return {
    vectors,
    async upsert(rows) {
      if (failUpsert) throw new Error("Vectorize upsert unavailable");
      for (const row of rows) {
        if (!isValidVectorId(row.id)) throw new Error("invalid vector id");
        vectors.set(row.id, row);
      }
      return { mutationId: "mut-1", count: rows.length };
    },
    async deleteByIds(ids) {
      for (const id of ids) vectors.delete(id);
      return { mutationId: "mut-del", count: ids.length };
    },
    async query(values, options = {}) {
      if (failQuery) throw new Error("Vectorize query unavailable");
      const companyId = options.filter?.companyId;
      const matches = [...vectors.values()]
        .filter((row) => !companyId || row.metadata.companyId === companyId)
        .map((row) => ({
          id: row.id,
          metadata: row.metadata,
          score: row.values.reduce((sum, value, index) => sum + (value - values[index]) ** 2, 0),
        }))
        .sort((left, right) => left.score - right.score)
        .slice(0, options.topK ?? 50);
      if (leak) matches.unshift(leak);
      return { matches, count: matches.length };
    },
  };
}

function fixture() {
  const companyA = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const companyB = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const employeeA = "11111111-1111-1111-1111-111111111111";
  const employeeB = "22222222-2222-2222-2222-222222222222";
  const stationA = "station-a";
  const templates = [];
  for (let index = 0; index < 40; index += 1) {
    const employeeId = index < 20 ? employeeA : employeeB;
    const companyId = index < 20 ? companyA : companyB;
    templates.push({
      id: `tmpl-${String(index).padStart(2, "0")}-4444-4444-4444-444444444444`.slice(0, 36),
      company_id: companyId,
      employee_id: employeeId,
      descriptor: JSON.stringify(descriptor(index < 20 ? 1 : 9)),
      pose: index % 5 === 0 ? null : ["center", "left", "right", "up", "down"][index % 5],
      status: "active",
    });
  }
  const db = createDb({
    companies: [
      { id: companyA, name: "A", timezone: "Africa/Johannesburg", status: "active" },
      { id: companyB, name: "B", timezone: "Africa/Johannesburg", status: "active" },
    ],
    stations: [
      { id: stationA, company_id: companyA, methods: "nfc,qr,pin,face", status: "online" },
    ],
    employees: [
      { id: employeeA, company_id: companyA, status: "active", first_name: "Amina" },
      { id: employeeB, company_id: companyB, status: "active", first_name: "Bongi" },
    ],
    templates,
  });
  return { db, companyA, companyB, employeeA, employeeB, stationA, templates };
}

test("legacy Vectorize IDs exceed 64 bytes and template IDs do not", () => {
  const legacy = legacyVectorId(
    "ce62bbed-fb69-4056-934f-ce37d156af0d",
    "ade0f50e-6cb5-46e7-a51a-c6612e0277c3",
    "center",
  );
  assert.equal(vectorIdBytes(legacy) > 64, true);
  assert.equal(isValidVectorId(legacy), false);
  assert.equal(isValidVectorId("506f8b96-929b-47a2-b1e9-4095eba7a329"), true);
  assert.equal(vectorIdForTemplate("506f8b96-929b-47a2-b1e9-4095eba7a329"), "506f8b96-929b-47a2-b1e9-4095eba7a329");
});

test("backfill accounts for all 40 active templates with valid IDs", async () => {
  const { db, templates } = fixture();
  const index = createIndex();
  const result = await backfillFaceIndex(db, index);
  assert.equal(templates.length, 40);
  assert.equal(result.expected, 40);
  assert.equal(result.indexed, 40);
  assert.equal(result.failed, 0);
  assert.equal(result.ok, true);
  assert.equal(index.vectors.size, 40);
  for (const id of index.vectors.keys()) assert.equal(isValidVectorId(id), true);
  assert.equal(await companyFaceIndexComplete(db, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"), true);
});

test("failed backfill is visible and retryable", async () => {
  const { db } = fixture();
  const failing = createIndex({ failUpsert: true });
  const failed = await backfillFaceIndex(db, failing);
  assert.equal(failed.ok, false);
  assert.equal(failed.indexed, 0);
  const failures = await listFaceIndexFailures(db);
  assert.equal(failures.length > 0, true);
  const recovered = await reconcileFaceIndex(db, createIndex());
  assert.equal(recovered.ok, true);
  assert.equal(recovered.indexed, 40);
  assert.equal((await listFaceIndexFailures(db)).length, 0);
});

test("candidate search stays inside the requesting company", async () => {
  const { db, companyA, companyB, employeeB } = fixture();
  const index = createIndex({
    leak: {
      id: "tmpl-leak-4444-4444-4444-444444444444".slice(0, 36),
      metadata: { companyId: companyB, employeeId: employeeB, templateId: "tmpl-leak-4444-4444-4444-444444444444".slice(0, 36) },
    },
  });
  await backfillFaceIndex(db, index);
  const candidates = await queryFaceCandidates(index, { companyId: companyA, descriptor: descriptor(1) });
  assert.equal(candidates.employeeIds.includes(employeeB), false);
  assert.equal(candidates.employeeIds.every((id) => id !== employeeB), true);
});

test("unavailable Vectorize falls back to D1 and still matches the enrolled employee", async () => {
  const { db, stationA, employeeA } = fixture();
  await backfillFaceIndex(db, createIndex());
  const resolved = await resolveEmployee(
    db,
    { method: "face", stationId: stationA, descriptor: descriptor(1) },
    "secret",
    createIndex({ failQuery: true }),
  );
  assert.equal(resolved.employee.id, employeeA);
  assert.equal(String(resolved.faceMatch.source).startsWith("d1"), true);
});

test("a complete company index can shortlist from Vectorize and still confirm identity in D1", async () => {
  const { db, stationA, employeeA } = fixture();
  const index = createIndex();
  await backfillFaceIndex(db, index);
  const resolved = await resolveEmployee(
    db,
    { method: "face", stationId: stationA, descriptor: descriptor(1) },
    "secret",
    index,
  );
  assert.equal(resolved.employee.id, employeeA);
  assert.equal(resolved.faceMatch.source, "vectorize");
});

test("incomplete indexing cannot produce a cross-company identity", async () => {
  const { db, stationA, employeeA, employeeB, companyB } = fixture();
  const index = createIndex({
    leak: {
      id: "tmpl-20-4444-4444-4444-444444444444".slice(0, 36),
      metadata: { companyId: companyB, employeeId: employeeB },
    },
  });
  await backfillFaceIndex(db, index);
  db.state.sync = db.state.sync.filter((row) => row.company_id !== "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa").concat(
    db.state.sync.filter((row) => row.company_id === "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa").slice(0, 5),
  );
  assert.equal(await companyFaceIndexComplete(db, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"), false);
  const resolved = await resolveEmployee(
    db,
    { method: "face", stationId: stationA, descriptor: descriptor(1) },
    "secret",
    index,
  );
  assert.equal(resolved.employee.id, employeeA);
  assert.notEqual(resolved.employee.id, employeeB);
});

test("sync after enrollment writes valid Vectorize IDs", async () => {
  const { db, companyA, employeeA } = fixture();
  const index = createIndex();
  const result = await syncEmployeeFaceIndex(db, index, { companyId: companyA, employeeId: employeeA });
  assert.equal(result.ok, true);
  assert.equal(result.indexed, 20);
  for (const row of index.vectors.values()) {
    assert.equal(row.metadata.companyId, companyA);
    assert.equal(isValidVectorId(row.id), true);
  }
});
