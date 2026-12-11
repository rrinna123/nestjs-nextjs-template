import { demoMatches, demoStandings } from "@/app/ui-kit/demo-data";

export const overviewStats = [
  { label: "Матчей в сезоне", value: 380, hint: "Демонстрационные данные" },
  { label: "Забито голов", value: 1024, hint: "2,69 гола за матч" },
  { label: "Команд", value: 20, hint: "Пример турнирной базы" },
  { label: "Турниров", value: 3, hint: "Демо-данные" },
] as const;

export const recentMatches = demoMatches;
export const topStandings = demoStandings;
