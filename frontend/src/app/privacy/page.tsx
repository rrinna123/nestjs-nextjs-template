import Link from "next/link";

export const metadata = { title: "Политика конфиденциальности — Football Stats" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-12 leading-7">
      <h1 className="text-3xl font-bold">Политика конфиденциальности</h1>
      <p>Мы храним имя, email, хеш пароля, список активных сессий с названием браузера и журнал действий в аккаунте. Сам пароль и IP-адрес не сохраняются.</p>
      <p>Данные нужны только для входа и безопасности аккаунта. Они не передаются третьим лицам и не используются для рекламы.</p>
      <p>Для входа используется одна обязательная cookie. Аналитических и рекламных cookie нет.</p>
      <p>Чтобы удалить аккаунт, обратитесь к администратору проекта.</p>
      <Link href="/register" className="font-medium text-primary hover:underline">К регистрации</Link>
    </main>
  );
}
