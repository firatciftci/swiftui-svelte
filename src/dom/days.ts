export type Day = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const instantPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/i;

function instant({ year, month, day }: Day): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function fromInstant(date: Date): Day {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function localDay(date: Date): Day {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

export function parseDay(value: unknown): Day | null {
  if (typeof value !== "string") return null;
  const match = dayPattern.exec(value);
  if (match == null) return null;
  const day = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  return dayString(fromInstant(instant(day))) === value ? day : null;
}

export function instantOf(value: unknown): Date | null {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" || !instantPattern.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function itemsOf(value: unknown, isMultiple: boolean): Array<unknown> {
  if (!isMultiple) return [value];
  return Array.isArray(value) ? value : [];
}

export function daysOf(value: unknown, isMultiple: boolean): Array<Day> {
  const days: Array<Day> = [];
  const seen = new Set<string>();
  for (const item of itemsOf(value, isMultiple)) {
    const day = parseDay(item);
    if (day == null || seen.has(dayString(day))) continue;
    seen.add(dayString(day));
    days.push(day);
  }
  return days;
}

export function toggled(days: ReadonlySet<string>, day: string): Array<string> {
  const next = new Set(days);
  if (next.has(day)) next.delete(day);
  else next.add(day);
  return [...next].toSorted((a, b) => a.localeCompare(b));
}

export function boundOf(value: unknown): Day | null {
  const day = parseDay(value);
  if (day != null) return day;
  const date = instantOf(value);
  return date == null ? null : localDay(date);
}

export function dayString({ year, month, day }: Day): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function compareDays(a: Day, b: Day): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

export function clampDay(day: Day, lower: Day | null, upper: Day | null): Day {
  if (lower != null && compareDays(day, lower) < 0) return lower;
  if (upper != null && compareDays(day, upper) > 0)
    return lower != null && compareDays(upper, lower) < 0 ? lower : upper;
  return day;
}

export function addDays(day: Day, count: number): Day {
  const date = instant(day);
  date.setUTCDate(date.getUTCDate() + count);
  return fromInstant(date);
}

function daysInMonth(year: number, month: number): number {
  return addDays({ year, month: month + 1, day: 1 }, -1).day;
}

export function addMonths(day: Day, count: number): Day {
  const index = day.year * 12 + day.month - 1 + count;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return { year, month, day: Math.min(day.day, daysInMonth(year, month)) };
}

export function weekdayOf(day: Day): number {
  return instant(day).getUTCDay();
}

export function monthGrid(
  year: number,
  month: number,
  firstWeekday: number,
): Array<Array<Day | null>> {
  const lead = (weekdayOf({ year, month, day: 1 }) - firstWeekday + 7) % 7;
  const length = daysInMonth(year, month);
  const weeks: Array<Array<Day | null>> = [];
  for (let row = 0; row < 6; row += 1) {
    const week: Array<Day | null> = [];
    for (let column = 0; column < 7; column += 1) {
      const date = row * 7 + column - lead + 1;
      week.push(
        date >= 1 && date <= length ? { year, month, day: date } : null,
      );
    }
    weeks.push(week);
  }
  return weeks;
}

export function firstWeekday(locale: string): number {
  const language = new Intl.Locale(locale);
  const reader: unknown = Reflect.get(language, "getWeekInfo");
  const info: unknown =
    typeof reader === "function"
      ? Reflect.apply(reader, language, [])
      : Reflect.get(language, "weekInfo");
  if (typeof info !== "object" || info == null || !("firstDay" in info))
    return 0;
  const { firstDay } = info;
  return typeof firstDay === "number" ? firstDay % 7 : 0;
}

export function utcFormat(
  options: Intl.DateTimeFormatOptions,
): (day: Day) => string {
  const format = new Intl.DateTimeFormat(undefined, {
    ...options,
    timeZone: "UTC",
  });
  return (day) => format.format(instant(day));
}
