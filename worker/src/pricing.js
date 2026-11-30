/** Business commercial terms for Try Clock In / Red Face. Amounts for Paystack are in ZAR cents. */
export const PRICING = {
  setupZarCents: 1_500_000,
  setupZar: "R15,000",
  setupUsd: "$850",
  subZarCents: 150_000,
  subZar: "R1,500",
  subUsd: "$85",
  cardZarCents: 15_000,
  cardZar: "R150",
  cardSetupZarCents: 15_000,
  cardSetupZar: "R150",
  currency: "ZAR",
};

/** What setup + monthly maintenance includes for each business. */
export const PACKAGE_INCLUDES = [
  "NFC access cards for employees",
  "Business cards for the company",
  "Google review kit for the business",
  "QR clock-in and login system",
  "Monthly report per employee: time worked and salary linked to that person",
  "Face clocking, stations, attendance board, and payroll-ready exports",
];

export function isComplimentaryEmail(email) {
  return String(email || "").trim().toLowerCase().endsWith("@redface.co.za");
}

export function isComplimentaryCompany(company) {
  if (!company) return false;
  if (isComplimentaryEmail(company.contact_email)) return true;
  return /^red face\b/i.test(String(company.name || ""));
}

export function setupProductLabel() {
  return `${PRICING.setupZar} / ${PRICING.setupUsd}`;
}

export function subscriptionProductLabel() {
  return `${PRICING.subUsd} / mo · ${PRICING.subZar}`;
}

export function packageIncludesHtml(escapeHtml = (v) => String(v ?? "")) {
  return PACKAGE_INCLUDES.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

export function packageIncludesText() {
  return PACKAGE_INCLUDES.join("; ");
}
