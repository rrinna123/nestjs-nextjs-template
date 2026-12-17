import type { FieldErrors } from "@/hooks/use-submit";

/** Те же правила, что на сервере. Здесь они нужны только для быстрой подсказки. */
export const PASSWORD_HINT = "От 10 символов, хотя бы одна буква и одна цифра";

const rules: Record<string, (value: string) => string | null> = {
  email: (value) => (/^\S+@\S+\.\S+$/.test(value.trim()) ? null : "Введите корректный email"),
  newPassword: (value) => {
    if (value.length < 10 || value.length > 128) return "Пароль должен быть от 10 до 128 символов";
    return /\p{L}/u.test(value) && /\d/.test(value) ? null : "Добавьте в пароль хотя бы одну букву и одну цифру";
  },
  displayName: (value) => (value.trim().length >= 2 && value.trim().length <= 100 ? null : "Имя должно быть от 2 до 100 символов"),
  required: (value) => (value ? null : "Заполните это поле"),
};

/** checks: поле → [правило, значение]. Возвращает только ошибки. */
export function validate(checks: Record<string, [rule: keyof typeof rules, value: string]>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, [rule, value]] of Object.entries(checks)) {
    const message = rules[rule](value);
    if (message) errors[field] = message;
  }
  return errors;
}

export function matchPasswords(password: string, confirmation: string): FieldErrors {
  return password === confirmation ? {} : { confirmation: "Пароли не совпадают" };
}

/** Не даёт увести пользователя на чужой сайт через ?next=. */
export function safeNextPath(next: string | null): string {
  if (!next) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin && next.startsWith("/") ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}
