import { shortDay } from './short-day';

describe('shortDay', () => {
  const today = new Date(2026, 11, 29);

  it('drops the year for a day in the current year', () => {
    expect(shortDay('2026-12-09', today)).toBe('9 Dec');
  });

  it('keeps the year for a day in another year', () => {
    expect(shortDay('2027-01-03', today)).toBe('3 Jan 2027');
  });
});
