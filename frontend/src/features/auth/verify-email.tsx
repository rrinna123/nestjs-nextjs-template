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
import { usePendingEmail } from "./pending-email";
import { useLinkToken } from "./use-link-token";
import { validate } from "./validation";

export function VerifyEmail() {
  const token = useLinkToken();
  if (token === undefined) return null;
  return token ? <ConfirmEmail token={token} /> : <CheckMailbox />;
}

/** Подтверждение по кнопке: почтовые сканеры открывают ссылки сами и погасили бы токен заранее. */
function ConfirmEmail({ token }: { token: string }) {
  const router = useRouter();
  const { pending, error, submit } = useSubmit();
  if (error?.code === "TOKEN_INVALID" || error?.code === "VALIDATION_ERROR") {
    return <CheckMailbox title="Ссылка не сработала" intro="Она уже использована или срок её действия истёк. Запросите новое письмо." />;
  }
  return (
    <AuthCard title="Подтвердите email" description="Остался один шаг: подтвердите, что этот адрес ваш.">
      {error && <Alert tone="error">{error.message}</Alert>}
      <Button
        size="lg"
        className="w-full"
        loading={pending}
        onClick={() =>
          void submit(async () => {
            await publicRequest("/auth/email/verify", { method: "POST", body: { token } });
            router.replace("/login?notice=verified");
          })
        }
      >
        Подтвердить
      </Button>
    </AuthCard>
  );
}

function CheckMailbox({ title = "Проверьте почту", intro }: { title?: string; intro?: string }) {
  const pendingEmail = usePendingEmail();
  const [typed, setTyped] = useState<string | null>(null);
  const email = typed ?? pendingEmail;
  const [message, setMessage] = useState<string | null>(null);
  const { pending, error, fieldErrors, submit } = useSubmit();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    void submit(async () => {
      const response = await publicRequest<{ message: string }>("/auth/email/resend", { method: "POST", body: { email } });
      setMessage(response.message);
    }, validate({ email: ["email", email] }));
  }

  return (
    <AuthCard
      title={title}
      description={intro ?? "Мы отправили письмо со ссылкой для подтверждения адреса. Если его нет, загляните в папку «Спам» или запросите ещё раз."}
      footer={<Link href="/login" className={authLinkClass}>Вернуться ко входу</Link>}
    >
      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="error">{error.message}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setTyped(event.target.value)} error={fieldErrors.email} />
        <Button type="submit" variant="outline" size="lg" className="w-full" loading={pending}>Отправить письмо ещё раз</Button>
      </form>
    </AuthCard>
  );
}
