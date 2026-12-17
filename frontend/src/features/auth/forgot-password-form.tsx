"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSubmit } from "@/hooks/use-submit";
import { publicRequest } from "@/lib/api/client";
import { AuthCard, authLinkClass } from "./auth-card";
import { validate } from "./validation";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isSent, setIsSent] = useState(false);
  const { pending, error, fieldErrors, submit } = useSubmit();
  const footer = <Link href="/login" className={authLinkClass}>Вернуться ко входу</Link>;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(async () => {
      await publicRequest("/auth/password/forgot", { method: "POST", body: { email } });
      setIsSent(true);
    }, validate({ email: ["email", email] }));
  }

  if (isSent) {
    return (
      <AuthCard
        title="Проверьте почту"
        description={`Если аккаунт ${email.trim()} существует, мы отправили на него ссылку для нового пароля.`}
        footer={footer}
      >
        <Button variant="outline" size="lg" className="w-full" onClick={() => setIsSent(false)}>Указать другой адрес</Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Забыли пароль?" description="Укажите email, и мы пришлём ссылку для нового пароля." footer={footer}>
      {error && <Alert tone="error">{error.message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} error={fieldErrors.email} />
        <Button type="submit" size="lg" className="w-full" loading={pending}>Отправить ссылку</Button>
      </form>
    </AuthCard>
  );
}
