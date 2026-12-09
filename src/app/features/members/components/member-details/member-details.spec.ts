import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { MEMBER_NAME_MAX_LENGTH } from '../../utils/member-name-validation';
import { MemberDetails } from './member-details';

const [ANNA, BEN, , JOHN, EMMA] = DEMO_MEMBERS;

describe('MemberDetails', () => {
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let store: SquadShareStore;
  let router: Router;
  let confirm: ReturnType<typeof vi.fn>;

  const section = (title: string) =>
    Array.from(element.querySelectorAll('section')).find(
      (s) => s.querySelector('h3')?.textContent?.trim() === title,
    )!;
  const nameInput = () => element.querySelector('#member-details-name') as HTMLInputElement;
  const button = (label: string) =>
    Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) as
      | HTMLButtonElement
      | undefined;
  // The inline error message, without the "Error:" prefix that only screen readers hear.
  const error = () =>
    element.querySelector('#member-details-name-error')?.textContent?.trim().replace(/^Error:\s*/, '') ??
    null;
  const status = () => element.querySelector('[role="status"]')?.textContent?.trim();

  /** Expense rows, each with its title and the role labels shown on it. */
  const expenseRows = () =>
    Array.from(section('Expenses').querySelectorAll(':scope > ul > li')).map((li) => ({
      title: li.querySelector('p')?.textContent?.trim(),
      roles: Array.from(li.querySelectorAll('ul[aria-label="Roles in this expense"] > li')).map((r) =>
        r.textContent?.trim(),
      ),
    }));

  async function open(memberId: string): Promise<void> {
    await harness.navigateByUrl(`/members/${memberId}`, MemberDetails);
    element = harness.routeNativeElement!;
    await harness.fixture.whenStable();
  }

  async function type(value: string): Promise<void> {
    nameInput().value = value;
    nameInput().dispatchEvent(new Event('input'));
    nameInput().dispatchEvent(new Event('blur'));
    await harness.fixture.whenStable();
  }

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await harness.fixture.whenStable();
  }

  beforeEach(async () => {
    confirm = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'members/:id', component: MemberDetails }]),
        { provide: ConfirmationDialogService, useValue: { confirm } },
      ],
    });
    store = TestBed.inject(SquadShareStore);
    store.selectMember(ANNA.id);
    harness = await RouterTestingHarness.create();
    // The harness navigates with navigateByUrl; navigate() is only called by the page itself.
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('shows the Member Details title with the member named in the URL', async () => {
    await open(BEN.id);

    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Member Details');
    expect(element.querySelector('header')?.textContent).toContain('Ben');
    expect(element.querySelector('header')?.textContent).not.toContain('(you)');
  });

  it('marks the active member', async () => {
    await open(ANNA.id);
    expect(element.querySelector('header')?.textContent).toContain('(you)');
  });

  describe('balance', () => {
    it('shows the net balance with its direction, and what the member paid and owes', async () => {
      await open(ANNA.id);
      const balance = section('Balance').textContent ?? '';

      // Anna paid 84.00 (Groceries) and her shares are 21.00 + 3.33 (Groceries, Taxi).
      expect(balance).toContain('+€59.67');
      expect(balance).toContain('Receives');
      expect(balance).toContain('€84.00');
      expect(balance).toContain('€24.33');
    });

    it('shows a member who owes money', async () => {
      await open(JOHN.id);
      expect(section('Balance').textContent).toContain('-€46.00');
      expect(section('Balance').textContent).toContain('Owes');
    });
  });

  describe('expenses', () => {
    it('lists every expense the member is part of, newest first, labelled with each of their roles', async () => {
      await open(ANNA.id);

      expect(expenseRows()).toEqual([
        { title: 'Taxi', roles: ['Participant'] },
        { title: 'Concert tickets', roles: ['Creator'] }, // logged it for Ben, Clara and John
        { title: 'Groceries', roles: ['Payer', 'Participant', 'Creator'] },
      ]);
      expect(section('Expenses').textContent).toContain('3 expenses');
    });

    it('leaves out expenses the member has no part in', async () => {
      await open(JOHN.id);

      expect(expenseRows()).toEqual([
        { title: 'Concert tickets', roles: ['Participant'] },
        { title: 'Groceries', roles: ['Participant'] },
      ]);
    });

    it('shows the payer, date and amount of each expense', async () => {
      await open(JOHN.id);
      const concert = section('Expenses').querySelector(':scope > ul > li')?.textContent ?? '';

      expect(concert).toContain('Paid by Ben');
      expect(concert).toContain('Dec');
      expect(concert).toContain('€50.00');
    });

    it('shows an empty state for a member without expenses', async () => {
      await open(EMMA.id);

      expect(expenseRows()).toEqual([]);
      expect(section('Expenses').textContent).toContain('No expenses yet');
      expect(section('Balance').textContent).toContain('Settled');
    });
  });

  describe('viewing another member’s name', () => {
    it('shows the name read-only, without a form', async () => {
      await open(BEN.id); // Anna is the active member

      const name = section('Name');
      expect(name.textContent).toContain('Ben');
      expect(name.textContent).toContain('Only Ben can change their name.');
      expect(nameInput()).toBeNull();
      expect(button('Save')).toBeUndefined();
    });
  });

  describe('editing the name', () => {
    beforeEach(() => {
      // Only the member themselves can edit their name.
      store.selectMember(BEN.id);
    });

    it('offers the form only on the active member’s own page', async () => {
      await open(BEN.id);
      expect(section('Edit name')).toBeDefined();
      expect(nameInput()).not.toBeNull();
    });

    it('starts with the member’s current name', async () => {
      await open(BEN.id);
      expect(nameInput().value).toBe('Ben');
    });

    it('saves the trimmed name through the store and confirms it', async () => {
      await open(BEN.id);
      await type('  Benjamin  ');
      await click(button('Save')!);

      expect(store.members().find((m) => m.id === BEN.id)?.name).toBe('Benjamin');
      expect(nameInput().value).toBe('Benjamin');
      expect(element.querySelector('header')?.textContent).toContain('Benjamin');
      expect(status()).toBe('Name saved.');
    });

    it('clears the confirmation when the name is edited again', async () => {
      await open(BEN.id);
      await type('Benjamin');
      await click(button('Save')!);

      await type('Benji');
      expect(status()).toBe('');
    });

    it.each([
      ['', 'Enter a name.'],
      ['   ', 'Enter a name.'],
      ['A'.repeat(MEMBER_NAME_MAX_LENGTH + 1), `Use at most ${MEMBER_NAME_MAX_LENGTH} characters.`],
      ['Anna', 'Someone in the group already has this name.'],
      [' Anna ', 'Someone in the group already has this name.'],
    ])('rejects the name "%s" without saving', async (name, message) => {
      await open(BEN.id);
      await type(name);
      await click(button('Save')!);

      expect(error()).toBe(message);
      expect(nameInput().getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(nameInput());
      expect(store.members()).toEqual(DEMO_MEMBERS);
      expect(status()).toBe('');
    });

    it('treats the member’s own name as valid, and saving it changes nothing', async () => {
      await open(BEN.id);
      await type(' Ben ');
      expect(error()).toBeNull();

      await click(button('Save')!);

      expect(store.members()).toEqual(DEMO_MEMBERS);
      expect(nameInput().value).toBe('Ben');
      expect(status()).toBe('');
    });

    it('offers Cancel only while the name is changed, and it restores the saved name', async () => {
      await open(BEN.id);
      expect(button('Cancel')).toBeUndefined();

      await type('');
      await click(button('Cancel')!);

      expect(nameInput().value).toBe('Ben');
      expect(error()).toBeNull();
      expect(button('Cancel')).toBeUndefined();
    });

    it('shows the store error if the rename is refused', async () => {
      await open(BEN.id);
      vi.spyOn(store, 'renameMember').mockImplementation(() => {
        throw new Error('Name already taken');
      });

      await type('Benjamin');
      await click(button('Save')!);

      expect(element.querySelector('[role="alert"]')?.textContent).toContain('Name already taken');
      expect(status()).toBe('');
    });

    it('labels the field, marks it required and links the hint and error to it', async () => {
      await open(BEN.id);
      expect(element.querySelector('label[for="member-details-name"]')?.textContent?.trim()).toBe('Name');
      expect(nameInput().getAttribute('aria-required')).toBe('true');
      expect(nameInput().getAttribute('maxlength')).toBe(String(MEMBER_NAME_MAX_LENGTH));
      expect(nameInput().getAttribute('aria-describedby')).toBe('member-details-name-hint');

      await type('');
      expect(nameInput().getAttribute('aria-describedby')?.split(' ')).toContain(
        'member-details-name-error',
      );
    });
  });

  describe('removing the member', () => {
    const removeButton = () => button('Remove member from group');

    it('offers removal only for a member without expense history', async () => {
      await open(EMMA.id);
      expect(removeButton()).toBeDefined();

      await open(BEN.id);
      expect(removeButton()).toBeUndefined();
    });

    it('offers removal once the member’s expenses are gone', async () => {
      await open(BEN.id);
      store.clearExpenses();
      await harness.fixture.whenStable();

      expect(removeButton()).toBeDefined();
    });

    it('removes another member after the user confirms, and goes back to the members list', async () => {
      await open(EMMA.id); // Anna is the active member
      await click(removeButton()!);

      expect(confirm).toHaveBeenCalledWith(
        'Emma will be removed from the group.',
        expect.objectContaining({ title: 'Remove member?', danger: true }),
      );
      expect(store.members().some((m) => m.id === EMMA.id)).toBe(false);
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/members']);
    });

    it('keeps the member and stays on the page when the user cancels', async () => {
      confirm.mockResolvedValue(false);
      await open(EMMA.id);
      await click(removeButton()!);

      expect(store.members().some((m) => m.id === EMMA.id)).toBe(true);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('goes back to member selection when the active member removes themselves', async () => {
      store.selectMember(EMMA.id);
      await open(EMMA.id);
      await click(removeButton()!);

      expect(confirm).toHaveBeenCalledWith(
        expect.stringContaining('member selection'),
        expect.any(Object),
      );
      expect(store.activeMemberId()).toBeNull();
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/select-member']);
    });

    it('shows the store error and stays on the page if the removal is refused', async () => {
      await open(EMMA.id);
      vi.spyOn(store, 'removeMember').mockImplementation(() => {
        throw new Error('Cannot remove a member with expense history');
      });

      await click(removeButton()!);

      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'Cannot remove a member with expense history',
      );
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  it('says so when the member does not exist', async () => {
    await open('memb-unknown');

    expect(element.textContent).toContain('Member not found');
    expect(element.querySelector('form')).toBeNull();
  });
});
