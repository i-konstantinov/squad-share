import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { afterNextRender, Component, ElementRef, inject, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SquadShareStore } from '../../core/state/squad-share.store';
import { ThemeService } from '../../core/theme/theme.service';
import { ConfirmationDialogService } from '../../shared/services/confirmation-dialog.service';
import { focusWithoutTabStop } from '../../shared/utils/focus';

/**
 * The menu runs an item's action and only then closes, returning focus to the Menu button.
 * A dialog opened inside the action would remember the menu item (about to be removed) as the
 * element to refocus when it closes, so actions that open one wait for the menu to close first.
 */
const afterMenuCloses = () => Promise.resolve();

@Component({
  imports: [RouterOutlet, RouterLink, CdkMenu, CdkMenuItem, CdkMenuTrigger],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly store = inject(SquadShareStore);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationDialogService);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly themeService = inject(ThemeService);
  protected readonly theme = this.themeService.theme;

  // Below the Menu button, right edges aligned; flips above it when there is no room below.
  protected readonly menuPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
  ];

  constructor() {
    // In a single-page app the browser does not move focus on navigation, so focus would stay on
    // the link that was just removed. Move it to the new page's heading, which screen readers
    // announce. The first navigation of a page load is skipped: reading starts at the top then.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd && e.id > 1),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        afterNextRender(() => this.focusPageHeading(), { injector: this.injector });
      });
  }

  private focusPageHeading(): void {
    const main = this.host.querySelector<HTMLElement>('main');
    focusWithoutTabStop(main?.querySelector<HTMLElement>('h2') ?? main);
  }

  protected toggleTheme(): void {
    this.themeService.toggle();
  }

  async logout(): Promise<void> {
    await afterMenuCloses();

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
    await afterMenuCloses();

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
    await afterMenuCloses();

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
