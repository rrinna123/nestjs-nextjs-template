"use client";

import { type FormEvent, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/auth-provider";
import { PasswordInput } from "@/features/auth/password-input";
import { matchPasswords, PASSWORD_HINT, validate } from "@/features/auth/validation";
import { useApi } from "@/hooks/use-api";
import { useSubmit } from "@/hooks/use-submit";
import { api, type AuthUser } from "@/lib/api/client";
import type { SessionInfo } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { UsersCard } from "./users-card";

export function SettingsView() {
  const { user } = useAuth();
  return (
    <div>
      <PageHeader title="Настройки" description={user?.email} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ProfileCard />
        <PasswordCard />
        <SessionsCard />
        {user?.role === "admin" && <UsersCard currentUserId={user.id} />}
      </div>
    </div>
  );
}

function ProfileCard() {
  const { user, updateUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [isSaved, setIsSaved] = useState(false);
  const { pending, error, fieldErrors, submit } = useSubmit();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSaved(false);
    void submit(async () => {
      updateUser(await api<AuthUser>("/users/me", { method: "PATCH", body: { displayName } }));
      setIsSaved(true);
    }, validate({ displayName: ["displayName", displayName] }));
  }

  return (
    <Card className="p-5">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h2 className="text-lg font-semibold">Профиль</h2>
        {error && <Alert tone="error">{error.message}</Alert>}
        {isSaved && <Alert tone="success">Имя сохранено</Alert>}
        <Input label="Имя" autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} error={fieldErrors.displayName} />
        <Button type="submit" loading={pending}>Сохранить</Button>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const empty = { currentPassword: "", newPassword: "", confirmation: "" };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, fieldErrors, submit } = useSubmit();
  const bind = (name: keyof typeof empty) => ({
    value: form[name],
    error: fieldErrors[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const { currentPassword, newPassword, confirmation } = form;
    void submit(
      async () => {
        const response = await api<{ message: string }>("/auth/password/change", { method: "POST", body: { currentPassword, newPassword } });
        setForm(empty);
        setMessage(response.message);
      },
      {
        ...validate({ currentPassword: ["required", currentPassword], newPassword: ["newPassword", newPassword] }),
        ...matchPasswords(newPassword, confirmation),
      },
    );
  }

  return (
    <Card className="p-5">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h2 className="text-lg font-semibold">Пароль</h2>
        {error && !error.fields.length && <Alert tone="error">{error.message}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
        <PasswordInput label="Текущий пароль" autoComplete="current-password" {...bind("currentPassword")} />
        <PasswordInput label="Новый пароль" autoComplete="new-password" placeholder={PASSWORD_HINT} {...bind("newPassword")} />
        <PasswordInput label="Повторите новый пароль" autoComplete="new-password" {...bind("confirmation")} />
        <Button type="submit" loading={pending}>Сменить пароль</Button>
      </form>
    </Card>
  );
}

function SessionsCard() {
  const { logout, logoutEverywhere } = useAuth();
  const sessions = useApi<SessionInfo[]>("/auth/sessions");
  const { pending, error, submit } = useSubmit();

  const revoke = (session: SessionInfo) =>
    submit(async () => {
      if (session.isCurrent) return logout();
      await api(`/auth/sessions/${session.id}`, { method: "DELETE" });
      sessions.reload();
    });

  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">Активные сессии</h2>
      {error && <Alert tone="error">{error.message}</Alert>}
      {sessions.loading && <LoadingState />}
      {sessions.error && <ErrorState description={sessions.error.message} onRetry={sessions.reload} />}
      <ul className="divide-y">
        {sessions.data?.map((session) => (
          <li key={session.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {describeBrowser(session.userAgent)}
                {session.isCurrent && <Badge variant="success">Текущая</Badge>}
              </p>
              <p className="text-xs text-muted-foreground">Вход {formatDateTime(session.startedAt)}, активность {formatDateTime(session.lastUsedAt)}</p>
            </div>
            <Button variant="outline" size="sm" disabled={pending} onClick={() => void revoke(session)}>Завершить</Button>
          </li>
        ))}
      </ul>
      <Button variant="danger" className="w-fit" disabled={pending} onClick={() => void submit(logoutEverywhere)}>
        Выйти на всех устройствах
      </Button>
    </Card>
  );
}

function describeBrowser(userAgent: string | null): string {
  if (!userAgent) return "Неизвестное устройство";
  const browser = [["Edg/", "Edge"], ["OPR/", "Opera"], ["Firefox/", "Firefox"], ["Chrome/", "Chrome"], ["Safari/", "Safari"]].find(([key]) => userAgent.includes(key))?.[1];
  const system = [["Android", "Android"], ["iPhone", "iPhone"], ["iPad", "iPad"], ["Windows", "Windows"], ["Mac OS", "macOS"], ["Linux", "Linux"]].find(([key]) => userAgent.includes(key))?.[1];
  return [browser ?? "Браузер", system].filter(Boolean).join(", ");
}
