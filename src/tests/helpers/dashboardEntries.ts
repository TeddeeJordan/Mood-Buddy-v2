import type { ScaleValue } from '@/constants/scales';
import type { LocalDateKey } from '@/types/dates';
import type { MoodEntryRow } from '@/types/db';

export const key = (value: string) => value as LocalDateKey;

let nextId = 1;

/**
 * A mood entry written at local noon of `localDate` in a zone `tzOffsetMin` east of UTC, so its
 * write-time local date (D20) is exactly `localDate` whatever the test's TZ.
 */
export function entryOn(
  localDate: string,
  values: { mood?: ScaleValue; stress?: ScaleValue; anxiety?: ScaleValue } = {},
  notes: { stress?: (string | null)[]; anxiety?: (string | null)[] } = {},
  tzOffsetMin = 0,
): MoodEntryRow {
  const [y, m, d] = localDate.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, 12, 0, 0) - tzOffsetMin * 60_000;
  const s = notes.stress ?? [];
  const a = notes.anxiety ?? [];
  return {
    id: nextId++,
    timestamp: new Date(utcMs).toISOString(),
    tz_offset_min: tzOffsetMin,
    mood: values.mood ?? 3,
    stress: values.stress ?? 1,
    stress_note_1: s[0] ?? null,
    stress_note_2: s[1] ?? null,
    stress_note_3: s[2] ?? null,
    anxiety: values.anxiety ?? 1,
    anxiety_note_1: a[0] ?? null,
    anxiety_note_2: a[1] ?? null,
    anxiety_note_3: a[2] ?? null,
  };
}
