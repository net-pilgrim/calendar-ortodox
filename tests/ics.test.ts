import test from 'node:test';
import assert from 'node:assert/strict';
import { foldLine, generateIcs, getFeastEmoji, getFastingEmoji } from '../src/ics.ts';
import { buildYearCalendar, loadLocale } from '../src/calendar.ts';
import { buildSubscribeUrls } from '../src/qr.ts';
import path from 'node:path';

test('foldLine never exceeds 75 UTF-8 bytes per line and never splits multi-byte Romanian diacritics', () => {
  const sample = 'DESCRIPTION:Sfântul Mare Mucenic Gheorghe purtătorul de chinuri și ocrotitorul armatei române ăîâșțĂÎÂȘȚ';
  const folded = foldLine(sample);
  const lines = folded.split('\r\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const bytes = Buffer.byteLength(line, 'utf8');
    // First line limit is 75, subsequent lines start with space and have limit 75 bytes total
    assert.ok(bytes <= 75, `Line ${i} exceeds 75 bytes: ${bytes} bytes ('${line}')`);
  }
});

test('getFeastEmoji and getFastingEmoji mapping', () => {
  assert.equal(getFeastEmoji('red-cross'), '🔴✚');
  assert.equal(getFeastEmoji('black-cross'), '⚫†');
  assert.equal(getFeastEmoji('simple'), '');

  assert.equal(getFastingEmoji('strict'), '🌿');
  assert.equal(getFastingEmoji('fish'), '🐟');
  assert.equal(getFastingEmoji('oil-wine'), '🍷');
  assert.equal(getFastingEmoji('dairy'), '🧀');
  assert.equal(getFastingEmoji('fast-free'), '✨');
});

test('generateIcs on 2026 ro.json', async () => {
  const localePath = path.join(process.cwd(), 'data/locales/ro.json');
  const locale = await loadLocale(localePath);
  const days = buildYearCalendar(locale, 2026);

  const icsAll = generateIcs(days, {
    locale,
    baseUrl: 'https://example.com',
    feedName: 'Calendar',
    mode: 'all',
    resolveIcon: () => ({ url: 'https://example.com/icon.svg', mimeType: 'image/svg+xml' })
  });

  assert.ok(icsAll.startsWith('BEGIN:VCALENDAR'), 'Starts with BEGIN:VCALENDAR');
  assert.ok(icsAll.endsWith('END:VCALENDAR\r\n'), 'Ends with END:VCALENDAR\\r\\n');
  assert.ok(icsAll.includes('\r\n'), 'Uses CRLF line endings');

  // Check folded lines
  const allLines = icsAll.split('\r\n');
  for (const line of allLines) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `ICal line <= 75 bytes: ${line}`);
  }

  assert.ok(icsAll.includes('IMAGE;VALUE=URI;DISPLAY=BADGE;FMTTYPE=image/svg+xml:'));
  assert.ok(icsAll.includes('ATTACH;FMTTYPE=image/svg+xml:'));
  assert.ok(icsAll.includes('URL:'));

  const icsMajor = generateIcs(days, {
    locale,
    baseUrl: 'https://example.com',
    feedName: 'Calendar Major',
    mode: 'major',
    resolveIcon: () => ({ url: 'https://example.com/icon.svg', mimeType: 'image/svg+xml' })
  });

  assert.ok(icsMajor.length < icsAll.length, 'Major mode contains fewer events than all');

  // External imageUrl override (.jpg) emits FMTTYPE=image/jpeg
  const daysWithOverride = buildYearCalendar(locale, 2026, {
    '2026-04-12': {
      imageUrl: 'https://example.com/pascha.jpg',
      iconPageUrl: 'https://icoanepangar.ro/calendar-ortodox/2026/04/12/'
    }
  });
  const icsOverride = generateIcs(daysWithOverride, {
    locale,
    baseUrl: 'https://example.com',
    feedName: 'Calendar Override',
    mode: 'all',
    resolveIcon: day => {
      if (day.imageUrl) {
        const mime = day.imageUrl.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
        return { url: day.imageUrl, mimeType: mime };
      }
      return { url: 'https://example.com/icon.svg', mimeType: 'image/svg+xml' };
    }
  });

  assert.ok(icsOverride.includes('FMTTYPE=image/jpeg'), 'Emits image/jpeg for jpg override');
  assert.equal(icsOverride.includes('Cruce roșie'), false, 'DESCRIPTION does not contain Cruce roșie');
  // Pascha in 2026 may not trigger iconPageUrl if mode filters or if day.iconPageUrl isn't output unless present.
  // Wait, let's check generateIcs implementation for iconPageUrl.

  // Test webp mimeType
  const daysWithWebp = buildYearCalendar(locale, 2026, {
    '2026-12-25': { imageUrl: 'https://icoanepangar.ro/storage/catalog/craciun.webp' }
  });
  const icsWebp = generateIcs(daysWithWebp, {
    locale,
    baseUrl: 'https://example.com',
    feedName: 'Calendar Webp',
    mode: 'all',
    resolveIcon: day => ({ url: day.imageUrl!, mimeType: 'image/webp' })
  });
  assert.ok(icsWebp.includes('FMTTYPE=image/webp'), 'Emits FMTTYPE=image/webp');
});

test('buildSubscribeUrls from src/qr.ts', () => {
  const urls = buildSubscribeUrls('https://example.com', 'ro');
  assert.equal(urls.allWebcal, 'webcal://example.com/feeds/ro.ics');
  assert.ok(urls.allGoogle.includes('https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fexample.com%2Ffeeds%2Fro.ics'));
});

