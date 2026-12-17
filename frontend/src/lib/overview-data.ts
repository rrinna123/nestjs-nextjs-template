import { today } from "@/lib/format";

/** Запросы главной страницы. Демонстрационных данных здесь больше нет. */
export const overviewPaths = {
  totals: "/overview",
  competitions: "/competitions?limit=50",
  upcoming: () => `/matches?status=scheduled&dateFrom=${today()}&order=asc&limit=6`,
  latest: "/matches?status=finished&order=desc&limit=6",
};
