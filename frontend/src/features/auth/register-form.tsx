"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useSubmit } from "@/hooks/use-submit";
import { publicRequest } from "@/lib/api/client";
import { AuthCard, authLinkClass } from "./auth-card";
import { PasswordInput } from "./password-input";
import { rememberPendingEmail } from "./pending-email";
import { matchPasswords, PASSWORD_HINT, validate } from "./validation";

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ displayName: "", email: "", password: "", confirmation: "" });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const { pending, error, fieldErrors, submit } = useSubmit();

  useEffect(() => {
    // Если настройки не загрузились, форма остаётся: отказ всё равно вернёт сервер.
    publicRequest<{ registrationEnabled: boolean }>("/auth/settings").then(
      (settings) => setIsOpen(settings.registrationEnabled),
      () => undefined,
    );
  }, []);

  const bind = (name: keyof typeof form) => ({
    value: form[name],
    error: fieldErrors[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors = {
      ...validate({ displayName: ["displayName", form.displayName], email: ["email", form.email], password: ["newPassword", form.password] }),
      ...matchPasswords(form.password, form.confirmation),
      ...(acceptTerms ? {} : { acceptTerms: "Нужно принять условия и политику конфиденциальности" }),
    };
    void submit(async () => {
      const { displayName, email, password } = form;
      await publicRequest("/auth/register", { method: "POST", body: { displayName, email, password, acceptTerms } });
      rememberPendingEmail(email);
      router.push("/verify-email");
    }, errors);
  }

  const footer = (
    <>
      Уже есть аккаунт? <Link href="/login" className={authLinkClass}>Войти</Link>
    </>
  );

  if (!isOpen) {
    return <AuthCard title="Регистрация закрыта" description="Новые аккаунты создаются по приглашению. Попросите администратора отправить его на ваш email." footer={footer} />;
  }
  return (
    <AuthCard title="Регистрация" footer={footer}>
      {error && <Alert tone="error">{error.message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label="Имя" autoComplete="name" {...bind("displayName")} />
        <Input label="Email" type="email" autoComplete="email" {...bind("email")} />
        <PasswordInput label="Пароль" autoComplete="new-password" placeholder={PASSWORD_HINT} {...bind("password")} />
        <PasswordInput label="Повторите пароль" autoComplete="new-password" {...bind("confirmation")} />
        <Checkbox
          checked={acceptTerms}
          onChange={(event) => setAcceptTerms(event.target.checked)}
          error={fieldErrors.acceptTerms}
          label={
            <>
              Принимаю <Link href="/terms" target="_blank" className={authLinkClass}>условия использования</Link> и{" "}
              <Link href="/privacy" target="_blank" className={authLinkClass}>политику конфиденциальности</Link>
            </>
          }
        />
        <Button type="submit" size="lg" className="w-full" loading={pending}>Создать аккаунт</Button>
      </form>
    </AuthCard>
  );
}
