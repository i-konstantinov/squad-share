import { OverlayRef } from '@angular/cdk/overlay';
import {
  Component,
  DestroyRef,
  inject,
  signal,
  TemplateRef,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { RouterOutlet, Router, RouterLink } from '@angular/router';
import { ThemeService } from '../../core/theme/theme.service';
import { PopupMenuService } from '../../shared/services/popup-menu.service';
import { ConfirmationDialogService } from '../../shared/services/confirmation-dialog.service';
import { SquadShareStore } from '../../core/state/squad-share.store';

@Component({
  imports: [RouterOutlet, RouterLink],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private store = inject(SquadShareStore);
  private router = inject(Router);
  private readonly confirmation = inject(ConfirmationDialogService);
  protected readonly themeService = inject(ThemeService);
  protected readonly theme = this.themeService.theme;

  private readonly menuService = inject(PopupMenuService);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly menuTemplate = viewChild.required<TemplateRef<unknown>>('menuTpl');

  private menuRef: OverlayRef | null = null;
  protected readonly menuOpen = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closeMenu());
  }

  protected openMenu(trigger: HTMLElement): void {
    if (this.menuRef) {
      return;
    }

    const ref = this.menuService.open(trigger, this.menuTemplate(), this.viewContainerRef);
    this.menuRef = ref;
    this.menuOpen.set(true);

    // Fires however the menu closes: item click, outside click, Escape or navigation.
    ref.detachments().subscribe(() => {
      this.menuRef = null;
      this.menuOpen.set(false);
      trigger.focus();
    });

    // Move keyboard focus into the menu.
    ref.overlayElement.querySelector<HTMLElement>('button')?.focus();
  }

  protected closeMenu(): void {
    this.menuRef?.dispose();
  }

  protected toggleTheme(): void {
    this.themeService.toggle();
    this.closeMenu();
  }

  navigateTo(path: string) {
    this.router.navigate([`/${path}`]);
    this.closeMenu();
  }

  async logout(): Promise<void> {
    this.closeMenu();

    const confirmed = await this.confirmation.confirm(
      'You will go back to member selection. Expenses and balances stay as they are.',
      { title: 'Switch member?', confirmLabel: 'Switch member' },
    );
    if (!confirmed) {
      return;
    }

    this.store.logout();
    // The member guard only runs on navigation, so leave the protected pages explicitly.
    await this.router.navigate(['/select-member']);
  }

  async resetDemoData(): Promise<void> {
    this.closeMenu();

    const confirmed = await this.confirmation.confirm(
      'All members and expenses will be replaced with the demo data, and you will need to pick a member again. This cannot be undone.',
      { title: 'Reset app state?', confirmLabel: 'Reset', danger: true },
    );
    if (!confirmed) {
      return;
    }

    // Also clears the active member, so leave the protected pages as with logout.
    this.store.resetDemoData();
    await this.router.navigate(['/select-member']);
  }

  async clearExpenses(): Promise<void> {
    this.closeMenu();

    const confirmed = await this.confirmation.confirm(
      'Are you sure you want to clear all current expenses?',
      { title: 'Clear Store', confirmLabel: 'Clear', danger: true }
    );
    if (!confirmed) {
      return;
    }
    this.store.clearExpenses();
  }
}
