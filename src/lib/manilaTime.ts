export const MANILA_TIMEZONE = "Asia/Manila";
export const MANILA_TIMEZONE_LABEL = "Asia/Manila (UTC+8)";
export const MANILA_OFFSET = "+08:00";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Gregorian leap-year calculation matching backend calendar validation.
 */
export function isGregorianLeapYear(year: number): boolean {
  if (year % 400 === 0) return true;
  if (year % 100 === 0) return false;
  return year % 4 === 0;
}

/**
 * Returns the exact number of calendar days for a year and 1-based month.
 */
export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0;
  switch (month) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 2:
      return isGregorianLeapYear(year) ? 29 : 28;
    default:
      return 0;
  }
}

export interface ManilaDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateKey: string;
  timeKey: string;
}

/**
 * Extracts calendar and clock components in Asia/Manila regardless of host/browser timezone.
 */
export function getManilaNowParts(now: Date = new Date()): ManilaDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TIMEZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  let year = 2026;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === "year") year = parseInt(part.value, 10);
    if (part.type === "month") month = parseInt(part.value, 10);
    if (part.type === "day") day = parseInt(part.value, 10);
    if (part.type === "hour") hour = parseInt(part.value, 10) % 24;
    if (part.type === "minute") minute = parseInt(part.value, 10);
    if (part.type === "second") second = parseInt(part.value, 10);
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    timeKey: `${pad2(hour)}:${pad2(minute)}`,
  };
}

/**
 * Computes the Manila calendar date key N calendar months ahead with month-end & leap-year clamping.
 */
export function addManilaCalendarMonths(
  now: Date = new Date(),
  monthsToAdd: number = 1
): { year: number; month: number; day: number; dateKey: string } {
  const parts = getManilaNowParts(now);
  let targetYear = parts.year;
  let targetMonth = parts.month + monthsToAdd;

  while (targetMonth > 12) {
    targetYear += 1;
    targetMonth -= 12;
  }
  while (targetMonth < 1) {
    targetYear -= 1;
    targetMonth += 12;
  }

  const maxDay = getDaysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(parts.day, maxDay);

  return {
    year: targetYear,
    month: targetMonth,
    day: targetDay,
    dateKey: `${targetYear}-${pad2(targetMonth)}-${pad2(targetDay)}`,
  };
}

/**
 * Constructs an unambiguous ISO 8601 instant in Asia/Manila (+08:00) from YYYY-MM-DD and HH:MM strings.
 * Never uses browser-local Date parsing or Date.toISOString() on naive input.
 */
export function buildManilaIsoInstant(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.trim();
  const cleanTime = timeStr.trim();
  const timeMatch = cleanTime.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!timeMatch) {
    throw new Error("Invalid time format. Expected HH:MM or HH:MM:SS.");
  }
  const hh = timeMatch[1];
  const mm = timeMatch[2];
  const ss = timeMatch[3] ?? "00";
  return `${cleanDate}T${hh}:${mm}:${ss}${MANILA_OFFSET}`;
}

export type ManilaTargetValidationErrorType =
  | "MISSING_INPUT"
  | "INVALID_DATE"
  | "INVALID_TIME"
  | "PAST_TIME"
  | "HORIZON_EXCEEDED";

export interface ManilaTargetValidationResult {
  isValid: boolean;
  isoInstant?: string;
  errorType?: ManilaTargetValidationErrorType;
  errorMessage?: string;
}

/**
 * Validates selected Manila date and time strings before making a prediction API request.
 * Enforces explicit calendar rules, valid clock ranges, no past targets, and 1-calendar-month Manila horizon.
 */
export function validateManilaTarget(
  dateStr: string,
  timeStr: string,
  now: Date = new Date()
): ManilaTargetValidationResult {
  const trimmedDate = dateStr.trim();
  const trimmedTime = timeStr.trim();

  if (!trimmedDate || !trimmedTime) {
    return {
      isValid: false,
      errorType: "MISSING_INPUT",
      errorMessage: "Please select both a target date and target time in Asia/Manila.",
    };
  }

  const dateMatch = trimmedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch || !dateMatch[1] || !dateMatch[2] || !dateMatch[3]) {
    return {
      isValid: false,
      errorType: "INVALID_DATE",
      errorMessage: "Invalid date format. Please use a valid YYYY-MM-DD calendar date.",
    };
  }

  const year = parseInt(dateMatch[1], 10);
  const month = parseInt(dateMatch[2], 10);
  const day = parseInt(dateMatch[3], 10);

  if (month < 1 || month > 12) {
    return {
      isValid: false,
      errorType: "INVALID_DATE",
      errorMessage: `Invalid calendar month (${dateMatch[2]}). Month must be between 01 and 12.`,
    };
  }

  const daysInMonth = getDaysInMonth(year, month);
  if (day < 1 || day > daysInMonth) {
    return {
      isValid: false,
      errorType: "INVALID_DATE",
      errorMessage: `Invalid calendar day (${dateMatch[3]}) for ${MONTHS_LONG[month - 1]} ${year}. Valid days: 01–${daysInMonth}.`,
    };
  }

  const timeMatch = trimmedTime.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!timeMatch || !timeMatch[1] || !timeMatch[2]) {
    return {
      isValid: false,
      errorType: "INVALID_TIME",
      errorMessage: "Invalid time format. Please select a valid 24-hour time (HH:MM).",
    };
  }

  const hour = parseInt(timeMatch[1], 10);
  const minute = parseInt(timeMatch[2], 10);
  const second = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return {
      isValid: false,
      errorType: "INVALID_TIME",
      errorMessage: "Invalid clock time. Hour must be 00–23 and minute 00–59.",
    };
  }

  const isoInstant = buildManilaIsoInstant(trimmedDate, `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`);
  const targetMillis = Date.parse(isoInstant);

  if (Number.isNaN(targetMillis)) {
    return {
      isValid: false,
      errorType: "INVALID_DATE",
      errorMessage: "Target date and time could not be resolved to a valid instant.",
    };
  }

  if (targetMillis < now.getTime()) {
    return {
      isValid: false,
      errorType: "PAST_TIME",
      errorMessage:
        "Target timestamp cannot be in the past (Asia/Manila). Select the current time or a future arrival window.",
    };
  }

  const maxHorizon = addManilaCalendarMonths(now, 1);
  const maxHorizonInstant = `${maxHorizon.dateKey}T23:59:59.999${MANILA_OFFSET}`;
  const maxHorizonMillis = Date.parse(maxHorizonInstant);

  if (targetMillis > maxHorizonMillis) {
    return {
      isValid: false,
      errorType: "HORIZON_EXCEEDED",
      errorMessage: `Target exceeds the maximum 1-calendar-month forecast horizon (latest allowed: ${formatManilaDateLabel(
        maxHorizon.dateKey
      )} 23:59 Asia/Manila).`,
    };
  }

  return {
    isValid: true,
    isoInstant,
  };
}

/**
 * Generates sensible, guaranteed-valid default Manila target date and time values.
 * Picks the next campus-hour slot in Asia/Manila so it is never in the past.
 */
export function getDefaultManilaTarget(now: Date = new Date()): { date: string; time: string } {
  const parts = getManilaNowParts(now);

  if (parts.hour < 7) {
    return { date: parts.dateKey, time: "08:00" };
  }

  if (parts.hour < 20) {
    return { date: parts.dateKey, time: `${pad2(parts.hour + 1)}:00` };
  }

  // After 20:00 Manila, default to 09:00 on the next Manila calendar day
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowParts = getManilaNowParts(tomorrow);
  return { date: tomorrowParts.dateKey, time: "09:00" };
}

/**
 * Formats a YYYY-MM-DD date string purely from calendar components without browser timezone drift.
 */
export function formatManilaDateLabel(dateKey: string, style: "short" | "long" = "short"): string {
  const match = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match || !match[1] || !match[2] || !match[3]) return dateKey;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12) return dateKey;
  const monthName = style === "long" ? MONTHS_LONG[month - 1] : MONTHS_SHORT[month - 1];
  return `${monthName} ${pad2(day)}, ${year}`;
}

/**
 * Formats a 24-hour HH:MM string (or "YYYY-MM-DD HH:mm" timestamp) into 12-hour readable time.
 */
export function formatManilaTime12h(timeOrTimestamp: string): string {
  const trimmed = timeOrTimestamp.trim();
  const match = trimmed.match(/(\d{2}):(\d{2})/);
  if (!match || !match[1] || !match[2]) return trimmed;
  const hour = parseInt(match[1], 10);
  const minute = match[2];
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

/**
 * Formats a backend Manila datetime string ("YYYY-MM-DD HH:mm") into readable date + 12h time.
 */
export function formatManilaRequestedDateTime(requestedTime: string): string {
  const match = requestedTime.trim().match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
  if (!match || !match[1] || !match[2]) return requestedTime;
  return `${formatManilaDateLabel(match[1])} • ${formatManilaTime12h(match[2])}`;
}
