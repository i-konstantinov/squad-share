import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { MemberBalances } from './member-balances';

describe('MemberBalances', () => {
  let fixture: ComponentFixture<MemberBalances>;
  let element: HTMLElement;
  let store: SquadShareStore;

  const rows = () => Array.from(element.querySelectorAll('li'));
  const rowFor = (name: string) =>
    rows().find((li) => li.querySelector('p')?.textContent?.includes(name)) as HTMLLIElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MemberBalances],
      providers: [provideRouter([])],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    store.selectMember(DEMO_MEMBERS[0].id); // Anna

    fixture = TestBed.createComponent(MemberBalances);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows one row per member', () => {
    expect(rows().length).toBe(DEMO_MEMBERS.length);
  });

  it('labels each balance with a direction and a signed amount', () => {
    // Demo data: Anna +59.67, Ben +25.67, Clara -39.34, John -46.00, Emma 0.
    expect(rowFor('Anna').textContent).toContain('Receives');
    expect(rowFor('Anna').textContent).toContain('+€59.67');

    expect(rowFor('Clara').textContent).toContain('Owes');
    expect(rowFor('Clara').textContent).toContain('-€39.34');

    expect(rowFor('Emma').textContent).toContain('Settled');
    expect(rowFor('Emma').textContent).toContain('€0.00');
  });

  it('colors the status label by balance direction', () => {
    const label = (name: string) => rowFor(name).querySelector('span.rounded-full') as HTMLElement;

    expect(label('Anna').classList).toContain('bg-emerald-100');
    expect(label('Clara').classList).toContain('bg-rose-100');
    expect(label('Emma').classList).toContain('bg-app-bg');
    // Static classes survive alongside the bound ones.
    expect(label('Anna').classList).toContain('rounded-full');
  });

  it('links each name to the member’s details page', () => {
    const link = rowFor('Clara').querySelector('a');
    expect(link?.textContent?.trim()).toBe('Clara');
    expect(link?.getAttribute('href')).toBe(`/members/${DEMO_MEMBERS[2].id}`);
  });

  it('highlights only the active member', () => {
    const highlighted = rows().filter((li) => li.getAttribute('aria-current') === 'true');
    expect(highlighted).toEqual([rowFor('Anna')]);
    expect(rowFor('Anna').textContent).toContain('(you)');
    expect(rowFor('Ben').textContent).not.toContain('(you)');
  });

  it('shows an empty state when nobody has an outstanding balance', async () => {
    store.clearExpenses();
    await fixture.whenStable();

    expect(rows().length).toBe(0);
    expect(element.textContent).toContain('No outstanding balances');
  });
});
