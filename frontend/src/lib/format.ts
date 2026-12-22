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

/** 0.4567 → «46%». */
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Показатели точности: три знака, чтобы было видно разницу между моделями. */
export function formatMetric(value: number): string {
  return value.toLocaleString("ru-RU", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

/** Ставит точку в конце фразы, если её там ещё нет (даты уже кончаются на «г.»). */
export function endSentence(text: string): string {
  return text.endsWith(".") ? text : `${text}.`;
}
