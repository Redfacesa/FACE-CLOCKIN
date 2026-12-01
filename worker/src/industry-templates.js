import { createZone, ensureMainSite, createAsset } from "./access.js";

/** Industry starter packs for Workforce + Access + Verify. Additive only. */

export const INDUSTRY_TEMPLATE_IDS = [
  "Restaurant",
  "Hotel",
  "Construction",
  "Retail",
  "Security",
  "Factory",
  "Office",
  "Cleaning",
  "Other",
];

const BASE_POLICY = {
  dayStart: "08:00",
  dayEnd: "17:00",
  weeklyHours: "45",
  lunchAllowanceMinutes: "60",
  lateGraceMinutes: "10",
  overtimeMultiplier: "1.5",
  deductLate: "on",
  deductExtraBreak: "on",
  deductAbsence: "on",
  day1: "on",
  day2: "on",
  day3: "on",
  day4: "on",
  day5: "on",
};

function pack({
  label,
  summary,
  defaultStart = "08:00",
  roles = [],
  departments = [],
  zones = [],
  jobs = [],
  assets = [],
  policy = {},
}) {
  return {
    id: label,
    label,
    summary,
    defaultStart,
    roles,
    departments,
    zones,
    jobs,
    assets,
    policy: { ...BASE_POLICY, ...policy },
  };
}

export const INDUSTRY_PACKS = {
  Restaurant: pack({
    label: "Restaurant",
    summary: "Floor, kitchen, and gate zones with service and prep job starters.",
    defaultStart: "09:00",
    roles: ["Waiter", "Chef", "Sous chef", "Host", "Bartender", "Manager"],
    departments: ["Front of house", "Kitchen", "Bar"],
    zones: [
      { name: "Front door", code: "FOH-DOOR" },
      { name: "Kitchen", code: "BOH-KITCHEN" },
      { name: "Store room", code: "STORE" },
    ],
    jobs: [
      { title: "Open dining floor", reference: "SVC-OPEN" },
      { title: "Prep kitchen mise en place", reference: "KIT-PREP" },
      { title: "Close and cash-up", reference: "SVC-CLOSE" },
    ],
    assets: [
      { name: "POS tablet", tag: "POS-1" },
      { name: "Spare keys set", tag: "KEYS-FOH" },
    ],
    policy: { dayStart: "09:00", dayEnd: "22:00", weeklyHours: "45", lunchAllowanceMinutes: "30" },
  }),
  Hotel: pack({
    label: "Hotel",
    summary: "Lobby, guest floors, and back-of-house with housekeeping job starters.",
    defaultStart: "07:00",
    roles: ["Reception", "Housekeeping", "Concierge", "Maintenance", "Duty manager"],
    departments: ["Front desk", "Housekeeping", "Engineering"],
    zones: [
      { name: "Lobby", code: "LOBBY" },
      { name: "Guest floors", code: "FLOORS" },
      { name: "Staff entrance", code: "STAFF" },
    ],
    jobs: [
      { title: "Room turnaround block", reference: "HK-TURN" },
      { title: "Lobby morning setup", reference: "FD-OPEN" },
      { title: "Maintenance ticket", reference: "ENG-JOB" },
    ],
    assets: [
      { name: "Master key card", tag: "KEY-MASTER" },
      { name: "Housekeeping trolley radio", tag: "RADIO-HK" },
    ],
    policy: { dayStart: "07:00", dayEnd: "16:00", weeklyHours: "45", lunchAllowanceMinutes: "45" },
  }),
  Construction: pack({
    label: "Construction",
    summary: "Site gate and tool yard with install and safety job starters.",
    defaultStart: "07:00",
    roles: ["Site supervisor", "Artisan", "Labourer", "Health and safety", "Storeman"],
    departments: ["Site", "Stores", "Safety"],
    zones: [
      { name: "Site gate", code: "GATE" },
      { name: "Tool yard", code: "YARD" },
      { name: "Office container", code: "OFFICE" },
    ],
    jobs: [
      { title: "Site induction walk", reference: "HSE-IND" },
      { title: "Install package", reference: "INST-01" },
      { title: "Tool return sweep", reference: "YARD-RET" },
    ],
    assets: [
      { name: "Laser level", tag: "TOOL-LL" },
      { name: "Site radio", tag: "RADIO-SITE" },
    ],
    policy: { dayStart: "07:00", dayEnd: "16:00", weeklyHours: "45", lunchAllowanceMinutes: "60", lateGraceMinutes: "5" },
  }),
  Retail: pack({
    label: "Retail",
    summary: "Shop floor and stockroom with open, replenish, and close jobs.",
    defaultStart: "08:30",
    roles: ["Cashier", "Sales assistant", "Stock controller", "Store manager"],
    departments: ["Shop floor", "Stockroom"],
    zones: [
      { name: "Shop entrance", code: "ENTRANCE" },
      { name: "Stockroom", code: "STOCK" },
    ],
    jobs: [
      { title: "Open store", reference: "RTL-OPEN" },
      { title: "Replenish floor", reference: "RTL-REPL" },
      { title: "Close and reconcile", reference: "RTL-CLOSE" },
    ],
    assets: [{ name: "Cash drawer key", tag: "CASH-KEY" }],
    policy: { dayStart: "08:30", dayEnd: "18:00", weeklyHours: "45", lunchAllowanceMinutes: "45" },
  }),
  Security: pack({
    label: "Security",
    summary: "Gate, patrol, and control room with visitor-ready access zones.",
    defaultStart: "06:00",
    roles: ["Gate guard", "Patrol officer", "Control room", "Shift commander"],
    departments: ["Access control", "Patrols"],
    zones: [
      { name: "Main gate", code: "GATE-MAIN" },
      { name: "Control room", code: "CCR" },
      { name: "Patrol yard", code: "PATROL" },
    ],
    jobs: [
      { title: "Shift handover", reference: "SEC-HO" },
      { title: "Perimeter patrol", reference: "SEC-PAT" },
      { title: "Visitor escort", reference: "SEC-VIS" },
    ],
    assets: [
      { name: "Patrol radio", tag: "RADIO-1" },
      { name: "Torch kit", tag: "TORCH-1" },
    ],
    policy: {
      dayStart: "06:00",
      dayEnd: "18:00",
      weeklyHours: "48",
      lunchAllowanceMinutes: "30",
      day0: "on",
      day6: "on",
    },
  }),
  Factory: pack({
    label: "Factory",
    summary: "Production floor and stores with shift and maintenance starters.",
    defaultStart: "06:00",
    roles: ["Machine operator", "Quality controller", "Maintenance tech", "Line supervisor"],
    departments: ["Production", "Quality", "Maintenance"],
    zones: [
      { name: "Factory entrance", code: "FACT-IN" },
      { name: "Production floor", code: "PROD" },
      { name: "Raw stores", code: "STORES" },
    ],
    jobs: [
      { title: "Line start checklist", reference: "PROD-START" },
      { title: "Quality sample run", reference: "QC-SAMP" },
      { title: "Maintenance callout", reference: "MNT-CALL" },
    ],
    assets: [{ name: "Torque wrench set", tag: "TOOL-TQ" }],
    policy: { dayStart: "06:00", dayEnd: "14:00", weeklyHours: "45", lunchAllowanceMinutes: "30" },
  }),
  Office: pack({
    label: "Office",
    summary: "Reception and workspace zones with admin job starters.",
    defaultStart: "08:00",
    roles: ["Administrator", "Reception", "Operations", "Manager"],
    departments: ["Administration", "Operations"],
    zones: [
      { name: "Reception", code: "RECEPTION" },
      { name: "Office floor", code: "FLOOR" },
    ],
    jobs: [
      { title: "Front desk open", reference: "ADM-OPEN" },
      { title: "Courier handover", reference: "ADM-COUR" },
    ],
    assets: [{ name: "Visitor badge pack", tag: "BADGE-VIS" }],
    policy: { dayStart: "08:00", dayEnd: "17:00", weeklyHours: "40", lunchAllowanceMinutes: "60" },
  }),
  Cleaning: pack({
    label: "Cleaning",
    summary: "Site entry and store with route and deep-clean job starters.",
    defaultStart: "05:00",
    roles: ["Cleaner", "Supervisor", "Site lead"],
    departments: ["Sites", "Stores"],
    zones: [
      { name: "Client entrance", code: "CLIENT" },
      { name: "Cleaning store", code: "C-STORE" },
    ],
    jobs: [
      { title: "Morning route", reference: "CLN-AM" },
      { title: "Deep clean area", reference: "CLN-DEEP" },
      { title: "Consumables restock", reference: "CLN-STOCK" },
    ],
    assets: [{ name: "Site keys", tag: "KEYS-SITE" }],
    policy: { dayStart: "05:00", dayEnd: "14:00", weeklyHours: "45", lunchAllowanceMinutes: "30", lateGraceMinutes: "5" },
  }),
  Other: pack({
    label: "Other",
    summary: "General workforce starter with one access zone and standard hours.",
    roles: ["Staff", "Supervisor", "Manager"],
    departments: ["Operations"],
    zones: [{ name: "Main entrance", code: "MAIN" }],
    jobs: [
      { title: "Daily operations", reference: "OPS-DAY" },
      { title: "Site visit", reference: "OPS-VISIT" },
    ],
    assets: [],
  }),
};

export function industryPack(industry) {
  return INDUSTRY_PACKS[industry] || INDUSTRY_PACKS.Other;
}

/**
 * Additive apply: creates missing roles/departments/zones/job drafts/assets,
 * sets payroll + default start when requested, records template on company.
 */
export async function applyIndustryTemplate(db, companyId, industry, {
  actorUserId = null,
  forcePolicy = false,
} = {}) {
  const pack = industryPack(industry);
  const now = new Date().toISOString();
  const summary = {
    industry: pack.id,
    roles: 0,
    departments: 0,
    zones: 0,
    jobs: 0,
    assets: 0,
    policy: false,
    defaultStart: false,
  };

  for (const name of pack.departments) {
    if (await ensureNamed(db, "departments", companyId, name)) summary.departments += 1;
  }
  for (const name of pack.roles) {
    if (await ensureNamed(db, "roles", companyId, name)) summary.roles += 1;
  }

  const site = await ensureMainSite(db, companyId);
  const existingZones = await db.prepare("SELECT name FROM zones WHERE company_id = ?").bind(companyId).all();
  const zoneNames = new Set((existingZones.results ?? []).map((row) => String(row.name).toLowerCase()));
  for (const zone of pack.zones) {
    if (zoneNames.has(String(zone.name).toLowerCase())) continue;
    await createZone(db, companyId, { siteId: site.id, name: zone.name, code: zone.code });
    summary.zones += 1;
  }

  const existingJobs = await db
    .prepare("SELECT title FROM assignments WHERE company_id = ? AND type = 'job' AND status = 'draft'")
    .bind(companyId)
    .all();
  const jobTitles = new Set((existingJobs.results ?? []).map((row) => String(row.title).toLowerCase()));
  for (const job of pack.jobs) {
    if (jobTitles.has(String(job.title).toLowerCase())) continue;
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO assignments
         (id, company_id, subject_id, type, reference, title, status, metadata_json, created_at, updated_at)
         VALUES (?, ?, NULL, 'job', ?, ?, 'draft', ?, ?, ?)`,
      )
      .bind(id, companyId, job.reference || null, job.title, JSON.stringify({ industryTemplate: pack.id }), now, now)
      .run();
    summary.jobs += 1;
  }

  const existingAssets = await db.prepare("SELECT name FROM assets WHERE company_id = ?").bind(companyId).all();
  const assetNames = new Set((existingAssets.results ?? []).map((row) => String(row.name).toLowerCase()));
  for (const asset of pack.assets) {
    if (assetNames.has(String(asset.name).toLowerCase())) continue;
    await createAsset(db, companyId, { name: asset.name, tag: asset.tag, actorUserId });
    summary.assets += 1;
  }

  const policyRow = await db.prepare("SELECT company_id FROM pay_policies WHERE company_id = ?").bind(companyId).first();
  if (!policyRow || forcePolicy) {
    const { savePayPolicy } = await import("./platform.js");
    await savePayPolicy(db, companyId, pack.policy);
    summary.policy = true;
  }

  const company = await db.prepare("SELECT default_start, industry_template FROM companies WHERE id = ?").bind(companyId).first();
  if (!company?.default_start || company.default_start === "08:00" || forcePolicy) {
    await db.prepare("UPDATE companies SET default_start = ? WHERE id = ?").bind(pack.defaultStart, companyId).run();
    summary.defaultStart = true;
  }

  await db
    .prepare("UPDATE companies SET industry = ?, industry_template = ?, industry_template_applied_at = ? WHERE id = ?")
    .bind(pack.id, pack.id, now, companyId)
    .run();

  await db
    .prepare(
      `INSERT INTO audit_events
       (id, company_id, actor_user_id, actor_subject_id, subject_id, entity_type, entity_id, event_name, method, correlation_id, payload_json, created_at)
       VALUES (?, ?, ?, NULL, NULL, 'company', ?, 'industry_template.applied', 'admin-session', ?, ?, ?)`,
    )
    .bind(crypto.randomUUID(), companyId, actorUserId, companyId, crypto.randomUUID(), JSON.stringify(summary), now)
    .run();

  return { pack, summary };
}

async function ensureNamed(db, table, companyId, name) {
  const clean = String(name || "").trim().slice(0, 80);
  if (!clean) return false;
  const existing = await db.prepare(`SELECT id FROM ${table} WHERE company_id = ? AND name = ?`).bind(companyId, clean).first();
  if (existing) return false;
  await db
    .prepare(`INSERT INTO ${table} (id, company_id, name) VALUES (?, ?, ?)`)
    .bind(crypto.randomUUID(), companyId, clean)
    .run();
  return true;
}
