/**
 * Whole euros (up to 9 digits) with an optional 1–2 digit fraction, using "." or ",".
 * Accepts "12", "12.5", "12.50", "12,50". Rejects "12.", ".5", "12.345", "1,250.00", "-3".
 * Nine digits keep every result well inside the safe integer range.
 */
const EURO_AMOUNT = /^(\d{1,9})(?:[.,](\d{1,2}))?$/;

/**
 * Converts a euro amount typed by the user into integer cents: "12.50" → 1250.
 *
 * The text is validated and split into its euro and cent digits, which are combined
 * with integer arithmetic, so no floating-point value is involved
 * (unlike `Math.round(parseFloat('19.99') * 100)`).
 *
 * @returns the amount in cents (0 for "0" or "0.00"), or `null` if the text is not a valid amount.
 */
export function parseEuroAmountToCents(input: string): number | null {
  const match = EURO_AMOUNT.exec(input.trim());
  if (!match) {
    return null;
  }

  const [, euros, fraction = ''] = match;
  return Number(euros) * 100 + Number(fraction.padEnd(2, '0'));
}
