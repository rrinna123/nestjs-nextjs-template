export interface Dataset {
  key: string;
  /** Путь внутри репозитория openfootball/europe. */
  file: string;
  title: string;
  country: { code: string; name: string };
  competition: { code: string; name: string };
  season: { name: string; startYear: number; endYear: number };
  /** Источник не указывает часовой пояс: время трактуется как местное для лиги. */
  timeZone: string;
}

const UKRAINE = {
  country: { code: 'UA', name: 'Украина' },
  competition: { code: 'ua1', name: 'Премьер-лига Украины' },
  timeZone: 'Europe/Kyiv',
};
const NETHERLANDS = {
  country: { code: 'NL', name: 'Нидерланды' },
  competition: { code: 'nl1', name: 'Эредивизи' },
  timeZone: 'Europe/Amsterdam',
};

function dataset(folder: string, league: typeof UKRAINE, startYear: number): Dataset {
  const short = `${startYear}-${String(startYear + 1).slice(2)}`;
  const seasonName = short.replace('-', '/');
  return {
    ...league,
    key: `${league.competition.code}-${short}`,
    file: `${folder}/${short}_${league.competition.code}.txt`,
    title: `${league.competition.name}, ${seasonName}`,
    season: { name: seasonName, startYear, endYear: startYear + 1 },
  };
}

/** Ограниченный набор первого импорта. Новая лига добавляется одной строкой. */
export const DATASETS: readonly Dataset[] = [
  dataset('ukraine', UKRAINE, 2023),
  dataset('ukraine', UKRAINE, 2024),
  dataset('netherlands', NETHERLANDS, 2025),
  dataset('netherlands', NETHERLANDS, 2026),
];

export const DATASET_KEYS = DATASETS.map((item) => item.key);
