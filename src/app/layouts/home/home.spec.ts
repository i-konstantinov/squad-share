import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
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
