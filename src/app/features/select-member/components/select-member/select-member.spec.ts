import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { SelectMember } from './select-member';

describe('SelectMember', () => {
  let fixture: ComponentFixture<SelectMember>;
  let element: HTMLElement;
  let store: SquadShareStore;
  let router: Router;

  const select = () => element.querySelector('select') as HTMLSelectElement;
  const button = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const form = () => element.querySelector('form') as HTMLFormElement;

  async function choose(memberId: string): Promise<void> {
    select().value = memberId;
    select().dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectMember],
      providers: [provideRouter([])],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(SelectMember);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('lists every member from the store', () => {
    const options = Array.from(select().options).filter((o) => o.value);
    expect(options.map((o) => o.textContent?.trim())).toEqual(DEMO_MEMBERS.map((m) => m.name));
    expect(options.map((o) => o.value)).toEqual(DEMO_MEMBERS.map((m) => m.id));
  });

  it('disables Continue until a member is selected', async () => {
    expect(button().disabled).toBe(true);
    await choose(DEMO_MEMBERS[1].id);
    expect(button().disabled).toBe(false);
  });

  it('selects the member in the store and navigates to the dashboard on Continue', async () => {
    const selectSpy = vi.spyOn(store, 'selectMember');
    await choose(DEMO_MEMBERS[2].id);

    button().click();
    await fixture.whenStable();

    expect(selectSpy).toHaveBeenCalledWith(DEMO_MEMBERS[2].id);
    expect(store.activeMemberId()).toBe(DEMO_MEMBERS[2].id);
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('does nothing when submitted without a selection', async () => {
    const selectSpy = vi.spyOn(store, 'selectMember');
    form().dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();

    expect(selectSpy).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shows the error and stays on the page when selection fails', async () => {
    vi.spyOn(store, 'selectMember').mockImplementation(() => {
      throw new Error('Member does not exist');
    });
    await choose(DEMO_MEMBERS[0].id);

    button().click();
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Member does not exist');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
