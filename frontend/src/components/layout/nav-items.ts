export interface NavItem {
  href: string;
  label: string;
  adminOnly?: boolean;
}

export const navItems: NavItem[] = [
  { href: "/", label: "Обзор" },
  { href: "/matches", label: "Матчи" },
  { href: "/competitions", label: "Соревнования" },
  { href: "/teams", label: "Команды" },
  { href: "/statistics", label: "Статистика" },
  { href: "/import", label: "Импорт данных", adminOnly: true },
  { href: "/models", label: "Модели прогнозов", adminOnly: true },
  { href: "/settings", label: "Настройки" },
  { href: "/ui-kit", label: "UI Kit" },
];
