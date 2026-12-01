/** Business commercial terms for Clok It / Red Face. Amounts for Paystack are in ZAR cents. */
export const PRICING = {
  setupZarCents: 1_500_000,
  setupZar: "R15,000",
  setupUsd: "$850",
  /** Included seats in setup + base monthly maintenance. */
  includedSeats: 10,
  /** Monthly maintenance per employee seat (compulsory). */
  perSeatZarCents: 20_000,
  perSeatZar: "R200",
  /** Base monthly = 10 × R200. */
  subZarCents: 200_000,
  subZar: "R2,000",
  subUsd: "$115",
  cardZarCents: 15_000,
  cardZar: "R150",
  cardSetupZarCents: 15_000,
  cardSetupZar: "R150",
  currency: "ZAR",
};

/** What setup + compulsory monthly maintenance includes for each business. */
export const PACKAGE_INCLUDES = [
  "NFC access card for each employee in the package",
  "Business card for the company",
  "Google review card / kit for the business",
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

/** Seats billed for monthly maintenance (never below the included package). */
export function billedSeats(activeEmployees = PRICING.includedSeats) {
  const n = Math.max(0, Number(activeEmployees) || 0);
  return Math.max(PRICING.includedSeats, n);
}

/** Monthly maintenance in ZAR cents for the current seat count. */
export function monthlyZarCents(activeEmployees = PRICING.includedSeats) {
  return billedSeats(activeEmployees) * PRICING.perSeatZarCents;
}

export function monthlyZarLabel(activeEmployees = PRICING.includedSeats) {
  const cents = monthlyZarCents(activeEmployees);
  const rands = (cents / 100).toLocaleString("en-ZA", { maximumFractionDigits: 0 });
  return `R${rands}`;
}

export function subscriptionProductLabel(activeEmployees = PRICING.includedSeats) {
  const seats = billedSeats(activeEmployees);
  if (seats <= PRICING.includedSeats) {
    return `${PRICING.subUsd} / mo · ${PRICING.subZar} (for ${PRICING.includedSeats} employees)`;
  }
  return `${monthlyZarLabel(seats)} / mo · ${seats} × ${PRICING.perSeatZar}`;
}

export function packageIncludesHtml(escapeHtml = (v) => String(v ?? "")) {
  return PACKAGE_INCLUDES.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

export function packageIncludesText() {
  return PACKAGE_INCLUDES.join("; ");
}
