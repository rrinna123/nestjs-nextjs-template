"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSubmit } from "@/hooks/use-submit";
import { publicRequest } from "@/lib/api/client";
import { AuthCard, authLinkClass } from "./auth-card";
import { PasswordInput } from "./password-input";
import { useLinkToken } from "./use-link-token";
import { matchPasswords, PASSWORD_HINT, validate } from "./validation";

const MODES = {
  reset: {
    title: "Новый пароль",
    description: "После смены пароля все открытые сессии завершатся.",
    button: "Сохранить пароль",
    path: "/auth/password/reset",
    notice: "reset",
    invalid: "Ссылка уже использована или срок её действия истёк. Запросите новую.",
  },
  invite: {
    title: "Приглашение",
    description: "Задайте имя и пароль, чтобы завершить создание аккаунта.",
    button: "Создать аккаунт",
    path: "/auth/invitations/accept",
    notice: "invited",
    invalid: "Приглашение уже использовано или срок его действия истёк. Попросите администратора отправить новое.",
  },
} as const;

/** Общая форма для сброса пароля и принятия приглашения: обе открываются по ссылке из письма. */
export function NewPasswordForm({ mode }: { mode: keyof typeof MODES }) {
  const text = MODES[mode];
  const token = useLinkToken();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { pending, error, fieldErrors, submit } = useSubmit();

  if (token === undefined) return null;
  if (!token || error?.code === "TOKEN_INVALID" || fieldErrors.token) {
    return (
      <AuthCard
        title="Ссылка не сработала"
        description={text.invalid}
        footer={
          mode === "reset" ? (
            <Link href="/forgot-password" className={authLinkClass}>Запросить новую ссылку</Link>
          ) : (
            <Link href="/login" className={authLinkClass}>Перейти ко входу</Link>
          )
        }
      />
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors = {
      ...validate({
        password: ["newPassword", password],
        ...(mode === "invite" ? { displayName: ["displayName", displayName] as ["displayName", string] } : {}),
      }),
      ...matchPasswords(password, confirmation),
    };
    void submit(async () => {
      const body = { token, password, ...(mode === "invite" ? { displayName } : {}) };
      await publicRequest(text.path, { method: "POST", body });
      router.replace(`/login?notice=${text.notice}`);
    }, errors);
  }

  return (
    <AuthCard title={text.title} description={text.description}>
      {error && <Alert tone="error">{error.message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {mode === "invite" && (
          <Input label="Имя" autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} error={fieldErrors.displayName} />
        )}
        <PasswordInput label="Новый пароль" autoComplete="new-password" placeholder={PASSWORD_HINT} value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErrors.password} />
        <PasswordInput label="Повторите пароль" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} error={fieldErrors.confirmation} />
        <Button type="submit" size="lg" className="w-full" loading={pending}>{text.button}</Button>
      </form>
    </AuthCard>
  );
}
