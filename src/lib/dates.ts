export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return toLocalDateKey(date);
}

export function formatReadableDate(dateKey: string | null): string {
  if (!dateKey) return "No date";
  const today = toLocalDateKey();
  if (dateKey === today) return "Today";
  if (dateKey === addDays(today, 1)) return "Tomorrow";
  if (dateKey === addDays(today, -1)) return "Yesterday";
  const date = parseLocalDateKey(dateKey);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatTime12h(time24: string | null): string {
  if (!time24) return "";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatRemindAt(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const dateKey = toLocalDateKey(date);
  const datePart = formatReadableDate(dateKey);
  const timePart = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} at ${timePart}`;
}

export function combineDateAndTimeToISO(
  dateKey: string | null,
  time24: string | null
): string | null {
  if (!dateKey && !time24) return null;
  const baseDate = dateKey ? parseLocalDateKey(dateKey) : new Date();
  if (time24) {
    const [h, m] = time24.split(":").map(Number);
    baseDate.setHours(h || 9, m || 0, 0, 0);
  } else {
    baseDate.setHours(9, 0, 0, 0);
  }
  return baseDate.toISOString();
}

export function getLastNDays(n: number, endDateKey: string = toLocalDateKey()): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    days.push(addDays(endDateKey, -i));
  }
  return days;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function getNextRecurrenceDate(
  currentDateKey: string | null,
  recurrence: "none" | "daily" | "weekly" | "monthly"
): string | null {
  if (recurrence === "none") return null;
  const base = parseLocalDateKey(currentDateKey || toLocalDateKey());
  if (recurrence === "daily") base.setDate(base.getDate() + 1);
  if (recurrence === "weekly") base.setDate(base.getDate() + 7);
  if (recurrence === "monthly") base.setMonth(base.getMonth() + 1);
  return toLocalDateKey(base);
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startDayOfWeek + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex, 1 - startDayOfWeek + i);
    cells.push({
      dateKey: toLocalDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function getWeekCalendarGrid(anchorDateKey: string): CalendarCell[] {
  const anchor = parseLocalDateKey(anchorDateKey);
  const startOfWeek = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() - anchor.getDay()
  );
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(
      startOfWeek.getFullYear(),
      startOfWeek.getMonth(),
      startOfWeek.getDate() + i
    );
    cells.push({
      dateKey: toLocalDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === anchor.getMonth(),
    });
  }
  return cells;
}
