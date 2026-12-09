import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { MembersList } from './members-list';

const [ANNA, BEN, CLARA, JOHN, EMMA] = DEMO_MEMBERS;

describe('MembersList', () => {
  let fixture: ComponentFixture<MembersList>;
  let element: HTMLElement;
  let store: SquadShareStore;
  let router: Router;
  let confirm: ReturnType<typeof vi.fn>;

  const rows = () => Array.from(element.querySelectorAll('li'));
  const rowFor = (name: string) =>
    rows().find((li) => li.querySelector('p')?.textContent?.includes(name)) as HTMLLIElement;
  const removeButtonFor = (name: string) =>
    rowFor(name).querySelector<HTMLButtonElement>(`button[aria-label="Remove ${name}"]`);

  async function render(activeMemberId: string): Promise<void> {
    store.selectMember(activeMemberId);
    fixture = TestBed.createComponent(MembersList);
    element = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
    confirm = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [MembersList],
      providers: [provideRouter([]), { provide: ConfirmationDialogService, useValue: { confirm } }],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('lists every member in group order', async () => {
    await render(ANNA.id);
    expect(rows().map((li) => li.querySelector('p')?.textContent?.trim())).toEqual([
      'Anna (you)',
      'Ben',
      'Clara',
      'John',
      'Emma',
    ]);
    expect(element.textContent).toContain('5 members');
  });

  it('shows each net balance with a direction and a signed amount', async () => {
    await render(ANNA.id);
    // Demo data: Anna +59.67, Ben +25.67, Clara -39.34, John -46.00, Emma 0.
    expect(rowFor('Anna').textContent).toContain('Receives');
    expect(rowFor('Anna').textContent).toContain('+€59.67');
    expect(rowFor('Clara').textContent).toContain('Owes');
    expect(rowFor('Clara').textContent).toContain('-€39.34');
    expect(rowFor('Emma').textContent).toContain('Settled');
    expect(rowFor('Emma').textContent).toContain('€0.00');
  });

  it('links each member to their details page', async () => {
    await render(ANNA.id);
    const link = rowFor('Clara').querySelector('a');

    expect(link?.textContent?.trim()).toBe('Clara');
    expect(link?.getAttribute('href')).toBe(`/members/${CLARA.id}`);
  });

  it('marks only the active member', async () => {
    await render(BEN.id);
    const current = rows().filter((li) => li.getAttribute('aria-current') === 'true');
    expect(current).toEqual([rowFor('Ben')]);
    expect(rowFor('Anna').textContent).not.toContain('(you)');
  });

  it('offers removal only to members without expense history, and says why for the rest', async () => {
    await render(ANNA.id);

    expect(removeButtonFor('Emma')).not.toBeNull();
    expect(rowFor('Emma').textContent).toContain('Can be removed');

    for (const member of [ANNA, BEN, CLARA, JOHN]) {
      expect(removeButtonFor(member.name)).toBeNull();
      expect(rowFor(member.name).textContent).toContain("Can't be removed");
    }
    expect(rowFor('John').textContent).toContain('In 2 expenses'); // participant in two
    expect(rowFor('Anna').textContent).toContain('In 3 expenses'); // payer, creator and participant
  });

  it('offers removal to everyone once the expenses are cleared', async () => {
    await render(ANNA.id);
    store.clearExpenses();
    await fixture.whenStable();

    expect(DEMO_MEMBERS.every((m) => removeButtonFor(m.name) !== null)).toBe(true);
  });

  it('removes the member after the user confirms, and stays on the page', async () => {
    await render(ANNA.id);

    removeButtonFor('Emma')!.click();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('Emma'),
      expect.objectContaining({ title: 'Remove member?', danger: true }),
    );
    expect(store.members().some((m) => m.id === EMMA.id)).toBe(false);
    expect(rows().length).toBe(4);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('announces the removal and moves focus to the heading, since the focused row is gone', async () => {
    await render(ANNA.id);

    removeButtonFor('Emma')!.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="status"]')?.textContent).toContain('Emma removed from the group.');
    expect(document.activeElement).toBe(element.querySelector('h2'));
  });

  it('keeps the member when the user cancels', async () => {
    confirm.mockResolvedValue(false);
    await render(ANNA.id);

    removeButtonFor('Emma')!.click();
    await fixture.whenStable();

    expect(store.members().some((m) => m.id === EMMA.id)).toBe(true);
  });

  it('goes back to member selection when the active member removes themselves', async () => {
    await render(EMMA.id);

    removeButtonFor('Emma')!.click();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('member selection'),
      expect.any(Object),
    );
    expect(store.activeMemberId()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/select-member']);
  });

  it('shows the store error if the removal is refused', async () => {
    await render(ANNA.id);
    vi.spyOn(store, 'removeMember').mockImplementation(() => {
      throw new Error('Cannot remove a member with expense history');
    });

    removeButtonFor('Emma')!.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Cannot remove a member with expense history',
    );
  });

  describe('adding a member', () => {
    // The form renders in the CDK overlay container at the end of <body>.
    const modal = () => document.querySelector<HTMLElement>('app-member-form');
    const modalButton = (label: string) =>
      Array.from(modal()!.querySelectorAll('button')).find(
        (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label,
      ) as HTMLButtonElement;

    async function openForm(): Promise<void> {
      const add = Array.from(element.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Add member'),
      )!;
      add.click();
      await fixture.whenStable();
    }

    async function typeName(name: string): Promise<void> {
      const input = modal()!.querySelector('#member-name') as HTMLInputElement;
      input.value = name;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    }

    it('adds the submitted member through the store and lists them last', async () => {
      await render(ANNA.id);
      await openForm();
      await typeName('Dave');

      modalButton('Submit').click();
      await fixture.whenStable();

      expect(modal()).toBeNull();
      expect(store.members().some((m) => m.name === 'Dave')).toBe(true);
      expect(rows().at(-1)?.textContent).toContain('Dave');
      expect(element.textContent).toContain('6 members');
      expect(removeButtonFor('Dave')).not.toBeNull(); // a new member has no expense history
      expect(element.querySelector('[role="status"]')?.textContent).toContain('Dave added to the group.');
    });

    it('closes without adding anything on Cancel', async () => {
      await render(ANNA.id);
      await openForm();
      await typeName('Dave');

      modalButton('Cancel').click();
      await fixture.whenStable();

      expect(modal()).toBeNull();
      expect(store.members()).toEqual(DEMO_MEMBERS);
    });

    it('stays open when the user clicks outside it', async () => {
      await render(ANNA.id);
      await openForm();

      (document.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
      await fixture.whenStable();

      expect(modal()).not.toBeNull();
    });

    it('shows the store error if the member is refused', async () => {
      await render(ANNA.id);
      vi.spyOn(store, 'addMember').mockImplementation(() => {
        throw new Error('Name already taken');
      });
      await openForm();
      await typeName('Dave');

      modalButton('Submit').click();
      await fixture.whenStable();

      expect(element.querySelector('[role="alert"]')?.textContent).toContain('Name already taken');
    });
  });
});
