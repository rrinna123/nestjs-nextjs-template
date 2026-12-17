const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };

/** Дата без времени: фиксируем UTC, чтобы день не сдвигался из-за часового пояса. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions = DAY): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("ru-RU", { ...options, timeZone: "UTC" });
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("ru-RU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatNumber(value: number): string {
  return value.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

export function plural(count: number, one: string, few: string, many: string): string {
  const form = { one, few, many, zero: many, two: few, other: many }[new Intl.PluralRules("ru").select(count)];
  return `${formatNumber(count)} ${form}`;
}

/** Сегодняшняя дата по часам пользователя в формате ГГГГ-ММ-ДД. */
export function today(): string {
  return new Date().toLocaleDateString("sv-SE");
}
