import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  const html = document.documentElement;

  function createService(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  beforeEach(() => {
    localStorage.clear();
    delete html.dataset['theme'];
    TestBed.resetTestingModule();
  });

  it('uses a stored theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const service = createService();
    expect(service.theme()).toBe('dark');
    expect(html.dataset['theme']).toBe('dark');
  });

  it('falls back to light when nothing is stored and the system has no dark preference', () => {
    const service = createService();
    expect(service.theme()).toBe('light');
    expect(html.dataset['theme']).toBe('light');
  });

  it('ignores an invalid stored value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    expect(createService().theme()).toBe('light');
  });

  it('toggles between light and dark and persists the choice', () => {
    const service = createService();

    service.toggle();
    TestBed.tick();
    expect(service.theme()).toBe('dark');
    expect(html.dataset['theme']).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    service.toggle();
    TestBed.tick();
    expect(service.theme()).toBe('light');
    expect(html.dataset['theme']).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('sets a theme explicitly', () => {
    const service = createService();
    service.setTheme('dark');
    TestBed.tick();
    expect(html.dataset['theme']).toBe('dark');
  });
});
