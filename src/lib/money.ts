/**
 * Money handling helpers.
 *
 * Internal representation: integer cents (e.g. S/ 1,250.50 -> 125050).
 * This avoids any float precision issues when calculating totals,
 * taxes, discounts and margins.
 */

/** Convert a value in cents (integer) to a number with 2 decimals (S/ 1250.50). */
export function centsToNumber(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Parse a user-typed money string into cents.
 * Accepts: "1250", "1,250.50", "1250.5", "S/ 1,250.50", "1.250,50" (European)
 * Returns null if invalid.
 */
export function parseMoneyToCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  const cleaned = input
    .replace(/[^\d.,-]/g, "") // strip currency, letters, spaces
    .trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma > -1 && lastDot > -1) {
    // both separators present: the LAST one is the decimal
    if (lastComma > lastDot) {
      // European: thousands=. decimal=,
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      // US: thousands=, decimal=.
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (lastComma > -1) {
    // only comma: treat as decimal if there are <=2 digits after it
    const afterComma = cleaned.length - lastComma - 1;
    if (afterComma <= 2) {
      normalized = cleaned.replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (lastDot > -1) {
    // only dot: treat as decimal if <=2 digits after
    const afterDot = cleaned.length - lastDot - 1;
    if (afterDot > 2) {
      // it's a thousands separator: "1.250" => 1250
      normalized = cleaned.replace(/\./g, "");
    }
  }

  const num = parseFloat(normalized);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100);
}

/** Format cents as "S/ 1,250.50" for display. */
export function formatPEN(cents: number): string {
  const value = centsToNumber(cents);
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(value);
}

/**
 * Calculate IGV (Peru VAT, 18%) on a base amount in cents.
 * Returns IGV amount in cents.
 */
export function calcIGV(baseCents: number, rate = 0.18): number {
  return Math.round(baseCents * rate);
}

/**
 * Given a total that INCLUDES IGV, split it into base + IGV.
 * Useful when prices are stored "with tax included".
 */
export function splitFromTotal(totalCents: number, rate = 0.18) {
  const base = Math.round(totalCents / (1 + rate));
  const igv = totalCents - base;
  return { base, igv, total: totalCents };
}
