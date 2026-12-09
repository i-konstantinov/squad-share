import { Component, input } from '@angular/core';
import { StatusNotice } from '../../utils/status-notice';

/**
 * Shows a StatusNotice as a toast floating at the bottom of the screen, over the page instead of
 * pushing it down. It fades and slides in, then out (fade only for users who prefer reduced motion).
 * Clicks pass through it.
 */
@Component({
  selector: 'app-status-toast',
  templateUrl: './status-toast.html',
})
export class StatusToast {
  readonly notice = input.required<StatusNotice>();
}
