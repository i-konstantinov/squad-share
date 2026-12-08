import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { SettlementPropositions } from './settlement-propositions';

describe('SettlementPropositions', () => {
  let fixture: ComponentFixture<SettlementPropositions>;
  let element: HTMLElement;
  let store: SquadShareStore;

  const rows = () => Array.from(element.querySelectorAll('li'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SettlementPropositions] }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    fixture = TestBed.createComponent(SettlementPropositions);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows who pays whom and how much for every proposition', () => {
    const names = new Map(store.members().map((m) => [m.id, m.name]));
    const money = new MoneyPipe();
    const settlements = store.settlements();

    expect(settlements.length).toBeGreaterThan(0);
    expect(rows().length).toBe(settlements.length);

    settlements.forEach((s, i) => {
      const text = rows()[i].textContent?.replace(/\s+/g, ' ') ?? '';
      expect(text).toContain(`${names.get(s.fromMemberId)} pays ${names.get(s.toMemberId)}`);
      expect(text).toContain(money.transform(s.amountCents));
    });
  });

  it('offers no actions, because propositions are not recorded payments', () => {
    expect(element.querySelector('button')).toBeNull();
  });

  it('shows an empty state when everyone is settled', async () => {
    store.clearExpenses();
    await fixture.whenStable();

    expect(rows().length).toBe(0);
    expect(element.textContent).toContain('Everyone is settled');
  });
});
