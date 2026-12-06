import fs from 'node:fs/promises';
import path from 'node:path';
import type { CalendarDay, LocaleConfig, FixedFeast, MovableFeast, FeastRank, IconCategory, FastingType, DayOverride } from './types.ts';
import { getOrthodoxEaster, diffDays, getFastingType, formatDateISO } from './paschalion.ts';

export async function loadLocale(localePath: string): Promise<LocaleConfig> {
  const content = await fs.readFile(localePath, 'utf8');
  return JSON.parse(content) as LocaleConfig;
}

export async function loadYearOverrides(overridesDir: string, localeCode: string, year: number): Promise<Record<string, DayOverride>> {
  const filePath = path.join(overridesDir, `${localeCode}-${year}.json`);
  try {
    const content = await fs.readFile(filePath, 'utf8');
    const data = JSON.parse(content);
    return data.days || {};
  } catch (err: any) {
    if (err && err.code === 'ENOENT') {
      return {};
    }
    throw err;
  }
}

const rankWeight: Record<FeastRank, number> = {
  'red-cross': 3,
  'black-cross': 2,
  'simple': 1
};

export function buildYearCalendar(locale: LocaleConfig, year: number, overrides?: Record<string, DayOverride>): CalendarDay[] {
  const easter = getOrthodoxEaster(year);
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const daysInYear = isLeap ? 366 : 365;

  // Map fixed feasts by "MM-DD"
  const fixedMap = new Map<string, FixedFeast[]>();
  for (const f of locale.fixedFeasts) {
    const key = `${String(f.month).padStart(2, '0')}-${String(f.day).padStart(2, '0')}`;
    const list = fixedMap.get(key) || [];
    list.push(f);
    fixedMap.set(key, list);
  }

  // Map movable feasts by offset
  const movableMap = new Map<number, MovableFeast[]>();
  for (const m of locale.movableFeasts) {
    const list = movableMap.get(m.offset) || [];
    list.push(m);
    movableMap.set(m.offset, list);
  }

  const calendarDays: CalendarDay[] = [];
  let currentDate = new Date(Date.UTC(year, 0, 1));

  for (let i = 0; i < daysInYear; i++) {
    const m = currentDate.getUTCMonth() + 1;
    const d = currentDate.getUTCDate();
    const weekday = currentDate.getUTCDay();
    const dateStr = formatDateISO(currentDate);
    const offset = diffDays(currentDate, easter);

    const fixedList = fixedMap.get(`${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`) || [];
    const movableList = movableMap.get(offset) || [];

    const allTitles: string[] = [];
    let bestRank: FeastRank = 'simple';
    let bestWeight = 0;
    let selectedFeast: FixedFeast | MovableFeast | undefined = undefined;
    let isMovable = false;
    let feastOverride: FastingType | undefined = undefined;
    let iconSlug = 'default';
    let category: IconCategory = 'default';
    let note: string | undefined = undefined;

    // Collect movable feasts first (they take primary precedence if rank >= red-cross)
    for (const mf of movableList) {
      allTitles.push(mf.title);
      const w = rankWeight[mf.rank];
      if (w > bestWeight || (w === bestWeight && !isMovable)) {
        bestWeight = w;
        bestRank = mf.rank;
        selectedFeast = mf;
        isMovable = true;
      }
      if (mf.fastingOverride) feastOverride = mf.fastingOverride;
      if (mf.icon) iconSlug = mf.icon;
      if (mf.category) category = mf.category;
      if (mf.note) note = mf.note;
    }

    // Collect fixed feasts
    for (const ff of fixedList) {
      allTitles.push(ff.title);
      const w = rankWeight[ff.rank];
      // Movable red-cross takes precedence, otherwise highest weight wins
      const movablePrimary = isMovable && bestWeight >= rankWeight['red-cross'] && w <= bestWeight;
      if (!movablePrimary && (w > bestWeight || (w === bestWeight && !selectedFeast))) {
        bestWeight = w;
        bestRank = ff.rank;
        selectedFeast = ff;
        isMovable = false;
      }
      if (!feastOverride && ff.fastingOverride) feastOverride = ff.fastingOverride;
      if (iconSlug === 'default' && ff.icon) iconSlug = ff.icon;
      if (category === 'default' && ff.category) category = ff.category;
      if (!note && ff.note) note = ff.note;
    }

    // Fallback title if no feast
    let title = '';
    if (allTitles.length > 0) {
      title = allTitles.join(', ');
    } else if (weekday === 0) {
      title = locale.code === 'ro' ? 'Duminică' : 'Sunday';
    }

    if (iconSlug === 'default' && category !== 'default') {
      iconSlug = category;
    }

    const fasting = getFastingType(currentDate, easter, feastOverride);
    const fastingLabel = locale.labels.fasting[fasting];

    let imageUrl: string | undefined = undefined;

    const dayObj: CalendarDay = {
      date: dateStr,
      year,
      month: m,
      day: d,
      weekday,
      title,
      allTitles,
      rank: bestRank,
      fasting,
      fastingLabel,
      iconSlug,
      category,
      note,
      isMovable
    };

    if (overrides && overrides[dateStr]) {
      const ov = overrides[dateStr];
      if (ov.title) {
        dayObj.title = ov.title;
      }
      const combinedTitles = ov.allTitles ?? (ov.title ? [ov.title] : []);
      for (const t of combinedTitles) {
        if (!dayObj.allTitles.includes(t)) {
          dayObj.allTitles.push(t);
        }
      }
      if (dayObj.title === '' && dayObj.allTitles.length > 0) {
        dayObj.title = dayObj.allTitles.join(', ');
      }
      if (ov.rank) {
        if (dayObj.rank === 'red-cross') {
          // keep red-cross
        } else {
          dayObj.rank = ov.rank;
        }
      }
      if (ov.fasting) {
        dayObj.fasting = ov.fasting;
        dayObj.fastingLabel = locale.labels.fasting[dayObj.fasting];
      } else if (ov.fastingLabel) {
        dayObj.fastingLabel = ov.fastingLabel;
      }
      if (ov.imageUrl) {
        dayObj.imageUrl = ov.imageUrl;
      }
      if (ov.iconPageUrl) {
        dayObj.iconPageUrl = ov.iconPageUrl;
      }
      if (ov.sourceUrl) {
        dayObj.sourceUrl = ov.sourceUrl;
      }
      if (ov.note && !dayObj.note) {
        dayObj.note = ov.note;
      }
    }

    calendarDays.push(dayObj);

    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
  }

  return calendarDays;
}

export function buildCalendarRange(locale: LocaleConfig, years: number[], overridesByYear?: Record<number, Record<string, DayOverride>>): CalendarDay[] {
  const result: CalendarDay[] = [];
  for (const year of years) {
    const ov = overridesByYear ? overridesByYear[year] : undefined;
    result.push(...buildYearCalendar(locale, year, ov));
  }
  return result;
}
