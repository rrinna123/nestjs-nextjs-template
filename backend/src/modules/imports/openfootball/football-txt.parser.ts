import type { MatchStatus } from '@modules/matches/match.entities.js';

/** Общий внутренний формат: следующий источник должен приводить данные к нему же. */
export interface ParsedMatch {
  lineNumber: number;
  rawRecord: string;
  matchday: number | null;
  date: string;
  time: string | null;
  homeTeam: string;
  awayTeam: string;
  status: MatchStatus;
  isAwarded: boolean;
  homeScore: number | null;
  awayScore: number | null;
  homeScoreHt: number | null;
  awayScoreHt: number | null;
}

export interface ParseProblem {
  lineNumber: number;
  rawRecord: string;
  message: string;
}

export interface ParseResult {
  matches: ParsedMatch[];
  problems: ParseProblem[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ROUND = /^\s*▪\s*(.+?)\s*$/;
const DATE = /^\s*(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Z][a-z]{2})\s+(\d{1,2})(?:\s+(\d{4}))?\s*$/;
const MATCH = /^\s+(?:(\d{1,2}:\d{2})\s+)?(\S.*?)\s+v\s+(\S.*?)(?:\s{2,}(\S.*?))?\s*$/;
const RESULT = /^(\d{1,2})-(\d{1,2})(?:\s+\((\d{1,2})-(\d{1,2})\))?(?:\s+\[(\w+)\])?$/;
const NOTE = /^\[(\w+)\]$/;

class LineError extends Error {}

/**
 * Разбирает Football.TXT. Особенности формата:
 * год указан только у первой даты, дальше он следует из сезона;
 * время указано у первого матча слота, у следующих строк оно то же самое;
 * строка без счёта означает, что матч ещё не сыгран.
 */
export function parseFootballTxt(content: string, season: { startYear: number; endYear: number }): ParseResult {
  const result: ParseResult = { matches: [], problems: [] };
  let matchday: number | null = null;
  let date: string | null = null;
  let time: string | null = null;

  content.split(/\r?\n/).forEach((line, index) => {
    const lineNumber = index + 1;
    const text = line.trim();
    if (!text || text.startsWith('#') || text.startsWith('=')) return;
    try {
      const round = ROUND.exec(line);
      if (round) {
        matchday = Number(/\d+/.exec(round[1])?.[0]) || null;
        date = null;
        time = null;
        return;
      }
      const day = DATE.exec(line);
      if (day) {
        // Сбрасываем заранее: при ошибке в дате матчи не должны получить предыдущую.
        date = null;
        time = null;
        date = parseDate(day, season);
        return;
      }
      const match = MATCH.exec(line);
      if (!match) throw new LineError('Строка не распознана');
      if (!date) throw new LineError('Матч указан без корректной даты');
      time = match[1]?.padStart(5, '0') ?? time;
      result.matches.push({
        lineNumber,
        rawRecord: text,
        matchday,
        date,
        time,
        ...parseTeams(match[2], match[3]),
        ...parseResult(match[4]),
      });
    } catch (error) {
      if (!(error instanceof LineError)) throw error;
      result.problems.push({ lineNumber, rawRecord: text, message: error.message });
    }
  });
  return result;
}

function parseDate([, weekday, monthName, dayText, yearText]: RegExpExecArray, season: { startYear: number; endYear: number }): string {
  const month = MONTHS.indexOf(monthName);
  const day = Number(dayText);
  const year = yearText ? Number(yearText) : month >= 6 ? season.startYear : season.endYear;
  const value = new Date(Date.UTC(year, month, day));
  if (month < 0 || value.getUTCMonth() !== month || value.getUTCDate() !== day) {
    throw new LineError('Такой даты не существует');
  }
  if (WEEKDAYS[value.getUTCDay()] !== weekday) {
    throw new LineError(`День недели не совпадает с датой ${value.toISOString().slice(0, 10)}`);
  }
  return value.toISOString().slice(0, 10);
}

function parseTeams(homeTeam: string, awayTeam: string) {
  if (homeTeam === awayTeam) throw new LineError('Команда не может играть сама с собой');
  if (homeTeam.length > 100 || awayTeam.length > 100) throw new LineError('Слишком длинное название команды');
  return { homeTeam, awayTeam };
}

function parseResult(text: string | undefined) {
  const empty = { isAwarded: false, homeScore: null, awayScore: null, homeScoreHt: null, awayScoreHt: null };
  if (!text) return { ...empty, status: 'scheduled' as const };

  const note = NOTE.exec(text)?.[1];
  if (note === 'cancelled' || note === 'postponed') return { ...empty, status: note as 'cancelled' | 'postponed' };

  const score = RESULT.exec(text);
  if (!score || (score[5] && score[5] !== 'awarded')) throw new LineError(`Не удалось разобрать результат «${text}»`);
  const isAwarded = score[5] === 'awarded';
  const homeScore = Number(score[1]);
  const awayScore = Number(score[2]);
  let homeScoreHt = score[3] === undefined ? null : Number(score[3]);
  let awayScoreHt = score[4] === undefined ? null : Number(score[4]);
  // Источник опускает счёт тайма при 0-0: другим он в таком матче быть не мог.
  if (!isAwarded && homeScoreHt === null && homeScore + awayScore === 0) {
    homeScoreHt = 0;
    awayScoreHt = 0;
  }
  if ((homeScoreHt ?? 0) > homeScore || (awayScoreHt ?? 0) > awayScore) {
    throw new LineError('Счёт первого тайма больше итогового');
  }
  return { status: 'finished' as const, isAwarded, homeScore, awayScore, homeScoreHt, awayScoreHt };
}

/** Переводит местные дату и время лиги в UTC с учётом летнего времени. */
export function toUtc(date: string, time: string, timeZone: string): Date {
  const wallClock = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (timestamp: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      }).formatToParts(timestamp).map((part) => [part.type, part.value]),
    );
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`) - timestamp;
  };
  const guess = wallClock - offsetAt(wallClock);
  return new Date(wallClock - offsetAt(guess));
}

const GENERIC_WORDS = new Set(['FC', 'FK', 'NK', 'SC', 'SK', 'SBV', 'AFC', 'PEC', 'NAC', 'LNZ']);

/** Три буквы для заглушки эмблемы, когда самой эмблемы нет. */
export function makeShortName(name: string): string {
  const words = name.split(/\s+/);
  const main = words.find((word) => !GENERIC_WORDS.has(word) && /\p{L}/u.test(word)) ?? words[0];
  return main.replace(/[^\p{L}]/gu, '').slice(0, 3).toUpperCase();
}
