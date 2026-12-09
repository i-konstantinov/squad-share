import { TestBed } from '@angular/core/testing';
import { STATUS_NOTICE_DURATION_MS, STATUS_NOTICE_FADE_MS, statusNotice } from './status-notice';

describe('statusNotice', () => {
  const create = () => TestBed.runInInjectionContext(() => statusNotice());

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows a message, hides it after the duration, then clears the text once it has faded', () => {
    const notice = create();

    notice.show('Pizza added.');
    expect(notice.text()).toBe('Pizza added.');
    expect(notice.visible()).toBe(true);

    vi.advanceTimersByTime(STATUS_NOTICE_DURATION_MS);
    expect(notice.visible()).toBe(false);
    expect(notice.text()).toBe('Pizza added.'); // still there while it fades

    vi.advanceTimersByTime(STATUS_NOTICE_FADE_MS);
    expect(notice.text()).toBe('');
  });

  it('gives a new message the full duration, even one shown while the last is fading', () => {
    const notice = create();

    notice.show('Pizza added.');
    vi.advanceTimersByTime(STATUS_NOTICE_DURATION_MS + STATUS_NOTICE_FADE_MS / 2);
    notice.show('Taxi added.');
    vi.advanceTimersByTime(STATUS_NOTICE_DURATION_MS - 1);

    expect(notice.text()).toBe('Taxi added.');
    expect(notice.visible()).toBe(true);
  });

  it('clears at once on clear()', () => {
    const notice = create();

    notice.show('Pizza added.');
    notice.clear();

    expect(notice.text()).toBe('');
    expect(notice.visible()).toBe(false);
  });
});
