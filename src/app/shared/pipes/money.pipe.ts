import { Pipe, PipeTransform } from '@angular/core';

/** Display currency for every amount in the app. Amounts are stored as integer cents. */
export const CURRENCY_CODE = 'EUR';

const plainFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY_CODE,
});

const signedFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY_CODE,
  signDisplay: 'exceptZero',
});

/**
 * Formats an integer-cent amount as currency: `1234 | money` → "€12.34".
 * Pass `'signed'` to always show the sign of non-zero amounts: "+€12.34", "-€12.34".
 */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amountCents: number, display: 'plain' | 'signed' = 'plain'): string {
    const format = display === 'signed' ? signedFormat : plainFormat;
    return format.format(amountCents / 100);
  }
}
