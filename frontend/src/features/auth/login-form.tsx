"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useSubmit } from "@/hooks/use-submit";
import { AuthCard, authLinkClass } from "./auth-card";
import { useAuth } from "./auth-provider";
import { PasswordInput } from "./password-input";
import { rememberPendingEmail } from "./pending-email";
import { safeNextPath, validate } from "./validation";

const NOTICES: Record<string, string> = {
  verified: "Email подтверждён. Теперь можно войти.",
  reset: "Пароль изменён. Войдите с новым паролем.",
  invited: "Аккаунт создан. Войдите с заданным паролем.",
};

export function LoginForm() {
  const { status, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const { pending, error, fieldErrors, submit } = useSubmit();
  const notice = NOTICES[params.get("notice") ?? ""];

  useEffect(() => {
    if (status === "authenticated") router.replace(safeNextPath(params.get("next")));
  }, [status, params, router]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors = validate({ email: ["email", email], password: ["required", password] });
    void submit(async () => {
      await login({ email, password, rememberMe });
    }, errors);
  }

  return (
    <AuthCard
      title="Вход"
      footer={
        <>
          Нет аккаунта? <Link href="/register" className={authLinkClass}>Зарегистрироваться</Link>
        </>
      }
    >
      {notice && !error && <Alert tone="success">{notice}</Alert>}
      {error && (
        <Alert tone="error">
          {error.message}
          {error.code === "EMAIL_NOT_VERIFIED" && (
            <>
              .{" "}
              <Link href="/verify-email" onClick={() => rememberPendingEmail(email)} className="font-medium underline">
                Отправить письмо ещё раз
              </Link>
            </>
          )}
        </Alert>
      )}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
        <PasswordInput label="Пароль" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErrors.password} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox label="Запомнить меня" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
          <Link href="/forgot-password" className={`text-sm ${authLinkClass}`}>Забыли пароль?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>Войти</Button>
      </form>
    </AuthCard>
  );
}
