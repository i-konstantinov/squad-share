import { parseEuroAmountToCents } from './parse-euro-amount';

describe('parseEuroAmountToCents', () => {
  it.each([
    ['12.50', 1250],
    ['12,50', 1250],
    ['12.5', 1250],
    ['12', 1200],
    ['0.05', 5],
    ['19.99', 1999], // parseFloat('19.99') * 100 is 1998.9999999999998
    ['0.29', 29], // parseFloat('0.29') * 100 is 28.999999999999996
    ['  8.40 ', 840],
    ['999999999.99', 99999999999],
  ])('converts "%s" to %i cents', (input, cents) => {
    expect(parseEuroAmountToCents(input)).toBe(cents);
  });

  it('returns 0 for a zero amount, leaving the "must be positive" rule to the caller', () => {
    expect(parseEuroAmountToCents('0.00')).toBe(0);
  });

  it.each(['', 'abc', '12.345', '12.', '.50', '-5', '1,250.00', '1 250', '12€', '1e3', '1234567890'])(
    'rejects "%s"',
    (input) => {
      expect(parseEuroAmountToCents(input)).toBeNull();
    },
  );
});
