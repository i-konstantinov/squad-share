import { ConnectedPosition, Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { inject, Injectable, TemplateRef, ViewContainerRef } from '@angular/core';

/**
 * Opens a template as a floating menu anchored to a trigger element.
 *
 * Built on the Angular CDK overlay: the menu is rendered into a container at the
 * end of <body> (so no parent's overflow or z-index can clip it), positioned next
 * to the trigger, and closed by a click outside it, Escape, or navigation.
 * Requires `@angular/cdk/overlay-prebuilt.css`, imported in src/styles.css.
 */
@Injectable({ providedIn: 'root' })
export class PopupMenuService {
  private readonly overlay = inject(Overlay);

  // Below the trigger, right edges aligned; flips above it when there is no room below.
  private readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
  ];

  /**
   * Shows `template` next to `origin`. `vcr` decides which component the menu's
   * bindings belong to. Close it with the returned ref's `dispose()`;
   * `detachments()` emits however it was closed.
   */
  open(origin: HTMLElement, template: TemplateRef<unknown>, vcr: ViewContainerRef): OverlayRef {
    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(origin)
      .withPositions(this.positions)
      .withPush(true);

    const overlayRef = this.overlay.create({
      positionStrategy,
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-transparent-backdrop',
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      disposeOnNavigation: true,
    });

    overlayRef.attach(new TemplatePortal(template, vcr));

    overlayRef.backdropClick().subscribe(() => overlayRef.dispose());
    overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') {
        overlayRef.dispose();
      }
    });

    return overlayRef;
  }
}
