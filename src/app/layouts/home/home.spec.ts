import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SquadShareStore } from '../../core/state/squad-share.store';
import { DEMO_EXPENSES, DEMO_MEMBERS } from '../../shared/data/demo-data';
import { ConfirmationDialogService } from '../../shared/services/confirmation-dialog.service';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let store: SquadShareStore;
  let router: Router;
  let confirm: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    confirm = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), { provide: ConfirmationDialogService, useValue: { confirm } }],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    store.selectMember(DEMO_MEMBERS[0].id);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('menu', () => {
    // The menu renders in the CDK overlay container at the end of <body>.
    const trigger = () =>
      Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find((b) =>
        b.textContent?.includes('Menu'),
      )!;
    const items = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const item = (label: string) => items().find((i) => i.textContent?.trim() === label)!;

    async function openMenu(): Promise<void> {
      trigger().click();
      await fixture.whenStable();
    }

    it('opens a menu of links and actions from the Menu button', async () => {
      expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');

      await openMenu();

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(items().map((i) => i.textContent?.trim())).toEqual([
        'Expenses',
        'Members',
        'Switch Member',
        'Clear Expenses',
        'Reset App State',
        expect.stringMatching(/^(Dark|Light) theme$/),
      ]);
      expect(item('Expenses').getAttribute('href')).toBe('/expenses');
      expect(item('Members').getAttribute('href')).toBe('/members');
    });

    it('closes before opening a confirmation, so the dialog can return focus to the Menu button', async () => {
      let focusedWhenAsked: Element | null = null;
      confirm.mockImplementation(async () => {
        focusedWhenAsked = document.activeElement;
        return false;
      });
      await openMenu();

      item('Switch Member').click();
      await fixture.whenStable();

      expect(confirm).toHaveBeenCalledOnce();
      expect(items()).toEqual([]);
      expect(focusedWhenAsked).toBe(trigger());
    });
  });

  describe('logout', () => {
    it('asks for confirmation, then clears the member and goes to member selection', async () => {
      await component.logout();

      expect(confirm).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ title: 'Switch member?' }),
      );
      expect(store.activeMemberId()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith(['/select-member']);
    });

    it('does nothing when the user cancels', async () => {
      confirm.mockResolvedValue(false);

      await component.logout();

      expect(store.activeMemberId()).toBe(DEMO_MEMBERS[0].id);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('resetDemoData', () => {
    it('asks for a destructive confirmation, then restores the demo data and goes to member selection', async () => {
      store.clearExpenses();

      await component.resetDemoData();

      expect(confirm).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ title: 'Reset app state?', danger: true }),
      );
      expect(store.expenses()).toEqual(DEMO_EXPENSES);
      expect(store.activeMemberId()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith(['/select-member']);
    });

    it('does nothing when the user cancels', async () => {
      confirm.mockResolvedValue(false);
      store.clearExpenses();

      await component.resetDemoData();

      expect(store.expenses()).toEqual([]);
      expect(store.activeMemberId()).toBe(DEMO_MEMBERS[0].id);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});

describe('Home focus on navigation', () => {
  @Component({ template: '<h2>First page</h2>' })
  class FirstPage {}

  @Component({ template: '<h2>Second page</h2>' })
  class SecondPage {}

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Home,
            children: [
              { path: 'first', component: FirstPage },
              { path: 'second', component: SecondPage },
            ],
          },
        ]),
      ],
    });
  });

  it('leaves focus alone on the first page of a visit, then moves it to each new page heading', async () => {
    const harness = await RouterTestingHarness.create('/first');
    expect(document.activeElement?.textContent).not.toBe('First page');

    await harness.navigateByUrl('/second');

    expect(document.activeElement?.tagName).toBe('H2');
    expect(document.activeElement?.textContent).toBe('Second page');
  });
});
