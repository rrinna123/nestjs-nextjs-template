"use client";

import { type FormEvent, useState } from "react";
import { ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { validate } from "@/features/auth/validation";
import { useApi } from "@/hooks/use-api";
import { useSubmit } from "@/hooks/use-submit";
import { api, type AuthUser } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

const STATUSES = {
  pending: { label: "Ожидает подтверждения", variant: "warning" },
  active: { label: "Активен", variant: "success" },
  blocked: { label: "Заблокирован", variant: "danger" },
} as const;

/** Приглашения и блокировка. Видна только администратору, права дополнительно проверяет backend. */
export function UsersCard({ currentUserId }: { currentUserId: string }) {
  const [page, setPage] = useState(1);
  const users = useApi<Page<AuthUser>>(`/users?limit=10&page=${page}`);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, fieldErrors, submit } = useSubmit();

  function handleInvite(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    void submit(async () => {
      await api("/users/invitations", { method: "POST", body: { email, role } });
      setMessage(`Приглашение отправлено на ${email.trim()}`);
      setEmail("");
      users.reload();
    }, validate({ email: ["email", email] }));
  }

  const toggleBlock = (user: AuthUser) =>
    submit(async () => {
      setMessage(null);
      await api(`/users/${user.id}`, { method: "PATCH", body: { status: user.status === "blocked" ? "active" : "blocked" } });
      users.reload();
    });

  return (
    <Card className="p-5">
      <h2 className="text-lg font-semibold">Пользователи</h2>
      {error && !error.fields.length && <Alert tone="error">{error.message}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <form onSubmit={handleInvite} noValidate className="grid items-start gap-3 sm:grid-cols-[1fr_9rem]">
        <Input label="Пригласить по email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Роль
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="user">Пользователь</option>
            <option value="admin">Админ</option>
          </Select>
        </label>
        <Button type="submit" className="w-fit" loading={pending}>Отправить приглашение</Button>
      </form>
      {users.loading && <LoadingState />}
      {users.error && <ErrorState description={users.error.message} onRetry={users.reload} />}
      <ul className="divide-y">
        {users.data?.items.map((user) => (
          <li key={user.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.email}</p>
              <p className="mt-1 flex flex-wrap gap-1">
                <Badge variant={STATUSES[user.status].variant}>{STATUSES[user.status].label}</Badge>
                {user.role === "admin" && <Badge variant="primary">Админ</Badge>}
              </p>
            </div>
            {user.id !== currentUserId && user.status !== "pending" && (
              <Button variant="outline" size="sm" disabled={pending} onClick={() => void toggleBlock(user)}>
                {user.status === "blocked" ? "Разблокировать" : "Заблокировать"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {users.data && users.data.meta.totalPages > 1 && (
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</Button>
          <span className="text-xs text-muted-foreground">{page} из {users.data.meta.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= users.data.meta.totalPages} onClick={() => setPage(page + 1)}>Вперёд</Button>
        </div>
      )}
    </Card>
  );
}
