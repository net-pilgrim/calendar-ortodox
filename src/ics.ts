import type { CalendarDay, FeastRank, FastingType, LocaleConfig } from './types.ts';
import { addDays } from './paschalion.ts';

export interface IcsOptions {
  locale: LocaleConfig;
  baseUrl: string; // normalized without trailing slash
  feedName: string;
  mode: 'all' | 'major';
  resolveIcon: (day: CalendarDay) => { url: string; mimeType: string };
  dtstamp?: string; // YYYYMMDDTHHMMSSZ
}

export function getFeastEmoji(rank: FeastRank): string {
  switch (rank) {
    case 'red-cross':
      return '🔴✝️';
    case 'black-cross':
      return '⚫†';
    case 'simple':
      return '';
  }
}

export function getFastingEmoji(fasting: FastingType): string {
  switch (fasting) {
    case 'strict':
      return '🌿';
    case 'oil-wine':
      return '🍷';
    case 'fish':
      return '🐟';
    case 'dairy':
      return '🧀';
    case 'fast-free':
      return '✨';
    case 'none':
      return '';
  }
}

export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n');
}

export function foldLine(line: string): string {
  const maxOctets = 75;
  let folded = '';
  let currentLineBytes = 0;
  let isFirst = true;

  for (const ch of line) {
    const chBytes = Buffer.byteLength(ch, 'utf8');
    const limit = isFirst ? maxOctets : maxOctets - 1;

    if (currentLineBytes + chBytes > limit) {
      folded += '\r\n ';
      currentLineBytes = 0;
      isFirst = false;
    }

    folded += ch;
    currentLineBytes += chBytes;
  }

  return folded;
}

export function generateIcs(days: CalendarDay[], options: IcsOptions): string {
  const { locale, baseUrl, feedName, mode, resolveIcon, dtstamp } = options;

  const filtered = days.filter(day => {
    if (mode === 'major') {
      return day.rank === 'red-cross' || day.rank === 'black-cross';
    }
    return day.allTitles.length > 0 || (day.fasting !== 'none' && day.fasting !== 'fast-free');
  });

  const now = dtstamp || new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const escapedFeedName = escapeIcsText(feedName);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Calendar Ortodox//Orthodox ICS Generator//RO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `NAME:${escapedFeedName}`,
    `X-WR-CALNAME:${escapedFeedName}`,
    `X-WR-TIMEZONE:${locale.timezone}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D'
  ];

  for (const day of filtered) {
    const [y, m, d] = day.date.split('-').map(Number);
    const dtstart = `${day.date.replace(/-/g, '')}`;
    const nextDateObj = addDays(new Date(Date.UTC(y, m - 1, d)), 1);
    const ny = nextDateObj.getUTCFullYear();
    const nm = String(nextDateObj.getUTCMonth() + 1).padStart(2, '0');
    const nd = String(nextDateObj.getUTCDate()).padStart(2, '0');
    const dtend = `${ny}${nm}${nd}`;

    const prefixParts = [getFeastEmoji(day.rank), getFastingEmoji(day.fasting)].filter(Boolean);
    const titleText = day.title || day.fastingLabel;
    const summary = escapeIcsText(prefixParts.length ? `${prefixParts.join(' ')} ${titleText}` : titleText);

    const descParts: string[] = [];
    if (day.rank === 'red-cross') {
      descParts.push(`🔴 ${locale.labels.redCross}`);
    } else if (day.rank === 'black-cross') {
      descParts.push(`⚫ ${locale.labels.blackCross}`);
    }

    if (day.fastingLabel) {
      const fastingEmoji = getFastingEmoji(day.fasting);
      const fastingPrefix = fastingEmoji ? fastingEmoji + ' ' : '';
      if (day.fasting === 'none') {
        descParts.push(`${fastingPrefix}${day.fastingLabel}`);
      } else {
        descParts.push(`${fastingPrefix}Post: ${day.fastingLabel}`);
      }
    }

    if (day.allTitles.length > 1) {
      const extra = day.allTitles.slice(1).join(', ');
      descParts.push(extra);
    }

    if (day.note) {
      descParts.push(day.note);
    }

    if (day.iconPageUrl) {
      descParts.push(`Icoană: ${day.iconPageUrl}`);
    }

    if (day.sourceUrl) {
      descParts.push(`Sinaxar: ${day.sourceUrl}`);
    }

    const dayUrl = `${baseUrl}/#${day.date}`;
    descParts.push(dayUrl);

    const description = escapeIcsText(descParts.join('\n'));
    const uid = `${locale.code}-${day.date}@calendar-ortodox`;
    const icon = resolveIcon(day);

    const categoriesList = [
      day.rank,
      day.category,
      day.fasting
    ].filter(Boolean).map(c => escapeIcsText(c)).join(',');

    lines.push(
      'BEGIN:VEVENT',
      `DTSTAMP:${now}`,
      `UID:${uid}`,
      `DTSTART;VALUE=DATE:${dtstart}`,
      `DTEND;VALUE=DATE:${dtend}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `URL:${dayUrl}`,
      `IMAGE;VALUE=URI;DISPLAY=BADGE;FMTTYPE=${icon.mimeType}:${icon.url}`,
      `ATTACH;FMTTYPE=${icon.mimeType}:${icon.url}`,
      `CATEGORIES:${categoriesList}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  return lines.map(line => foldLine(line)).join('\r\n') + '\r\n';
}
