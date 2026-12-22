import type { ImportStatus, ModelVersion } from "@/lib/api/types";

export const PARAM_LABELS: Record<string, { label: string; hint: string }> = {
  windowDays: { label: "Окно данных, дней", hint: "Матчи старше этого срока не учитываются" },
  priorMatches: { label: "Сглаживание, матчей", hint: "Сколько «средних» матчей добавить каждой команде, чтобы новички не получали крайних оценок" },
  halfLifeDays: { label: "Полураспад веса, дней", hint: "Через сколько дней вес матча уменьшается вдвое" },
};

export const VERSION_STATUSES: Record<ModelVersion["status"], { label: string; variant: "primary" | "success" | "danger" }> = {
  training: { label: "Обучается", variant: "primary" },
  ready: { label: "Готова", variant: "success" },
  failed: { label: "Ошибка", variant: "danger" },
};

export const RUN_STATUSES: Record<ImportStatus, { label: string; variant: "neutral" | "primary" | "success" | "warning" | "danger" }> = {
  pending: { label: "В очереди", variant: "neutral" },
  running: { label: "Выполняется", variant: "primary" },
  completed: { label: "Завершён", variant: "success" },
  completed_with_errors: { label: "Есть пропуски", variant: "warning" },
  failed: { label: "Не выполнен", variant: "danger" },
};

export const OUTCOME_LABELS = { home: "Победа хозяев", draw: "Ничья", away: "Победа гостей" } as const;
