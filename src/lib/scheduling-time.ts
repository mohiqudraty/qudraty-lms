/**
 * Timezone-safe UTC conversion and recurring schedule generator.
 * Uses native Intl.DateTimeFormat (no extra heavy dependencies).
 */

function getTimezoneOffsetMs(utcDate: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(utcDate);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour === '24' ? '0' : map.hour),
    Number(map.minute),
    Number(map.second)
  );
  return asUtc - utcDate.getTime();
}

/**
 * Converts a local wall-clock date (YYYY-MM-DD) and time (HH:mm) in an IANA timezone to UTC Date.
 */
export function localWallTimeToUtc(dateIso: string, timeHHmm: string, timeZone: string): Date {
  const [yStr, mStr, dStr] = dateIso.split('-');
  const [hStr, minStr] = timeHHmm.split(':');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Two-pass refinement handles DST transitions cleanly
  const firstOffset = getTimezoneOffsetMs(new Date(naiveUtcMs), timeZone);
  const refinedUtcMs = naiveUtcMs - firstOffset;
  const secondOffset = getTimezoneOffsetMs(new Date(refinedUtcMs), timeZone);
  return new Date(naiveUtcMs - secondOffset);
}

export function formatUtcInTimezone(utcDate: Date, timeZone: string): string {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(utcDate);
  return `${formatted} (${timeZone})`;
}

export interface RecurringScheduleInput {
  startDateIso: string; // YYYY-MM-DD
  daysOfWeek: number[]; // 0 (Sun) - 6 (Sat)
  startTimeLocal: string; // HH:mm
  durationMinutes: number;
  timezone: string;
  occurrencesCount: number;
  breakDatesIso?: string[]; // YYYY-MM-DD dates to skip (holidays/breaks)
}

export interface SessionWindow {
  dateIso: string;
  startsAt: Date;
  endsAt: Date;
}

export function generateRecurringSessionWindows(input: RecurringScheduleInput): SessionWindow[] {
  const allowedDays = new Set(input.daysOfWeek);
  const breakSet = new Set(input.breakDatesIso ?? []);
  const results: SessionWindow[] = [];

  const [yStr, mStr, dStr] = input.startDateIso.split('-');
  const cursor = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  let safetyDays = 0;

  while (results.length < input.occurrencesCount && safetyDays < 366) {
    const dayOfWeek = cursor.getUTCDay();
    const dateIso = cursor.toISOString().slice(0, 10);

    if (allowedDays.has(dayOfWeek) && !breakSet.has(dateIso)) {
      const startsAt = localWallTimeToUtc(dateIso, input.startTimeLocal, input.timezone);
      const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
      results.push({ dateIso, startsAt, endsAt });
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safetyDays += 1;
  }

  return results;
}
