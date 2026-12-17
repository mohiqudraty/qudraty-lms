import { describe, expect, it } from 'vitest';
import {
  formatUtcInTimezone,
  generateRecurringSessionWindows,
  localWallTimeToUtc,
} from '@/lib/scheduling-time';

describe('Scheduling Timezone & Recurrence Engine', () => {
  it('converts local wall time in Asia/Dhaka (UTC+6) and America/New_York (EST UTC-5) accurately to UTC', () => {
    const dhakaUtc = localWallTimeToUtc('2027-02-02', '19:00', 'Asia/Dhaka');
    expect(dhakaUtc.toISOString()).toBe('2027-02-02T13:00:00.000Z');

    const nyUtc = localWallTimeToUtc('2027-01-15', '10:30', 'America/New_York');
    expect(nyUtc.toISOString()).toBe('2027-01-15T15:30:00.000Z');

    const formatted = formatUtcInTimezone(dhakaUtc, 'Asia/Dhaka');
    expect(formatted).toContain('19:00');
    expect(formatted).toContain('Asia/Dhaka');
  });

  it('generates recurring weekly multi-weekday schedules and skips break dates', () => {
    // 2027-02-02 is Tuesday (2), 2027-02-04 is Thursday (4)
    const windows = generateRecurringSessionWindows({
      startDateIso: '2027-02-02',
      daysOfWeek: [2, 4],
      startTimeLocal: '19:00',
      durationMinutes: 90,
      timezone: 'Asia/Dhaka',
      occurrencesCount: 4,
      breakDatesIso: ['2027-02-04'], // Skip first Thursday (holiday/break)
    });

    expect(windows).toHaveLength(4);
    expect(windows.map((w) => w.dateIso)).toEqual([
      '2027-02-02', // Tue
      '2027-02-09', // Next Tue (Thu Feb 4 skipped!)
      '2027-02-11', // Thu
      '2027-02-16', // Tue
    ]);
    expect(windows[0]!.startsAt.toISOString()).toBe('2027-02-02T13:00:00.000Z');
    expect(windows[0]!.endsAt.toISOString()).toBe('2027-02-02T14:30:00.000Z');
  });
});
