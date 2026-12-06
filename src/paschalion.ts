import type { FastingType } from './types.ts';

export function getOrthodoxEaster(year: number): Date {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  const offset = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  return new Date(Date.UTC(year, month - 1, day + offset));
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function formatDateISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDays(a: Date, b: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const utc1 = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const utc2 = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((utc1 - utc2) / msPerDay);
}

export function getFastingType(date: Date, easter: Date, override?: FastingType): FastingType {
  if (override !== undefined) {
    return override;
  }

  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  const weekday = date.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const offset = diffDays(date, easter);

  // Fast-free weeks
  // 1. Dec 25 – Jan 4
  if ((m === 12 && d >= 25) || (m === 1 && d <= 4)) {
    return 'fast-free';
  }
  // 2. Publican & Pharisee week: offset >= -69 && offset <= -63
  if (offset >= -69 && offset <= -63) {
    return 'fast-free';
  }
  // 3. Bright Week: offset >= 1 && offset <= 6
  if (offset >= 1 && offset <= 6) {
    return 'fast-free';
  }
  // 4. Pentecost week: offset >= 50 && offset <= 55
  if (offset >= 50 && offset <= 55) {
    return 'fast-free';
  }

  // Cheesefare week: offset >= -55 && offset <= -49 -> 'dairy'
  if (offset >= -55 && offset <= -49) {
    return 'dairy';
  }

  // Strict single days
  if ((m === 1 && d === 5) || (m === 8 && d === 29) || (m === 9 && d === 14)) {
    return 'strict';
  }

  // Great Lent: offset >= -48 && offset <= -1
  if (offset >= -48 && offset <= -1) {
    if (offset === -7) return 'fish'; // Palm Sunday
    if (offset === -2) return 'strict'; // Great Friday
    if (offset === -1) return 'strict'; // Holy Saturday
    if (weekday === 0 || weekday === 6) {
      return 'oil-wine'; // Sat/Sun in Great Lent (except Holy Saturday handled above)
    }
    return 'strict';
  }

  // Apostles' Fast: offset >= 57 through June 28
  if (offset >= 57 && (m < 6 || (m === 6 && d <= 28))) {
    if (weekday === 0 || weekday === 6) return 'fish';
    if (weekday === 2 || weekday === 4) return 'oil-wine'; // Tue/Thu
    return 'strict'; // Mon/Wed/Fri
  }

  // Dormition Fast: Aug 1 – Aug 14
  if (m === 8 && d >= 1 && d <= 14) {
    if (m === 8 && d === 6) return 'fish'; // Transfiguration
    if (weekday === 0 || weekday === 6) return 'oil-wine';
    return 'strict';
  }

  // Nativity Fast: Nov 15 – Dec 24
  if ((m === 11 && d >= 15) || (m === 12 && d <= 24)) {
    if (m === 11 && d === 21) return 'fish'; // Entrance of Theotokos
    if (m === 12 && d >= 20 && d <= 24) {
      return (weekday === 0 || weekday === 6) ? 'oil-wine' : 'strict';
    }
    if (weekday === 0 || weekday === 6) return 'fish';
    if (weekday === 2 || weekday === 4) return 'oil-wine';
    return 'strict';
  }

  // Ordinary Wednesdays & Fridays
  if (weekday === 3 || weekday === 5) {
    return 'strict';
  }

  return 'none';
}
