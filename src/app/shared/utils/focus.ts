/**
 * Moves focus to an element that is not normally focusable, such as a page heading, so screen
 * readers announce it and the next Tab continues from there. tabindex="-1" makes it focusable
 * from script without adding it to the Tab order.
 */
export function focusWithoutTabStop(element: HTMLElement | null | undefined): void {
  if (!element) {
    return;
  }
  if (!element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1');
  }
  element.focus();
}
