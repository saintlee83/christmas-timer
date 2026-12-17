export interface TimezoneOption {
  id: string;
  label: string;
  shortLabel: string;
  region: string;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { id: "local", label: "기기 시간", shortLabel: "Local", region: "Your Device" },
  { id: "UTC", label: "UTC", shortLabel: "UTC", region: "Prime Meridian" },
  { id: "America/New_York", label: "뉴욕", shortLabel: "EST", region: "North America" },
  { id: "Europe/London", label: "런던", shortLabel: "GMT", region: "Europe" },
  { id: "Europe/Paris", label: "파리", shortLabel: "CET", region: "Europe" },
  { id: "Asia/Seoul", label: "서울", shortLabel: "KST", region: "East Asia" },
  { id: "Asia/Tokyo", label: "도쿄", shortLabel: "JST", region: "East Asia" },
  { id: "Australia/Sydney", label: "시드니", shortLabel: "AEDT", region: "Oceania" },
];

export interface CountdownSnapshot {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSecondsRemaining: number;
  targetYear: number;
  isChristmasDay: boolean;
  isChristmasEve: boolean;
  yearProgress: number;
  resolvedTimeZone: string;
  targetDateLabel: string;
  currentTimeLabel: string;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    partsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getPartsFormatter(timeZone).formatToParts(date);
  const lookup: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      lookup[part.type] = Number.parseInt(part.value, 10);
    }
  }
  return {
    year: lookup.year,
    month: lookup.month,
    day: lookup.day,
    hour: lookup.hour === 24 ? 0 : lookup.hour,
    minute: lookup.minute,
    second: lookup.second,
  };
}

/**
 * Resolves the exact UTC epoch timestamp for midnight (00:00:00) on a calendar
 * date in any IANA time zone, iterating twice to eliminate DST offset drift.
 */
export function getZonedMidnightUtc(
  year: number,
  month: number,
  day: number,
  timeZone: string
): number {
  let guess = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  for (let i = 0; i < 2; i += 1) {
    const zoned = getZonedParts(new Date(guess), timeZone);
    const zonedAsUtc = Date.UTC(
      zoned.year,
      zoned.month - 1,
      zoned.day,
      zoned.hour,
      zoned.minute,
      zoned.second,
      0
    );
    const targetAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
    guess += targetAsUtc - zonedAsUtc;
  }
  return guess;
}

export function resolveTimeZoneId(selectedId: string): string {
  if (selectedId !== "local") {
    return selectedId;
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function computeChristmasCountdown(
  nowMs: number,
  selectedTimeZone: string,
  previewCelebration = false
): CountdownSnapshot {
  const resolvedTimeZone = resolveTimeZoneId(selectedTimeZone);
  const nowDate = new Date(nowMs);
  const current = getZonedParts(nowDate, resolvedTimeZone);

  const onChristmasCalendarDay = current.month === 12 && current.day === 25;
  const isChristmasDay = previewCelebration || onChristmasCalendarDay;
  const isChristmasEve = !isChristmasDay && current.month === 12 && current.day === 24;

  const targetYear =
    current.month === 12 && current.day > 25 ? current.year + 1 : current.year;

  const targetMidnightUtc = getZonedMidnightUtc(targetYear, 12, 25, resolvedTimeZone);
  const prevCycleStartUtc = getZonedMidnightUtc(targetYear - 1, 12, 26, resolvedTimeZone);

  const diffMs = Math.max(0, targetMidnightUtc - nowMs);
  const totalSecondsRemaining = isChristmasDay ? 0 : Math.ceil(diffMs / 1000);

  const days = Math.floor(totalSecondsRemaining / 86400);
  const hours = Math.floor((totalSecondsRemaining % 86400) / 3600);
  const minutes = Math.floor((totalSecondsRemaining % 3600) / 60);
  const seconds = totalSecondsRemaining % 60;

  const totalSpan = Math.max(1, targetMidnightUtc - prevCycleStartUtc);
  const rawProgress = isChristmasDay
    ? 1
    : Math.min(1, Math.max(0, (nowMs - prevCycleStartUtc) / totalSpan));

  let currentTimeLabel = "";
  try {
    currentTimeLabel = new Intl.DateTimeFormat("en-US", {
      timeZone: resolvedTimeZone,
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(nowDate);
  } catch {
    currentTimeLabel = nowDate.toISOString().slice(11, 19);
  }

  return {
    days,
    hours,
    minutes,
    seconds,
    totalSecondsRemaining,
    targetYear,
    isChristmasDay,
    isChristmasEve,
    yearProgress: rawProgress,
    resolvedTimeZone,
    targetDateLabel: `Dec 25, ${targetYear} · 00:00`,
    currentTimeLabel,
  };
}

export function padTwo(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}
