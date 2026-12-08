import { MoneyPipe } from './money.pipe';

describe('MoneyPipe', () => {
  const pipe = new MoneyPipe();

  it('formats integer cents as currency', () => {
    expect(pipe.transform(1234)).toBe('€12.34');
    expect(pipe.transform(5)).toBe('€0.05');
    expect(pipe.transform(0)).toBe('€0.00');
  });

  it('shows the sign of non-zero amounts in signed mode', () => {
    expect(pipe.transform(5967, 'signed')).toBe('+€59.67');
    expect(pipe.transform(-3934, 'signed')).toBe('-€39.34');
    expect(pipe.transform(0, 'signed')).toBe('€0.00');
  });
});
