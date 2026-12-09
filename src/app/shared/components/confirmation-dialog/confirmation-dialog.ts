import { Component, computed, input, output } from '@angular/core';

/**
 * Asks the user to confirm an action. Usually opened in a modal through
 * ConfirmationDialogService.confirm(), but it can also be placed in a template.
 */
@Component({
  imports: [],
  selector: 'app-confirmation-dialog',
  styleUrl: './confirmation-dialog.css',
  templateUrl: './confirmation-dialog.html',
})
export class ConfirmationDialog {
  readonly message = input.required<string>();
  readonly title = input('Are you sure?');
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  /** Style the confirm button as destructive (red), for deletes and discarding changes. */
  readonly danger = input(false);


  readonly confirm = output<void>();
  readonly dismiss = output<void>();

  protected readonly confirmButtonClasses = computed(() =>
    this.danger()
      ? 'bg-red-600 hover:bg-red-500 focus-visible:ring-red-500'
      : 'bg-indigo-600 hover:bg-indigo-500 focus-visible:ring-indigo-500',
  );

  protected readonly iconClasses = computed(() =>
    this.danger()
      ? 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400'
      : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
  );
}
