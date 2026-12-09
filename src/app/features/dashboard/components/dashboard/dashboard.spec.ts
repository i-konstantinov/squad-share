import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let element: HTMLElement;
  let store: SquadShareStore;

  const header = () => element.querySelector('header') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([])],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    store.selectMember(DEMO_MEMBERS[1].id); // Ben

    fixture = TestBed.createComponent(Dashboard);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows the Overview heading with the active member', () => {
    expect(header().querySelector('h2')?.textContent?.trim()).toBe('Overview');
    expect(header().textContent).toContain('Signed in as Ben');
  });

  it("shows the group's total spending", async () => {
    // Demo data: 84.00 + 50.00 + 10.00
    expect(header().textContent).toContain('€144.00');

    store.clearExpenses();
    await fixture.whenStable();
    expect(header().textContent).toContain('€0.00');
  });

  it('renders the three dashboard cards', () => {
    const headings = Array.from(element.querySelectorAll('section h3')).map((h) => h.textContent?.trim());
    expect(headings).toEqual(['Recent expenses', 'Member balances', 'Suggested settlements']);

    expect(element.querySelector('app-recent-expenses')).not.toBeNull();
    expect(element.querySelector('app-member-balances')).not.toBeNull();
    expect(element.querySelector('app-settlement-propositions')).not.toBeNull();
  });
});
