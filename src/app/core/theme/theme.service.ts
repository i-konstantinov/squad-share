import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'squad-share-theme';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly __theme = signal<Theme>(this.initialTheme());

  readonly theme = this.__theme.asReadonly();

  constructor() {
    effect(() => {
      const theme = this.__theme();
      this.document.documentElement.dataset['theme'] = theme;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Storage can be unavailable (private mode, blocked cookies); the theme still applies.
      }
    });
  }

  public setTheme(theme: Theme): void {
    this.__theme.set(theme);
  }

  public toggle(): void {
    this.__theme.update((current) => (current === 'light' ? 'dark' : 'light'));
  }

  private initialTheme(): Theme {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
    } catch {
      // Fall through to the system preference.
    }
    const prefersDark = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    return prefersDark?.matches ? 'dark' : 'light';
  }
}
