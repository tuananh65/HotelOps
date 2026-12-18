// Calendar dates have no time zone. SQL datetime values without an offset represent UTC.
export function calendarDate(value?: string | null) {
  const day = value?.slice(0, 10);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split("-").reverse().join("/") : "—";
}

export function instant(value: string) {
  return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z");
}

const formats = new Map<string, Intl.DateTimeFormat>();
export function displayTime(value?: string | null, seconds = false, timeZone?: string) {
  if (!value) return "—";
  if (value.length === 10) return calendarDate(value);
  const time = instant(value);
  if (!Number.isFinite(time)) return "—";
  const key = `${timeZone || "local"}-${seconds}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("vi-VN", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: seconds ? "2-digit" : undefined,
    });
    formats.set(key, format);
  }
  const parts = Object.fromEntries(format.formatToParts(time).map(p => [p.type, p.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}${seconds ? ":" + parts.second : ""}`;
}

export const auditTime = (value?: string) => displayTime(value, true);

export function weekdayDate(day: string, weekday: "short" | "long" = "short") {
  const name = new Date(day + "T12:00:00").toLocaleDateString("vi-VN", { weekday });
  return `${name} · ${calendarDate(day)}`;
}
