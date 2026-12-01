/** Opt-in branded operational alerts (Phase 8). */

import { sendOpsAlert } from "./mail.js";

export function scheduleClockAlerts(ctx, env, {
  companyId,
  employee,
  eventType,
  method,
  timeLabel,
  workDate,
  occurredAt,
}) {
  const run = maybeSendClockAlerts(env, {
    companyId,
    employee,
    eventType,
    method,
    timeLabel,
    workDate,
    occurredAt,
  }).catch((error) => {
    console.log(JSON.stringify({ event: "ops_alert_failed", kind: "clock", error: String(error?.message || error) }));
  });
  if (ctx?.waitUntil) ctx.waitUntil(run);
  else return run;
}

export function scheduleApprovalAlert(ctx, env, {
  companyId,
  assignment,
  stage,
  decision = "",
}) {
  const run = maybeSendApprovalAlert(env, { companyId, assignment, stage, decision }).catch((error) => {
    console.log(JSON.stringify({ event: "ops_alert_failed", kind: "approval", error: String(error?.message || error) }));
  });
  if (ctx?.waitUntil) ctx.waitUntil(run);
  else return run;
}

async function companyAlertPrefs(db, companyId) {
  return db
    .prepare(
      `SELECT name, contact_email, default_start,
              COALESCE(notify_clock, 0) AS notify_clock,
              COALESCE(notify_late, 1) AS notify_late,
              COALESCE(notify_approval, 1) AS notify_approval
       FROM companies WHERE id = ?`,
    )
    .bind(companyId)
    .first();
}

async function maybeSendClockAlerts(env, payload) {
  if (!env.MAIL_API_TOKEN) return;
  const company = await companyAlertPrefs(env.DB, payload.companyId);
  if (!company?.contact_email) return;
  const name = `${payload.employee.first_name || ""} ${payload.employee.last_name || ""}`.trim() || "Employee";
  const number = payload.employee.employee_number || "";
  const verb = payload.eventType === "CLOCK_OUT" ? "Clocked out" : "Clocked in";

  if (Number(company.notify_clock) === 1) {
    await sendOpsAlert(env, {
      to: company.contact_email,
      companyName: company.name,
      title: `${verb} · ${name}`,
      summary: `${name} (${number}) ${verb.toLowerCase()} via ${payload.method} at ${payload.timeLabel} on ${payload.workDate}.`,
      rows: [
        ["Person", `${name} · ${number}`],
        ["Event", verb],
        ["Method", String(payload.method || "")],
        ["When", `${payload.workDate} ${payload.timeLabel}`],
      ],
    });
  }

  if (Number(company.notify_late) === 1 && payload.eventType === "CLOCK_IN") {
    const start = String(company.default_start || "08:00");
    if (isLate(payload.timeLabel, start, 5)) {
      await sendOpsAlert(env, {
        to: company.contact_email,
        companyName: company.name,
        title: `Late clock-in · ${name}`,
        summary: `${name} (${number}) clocked in at ${payload.timeLabel}. Company day start is ${start}.`,
        rows: [
          ["Person", `${name} · ${number}`],
          ["Clock-in", payload.timeLabel],
          ["Day start", start],
          ["Date", payload.workDate],
        ],
      });
    }
  }
}

async function maybeSendApprovalAlert(env, { companyId, assignment, stage, decision }) {
  if (!env.MAIL_API_TOKEN) return;
  const company = await companyAlertPrefs(env.DB, companyId);
  if (!company?.contact_email || Number(company.notify_approval) !== 1) return;
  const title = assignment?.title || assignment?.reference || "Job";
  const label = stage === "requested"
    ? `Approval needed · ${title}`
    : `Approval ${decision || "updated"} · ${title}`;
  await sendOpsAlert(env, {
    to: company.contact_email,
    companyName: company.name,
    title: label,
    summary: stage === "requested"
      ? `A job is waiting for approval in ${company.name}.`
      : `Job decision recorded: ${decision || "updated"}.`,
    rows: [
      ["Job", title],
      ["Status", assignment?.status || ""],
      ["Stage", stage],
      ...(decision ? [["Decision", decision]] : []),
    ],
    ctaHref: `${(env.PUBLIC_ORIGIN || "https://tryclockin.co.za").replace(/\/$/, "")}/app/jobs/${assignment?.id || ""}`,
    ctaLabel: "Open job",
  });
}

function isLate(timeLabel, dayStart, graceMinutes = 5) {
  const punch = toMinutes(timeLabel);
  const start = toMinutes(dayStart);
  if (punch == null || start == null) return false;
  return punch > start + graceMinutes;
}

function toMinutes(value) {
  const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
