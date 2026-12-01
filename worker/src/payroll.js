import { BRAND } from "./brand.js";
import { minutesInZone } from "./clock.js";

export const DEFAULT_POLICY = {
  workDays: [1, 2, 3, 4, 5],
  dayStart: "08:00",
  dayEnd: "17:00",
  weeklyMinutes: 45 * 60,
  lunchAllowanceMinutes: 60,
  lateGraceMinutes: 10,
  overtimeMultiplier: 1.5,
  deductLate: true,
  deductExtraBreak: true,
  deductAbsence: true,
};

export function rands(cents) {
  const amount = Number(cents) || 0;
  const sign = amount < 0 ? "-" : "";
  const absolute = Math.abs(Math.round(amount));
  return `${sign}R${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

export function monthDates(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!match) return [];
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const dates = [];
  const cursor = new Date(Date.UTC(year, monthIndex, 1));
  while (cursor.getUTCMonth() === monthIndex) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function summariseDay(events) {
  const ordered = [...events].sort((left, right) => String(left.occurred_at).localeCompare(String(right.occurred_at)));
  let worked = 0;
  let breaks = 0;
  let openAt = null;
  let lastOut = null;
  let firstIn = null;
  for (const event of ordered) {
    if (event.event_type === "CLOCK_IN") {
      if (lastOut) breaks += Math.max(0, (Date.parse(event.occurred_at) - Date.parse(lastOut)) / 60000);
      if (!firstIn) firstIn = event;
      openAt = event.occurred_at;
    } else if (event.event_type === "CLOCK_OUT" && openAt) {
      worked += Math.max(0, (Date.parse(event.occurred_at) - Date.parse(openAt)) / 60000);
      lastOut = event.occurred_at;
      openAt = null;
    }
  }
  return { worked: Math.round(worked), breaks: Math.round(breaks), firstIn, lastOut };
}

function clockMinutes(value) {
  const [hour, minute] = String(value ?? "00:00").split(":");
  return Number(hour) * 60 + Number(minute);
}

export function estimateMonth({ employee, dates, events, leaveDates, policy, pay, timeZone, today }) {
  const rules = { ...DEFAULT_POLICY, ...policy };
  const dailyExpected = Math.max(1, Math.round(rules.weeklyMinutes / Math.max(1, rules.workDays.length)));
  const hourlyCents = pay?.pay_type === "hourly"
    ? pay.amount_cents
    : pay?.amount_cents
      ? Math.round(pay.amount_cents / ((rules.weeklyMinutes / 60) * 4.333))
      : 0;
  let worked = 0;
  let overtime = 0;
  let late = 0;
  let absences = 0;
  let lunch = 0;
  let extraBreak = 0;
  let early = 0;
  for (const date of dates) {
    if (!rules.workDays.includes(new Date(`${date}T12:00:00Z`).getUTCDay())) continue;
    if (date > today) continue;
    const away = leaveDates.has(date);
    const summary = summariseDay(events.filter((event) => event.work_date === date));
    if (!summary.firstIn) {
      if (!away) absences += 1;
      continue;
    }
    worked += summary.worked;
    overtime += Math.max(0, summary.worked - dailyExpected);
    lunch += summary.breaks;
    extraBreak += Math.max(0, summary.breaks - rules.lunchAllowanceMinutes);
    late += Math.max(0, minutesInZone(new Date(summary.firstIn.occurred_at), timeZone) - clockMinutes(rules.dayStart) - rules.lateGraceMinutes);
    if (summary.lastOut) early += Math.max(0, clockMinutes(rules.dayEnd) - minutesInZone(new Date(summary.lastOut), timeZone));
  }
  const ordinary = Math.max(0, worked - overtime);
  const basic = pay?.pay_type === "monthly" ? (pay.amount_cents || 0) : Math.round((ordinary / 60) * hourlyCents);
  const overtimePay = Math.round((overtime / 60) * hourlyCents * rules.overtimeMultiplier);
  const lateDeduction = rules.deductLate ? Math.round((late / 60) * hourlyCents) : 0;
  const breakDeduction = rules.deductExtraBreak ? Math.round((extraBreak / 60) * hourlyCents) : 0;
  const absenceDeduction = rules.deductAbsence ? Math.round(absences * (dailyExpected / 60) * hourlyCents) : 0;
  return {
    employeeId: employee.id,
    name: `${employee.first_name} ${employee.last_name}`,
    number: employee.employee_number ?? "",
    workedMinutes: worked,
    overtimeMinutes: overtime,
    lateMinutes: late,
    absences,
    lunchMinutes: lunch,
    extraBreakMinutes: extraBreak,
    earlyMinutes: early,
    basic,
    overtimePay,
    lateDeduction,
    breakDeduction,
    absenceDeduction,
    net: basic + overtimePay - lateDeduction - breakDeduction - absenceDeduction,
    configured: Boolean(pay?.amount_cents),
  };
}

export function reportCsv(report) {
  const header = ["Employee", "Number", "Hours", "Overtime hours", "Late minutes", "Absences", "Lunch minutes", "Extra break minutes", "Early minutes", "Basic", "Overtime", "Late adjustment", "Break adjustment", "Absence adjustment", "Estimated net"];
  const lines = report.rows.map((row) => [
    row.name, row.number, (row.workedMinutes / 60).toFixed(2), (row.overtimeMinutes / 60).toFixed(2), row.lateMinutes, row.absences,
    row.lunchMinutes, row.extraBreakMinutes, row.earlyMinutes, rands(row.basic), rands(row.overtimePay), rands(row.lateDeduction), rands(row.breakDeduction), rands(row.absenceDeduction), rands(row.net),
  ]);
  return [header, ...lines].map((cells) => cells.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
}

export function reportHtml({ report, company }) {
  const hours = report.rows.reduce((sum, row) => sum + row.workedMinutes, 0) / 60;
  const rows = report.rows.map((row) => `<tr><td>${escapeHtml(row.name)}<br><small>${escapeHtml(row.number)}</small></td><td>${(row.workedMinutes / 60).toFixed(1)}</td><td>${(row.overtimeMinutes / 60).toFixed(1)}</td><td>${row.lateMinutes}</td><td>${row.absences}</td><td>${escapeHtml(rands(row.basic))}</td><td>${escapeHtml(rands(row.overtimePay))}</td><td>${row.configured ? escapeHtml(rands(row.net)) : "Rate not set"}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(company)} ${escapeHtml(report.month)}</title><style>
    :root { --ink:#14110f; --muted:#6b6560; --line:#e8e2db; --red:#ff2a3a; --paper:#fbf8f4; }
    body { margin:0; font-family:"Iowan Old Style",Palatino,"Palatino Linotype",Georgia,serif; color:var(--ink); background:var(--paper); }
    header { background:linear-gradient(145deg,#0c0b0a 0%,#1a1513 55%,#2a1214 100%); color:#f6f4f2; padding:40px 44px 36px; }
    .brand { display:flex; gap:12px; align-items:center; margin:0 0 22px; letter-spacing:.12em; font-size:13px; font-weight:650; font-family:ui-sans-serif,system-ui,sans-serif; }
    .brand img { height:40px; width:auto; border-radius:0; box-shadow:none; background:transparent; }
    .brand em { color:var(--red); font-style:normal; }
    .brand small { display:block; margin-top:4px; letter-spacing:.16em; color:#8f8880; font-size:10px; font-weight:500; }
    h1 { margin:0 0 8px; font-size:34px; letter-spacing:-.03em; font-weight:600; }
    header p { margin:0; color:#b7b1ab; font-size:15px; line-height:1.5; max-width:42rem; }
    .meta { display:flex; flex-wrap:wrap; gap:18px 28px; margin:22px 0 0; font-family:ui-sans-serif,system-ui,sans-serif; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:#cfc8c0; }
    .meta strong { display:block; margin-top:4px; font-size:18px; letter-spacing:0; text-transform:none; color:#fff; }
    main { padding:36px 44px 56px; }
    table { width:100%; border-collapse:collapse; background:#fff; border:1px solid var(--line); }
    th { text-align:left; font-family:ui-sans-serif,system-ui,sans-serif; font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); border-bottom:2px solid var(--ink); padding:14px 12px; background:#f3efe9; }
    td { padding:14px 12px; border-bottom:1px solid var(--line); vertical-align:top; }
    small { color:var(--muted); font-family:ui-sans-serif,system-ui,sans-serif; }
    footer { padding:0 44px 40px; color:var(--muted); font-size:13px; line-height:1.5; }
  </style></head><body>
  <header>
    <div class="brand"><img src="${BRAND.logoLargeUrl}" height="40" alt="${escapeHtml(BRAND.product)}"></div>
    <h1>${escapeHtml(company)}</h1>
    <p>${escapeHtml(report.month)} · ${escapeHtml(report.status)} estimate. Built from clock events. This is not a wage payment.</p>
    <div class="meta"><div>People<strong>${report.rows.length}</strong></div><div>Hours<strong>${hours.toFixed(1)}</strong></div><div>Status<strong>${escapeHtml(report.status)}</strong></div></div>
  </header>
  <main><table><thead><tr><th>Employee</th><th>Hours</th><th>Overtime</th><th>Late min</th><th>Absent</th><th>Basic</th><th>OT pay</th><th>Estimated net</th></tr></thead><tbody>${rows || "<tr><td colspan='8'>No employees.</td></tr>"}</tbody></table>
  ${(report.assignmentHours || []).length ? `<h2 style="margin:36px 0 12px;font-size:22px;letter-spacing:-.02em;">Hours by job</h2><table><thead><tr><th>Job</th><th>Employee</th><th>Hours</th></tr></thead><tbody>${report.assignmentHours.map((row) => `<tr><td>${escapeHtml(row.title)}${row.reference ? `<br><small>${escapeHtml(row.reference)}</small>` : ""}</td><td>${escapeHtml(row.subjectName || "")}</td><td>${(row.workedMinutes / 60).toFixed(1)}</td></tr>`).join("")}</tbody></table>` : ""}
  </main>
  <footer>Clok It by Red Face · attendance proof for ${escapeHtml(company)}. Estimates only.</footer>
  </body></html>`;
}

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function reportPdf(report, company = "Clok It") {
  const marginX = 40;
  const lineHeight = 14;
  const rowsPerPage = 34;
  const hours = report.rows.reduce((sum, row) => sum + row.workedMinutes, 0) / 60;
  const headerLines = [
    { text: "CLOK IT  ·  RED FACE", size: 11, color: "1 0.16 0.23" },
    { text: String(company), size: 18, color: "1 1 1" },
    { text: `${report.month}  ·  ${report.status} estimate  ·  ${report.rows.length} people  ·  ${hours.toFixed(1)} hours`, size: 10, color: "0.78 0.75 0.72" },
    { text: "Estimated attendance and payroll. This is not a wage payment.", size: 9, color: "0.7 0.68 0.65" },
  ];
  const bodyRows = report.rows.flatMap((row) => [
    { text: `${row.number}  ${row.name}`, size: 11, color: "0.08 0.07 0.06" },
    {
      text: `Hours ${(row.workedMinutes / 60).toFixed(1)}   OT ${(row.overtimeMinutes / 60).toFixed(1)}   Late ${row.lateMinutes}m   Absent ${row.absences}   Lunch ${row.lunchMinutes}m`,
      size: 9,
      color: "0.35 0.32 0.3",
    },
    {
      text: `Basic ${rands(row.basic)}   OT pay ${rands(row.overtimePay)}   Adjustments ${rands(-(row.lateDeduction + row.breakDeduction + row.absenceDeduction))}   Estimated net ${row.configured ? rands(row.net) : "rate not set"}`,
      size: 9,
      color: "0.12 0.1 0.09",
    },
    { text: " ", size: 8, color: "1 1 1" },
  ]);
  const pages = [];
  for (let offset = 0; offset < Math.max(bodyRows.length, 1); offset += rowsPerPage) {
    pages.push(bodyRows.slice(offset, offset + rowsPerPage));
  }
  if (!pages.length) pages.push([]);

  const streams = pages.map((pageRows, pageIndex) => {
    const commands = [];
    commands.push("0.05 0.04 0.04 rg", "0 742 595 100 re", "f");
    commands.push("0.16 0.07 0.08 rg", "0 742 595 4 re", "f");
    let y = 800;
    commands.push("BT");
    for (const line of headerLines) {
      commands.push(`${line.color} rg`, `/F1 ${line.size} Tf`, `1 0 0 1 ${marginX} ${y} Tm`, `(${pdfText(line.text)}) Tj`);
      y -= line.size + 6;
    }
    commands.push("ET");
    y = 720;
    commands.push("0.92 0.9 0.87 rg", `${marginX} ${y} 515 1 re`, "f");
    y -= 18;
    commands.push("BT");
    for (const line of pageRows) {
      commands.push(`${line.color} rg`, `/F1 ${line.size} Tf`, `1 0 0 1 ${marginX} ${y} Tm`, `(${pdfText(line.text)}) Tj`);
      y -= lineHeight;
      if (y < 56) break;
    }
    commands.push("ET");
    commands.push("0.55 0.52 0.5 rg", "BT", "/F1 8 Tf", `1 0 0 1 ${marginX} 36 Tm`, `(${pdfText(`Page ${pageIndex + 1} of ${pages.length}  ·  Clok It by Red Face  ·  estimates only`)}) Tj`, "ET");
    return commands.join("\n");
  });

  const objects = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const kidRefs = streams.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
  objects.push(`<< /Type /Pages /Count ${streams.length} /Kids [${kidRefs}] >>`);
  streams.forEach((stream, i) => {
    const pageObj = 3 + i * 2;
    const contentObj = pageObj + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${contentObj} 0 R /Resources << /Font << /F1 ${3 + streams.length * 2} 0 R >> >> >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}

function pdfText(value) {
  return String(value ?? "").replace(/[^\x20-\x7E]/g, " ").replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}
