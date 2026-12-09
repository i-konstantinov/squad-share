import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Binding, inject, Injectable, inputBinding, outputBinding } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ConfirmationDialog } from '../components/confirmation-dialog/confirmation-dialog';

export interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}


@Injectable({ providedIn: 'root' })
export class ConfirmationDialogService {
  private readonly dialog = inject(Dialog);

  async confirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
    const bindings: Binding[] = [
      inputBinding('message', () => message),
      outputBinding('confirm', () => ref.close(true)),
      outputBinding('dismiss', () => ref.close(false)),
    ];

    if (options.title !== undefined) bindings.push(inputBinding('title', () => options.title));
    if (options.confirmLabel !== undefined) bindings.push(inputBinding('confirmLabel', () => options.confirmLabel));
    if (options.cancelLabel !== undefined) bindings.push(inputBinding('cancelLabel', () => options.cancelLabel));
    if (options.danger !== undefined) bindings.push(inputBinding('danger', () => options.danger));

    const ref: DialogRef<boolean, ConfirmationDialog> = this.dialog.open<boolean, unknown, ConfirmationDialog>(
      ConfirmationDialog,
      {
        bindings,
        role: 'alertdialog',
        // Screen readers announce the title as the dialog's name and read the message with it.
        ariaLabelledBy: 'confirmation-dialog-title',
        ariaDescribedBy: 'confirmation-dialog-message',
        width: 'calc(100vw - 2rem)',
        maxWidth: '28rem',
        backdropClass: ['bg-slate-950/50', 'backdrop-blur-sm'],
      },
    );

    return firstValueFrom(ref.closed).then((result) => result === true);
  }
}
