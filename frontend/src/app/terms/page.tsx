import Link from "next/link";

export const metadata = { title: "Условия использования — Football Stats" };

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-12 leading-7">
      <h1 className="text-3xl font-bold">Условия использования</h1>
      <p>Football Stats — учебный проект. Он показывает результаты матчей из открытого источника openfootball (лицензия CC0) и не гарантирует их полноту и точность.</p>
      <p>Сервис не даёт прогнозов и не предназначен для ставок. Не передавайте свой пароль другим людям: за действия в аккаунте отвечает его владелец.</p>
      <p>Администратор может заблокировать аккаунт, который мешает работе сервиса.</p>
      <Link href="/register" className="font-medium text-primary hover:underline">К регистрации</Link>
    </main>
  );
}
