import { NewPasswordForm } from "@/features/auth/new-password-form";

export const metadata = { title: "Новый пароль — Football Stats" };

export default function ResetPasswordPage() {
  return <NewPasswordForm mode="reset" />;
}
