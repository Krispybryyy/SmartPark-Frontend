import { useState, useRef, useEffect } from "react";
import { Calendar, Clock, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  getDaysInMonth,
  getManilaNowParts,
  formatManilaDateLabel,
  formatManilaTime12h,
} from "@/lib/manilaTime";

const MONTH_NAMES = [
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

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) {
    const now = getManilaNowParts();
    return { year: now.year, month: now.month, day: now.day };
  }
  return { year: y, month: m, day: d };
}

function getWeekdayShort(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}

function addDaysToDateKey(dateKey: string, daysToAdd: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const d = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function ManilaDatePicker({
  id,
  value,
  min,
  max,
  onChange,
  ariaDescribedBy,
}: {
  id: string;
  value: string;
  min: string;
  max: string;
  onChange: (nextDateKey: string) => void;
  ariaDescribedBy?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = parseDateKey(value);
  const minParts = parseDateKey(min);
  const maxParts = parseDateKey(max);
  const todayKey = getManilaNowParts().dateKey;
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  const [viewYear, setViewYear] = useState(selected.year);
  const [viewMonth, setViewMonth] = useState(selected.month);

  useEffect(() => {
    const parsed = parseDateKey(value);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const canGoPrev =
    viewYear > minParts.year || (viewYear === minParts.year && viewMonth > minParts.month);
  const canGoNext =
    viewYear < maxParts.year || (viewYear === maxParts.year && viewMonth < maxParts.month);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();

  const cells: Array<{ day: number | null; dateKey: string | null }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: null, dateKey: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      day: d,
      dateKey: `${viewYear}-${pad2(viewMonth)}-${pad2(d)}`,
    });
  }

  const tag =
    value === todayKey ? "Today" : value === tomorrowKey ? "Tomorrow" : getWeekdayShort(value);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-describedby={ariaDescribedBy}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-11 rounded-xl border bg-white dark:bg-slate-900 px-2.5 flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
          isOpen
            ? "border-[#0053CC] ring-2 ring-[#0053CC]/15"
            : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0053CC] dark:text-blue-400 shrink-0">
            <Calendar className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex items-baseline gap-1.5 truncate">
            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {formatManilaDateLabel(value)}
            </span>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
              {tag}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#0053CC]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Choose target arrival date"
          className="absolute left-0 top-full mt-2 z-50 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xl animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={!canGoPrev}
              aria-label="Previous month"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <span className="font-poppins text-xs font-bold text-slate-900 dark:text-white">
              {MONTH_NAMES[viewMonth - 1]} {viewYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              disabled={!canGoNext}
              aria-label="Next month"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }

              const dateKey = cell.dateKey;
              const isDisabled = dateKey < min || dateKey > max;
              const isSelected = dateKey === value;
              const isToday = dateKey === todayKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(dateKey);
                    setIsOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-medium transition-colors ${
                    isDisabled
                      ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                      : isSelected
                      ? "bg-[#0053CC] text-white font-bold shadow-xs cursor-pointer"
                      : isToday
                      ? "border border-[#0053CC]/50 text-[#0053CC] dark:text-blue-400 font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={todayKey < min || todayKey > max}
              onClick={() => {
                onChange(todayKey);
                setIsOpen(false);
              }}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              disabled={tomorrowKey < min || tomorrowKey > max}
              onClick={() => {
                onChange(tomorrowKey);
                setIsOpen(false);
              }}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition-colors"
            >
              Tomorrow
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function parseTimeKey(timeKey: string): { hour24: number; minute: number } {
  const [h, m] = timeKey.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return { hour24: 9, minute: 0 };
  return { hour24: Math.max(0, Math.min(23, h)), minute: Math.max(0, Math.min(59, m)) };
}

function to24Hour(hour12: number, period: "AM" | "PM"): number {
  if (period === "AM") return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

export function ManilaTimePicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (nextTimeKey: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { hour24, minute } = parseTimeKey(value);
  const period: "AM" | "PM" = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const hoursList = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const baseMinutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const minutesList = baseMinutes.includes(minute)
    ? baseMinutes
    : [...baseMinutes, minute].sort((a, b) => a - b);

  const updateTime = (nextHour12: number, nextMinute: number, nextPeriod: "AM" | "PM") => {
    const h24 = to24Hour(nextHour12, nextPeriod);
    onChange(`${pad2(h24)}:${pad2(nextMinute)}`);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-11 rounded-xl border bg-white dark:bg-slate-900 px-2.5 flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
          isOpen
            ? "border-[#0053CC] ring-2 ring-[#0053CC]/15"
            : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0053CC] dark:text-blue-400 shrink-0">
            <Clock className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {formatManilaTime12h(value)}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#0053CC]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Choose target arrival time"
          className="absolute left-0 top-full mt-2 z-50 w-64 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 shadow-xl space-y-3 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="grid grid-cols-3 gap-2">
            {/* Hour Column */}
            <div className="space-y-1">
              <p className="text-center text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500">
                Hour
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                {hoursList.map((h) => {
                  const active = h === hour12;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateTime(h, minute, period)}
                      className={`w-full rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#0053CC] text-white"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {pad2(h)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minute Column */}
            <div className="space-y-1">
              <p className="text-center text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500">
                Min
              </p>
              <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                {minutesList.map((m) => {
                  const active = m === minute;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateTime(hour12, m, period)}
                      className={`w-full rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#0053CC] text-white"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {pad2(m)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AM / PM Column */}
            <div className="space-y-1">
              <p className="text-center text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500">
                Period
              </p>
              <div className="space-y-1">
                {(["AM", "PM"] as const).map((p) => {
                  const active = p === period;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateTime(hour12, minute, p)}
                      className={`w-full rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#0053CC] text-white"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quick Campus Hours */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
            {[
              { label: "8 AM", time: "08:00" },
              { label: "10 AM", time: "10:00" },
              { label: "1 PM", time: "13:00" },
              { label: "4 PM", time: "16:00" },
            ].map((preset) => (
              <button
                key={preset.time}
                type="button"
                onClick={() => {
                  onChange(preset.time);
                  setIsOpen(false);
                }}
                className={`flex-1 rounded-lg border py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  value === preset.time
                    ? "border-[#0053CC] bg-blue-50 dark:bg-blue-950/50 text-[#0053CC] dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
