import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrthodoxEaster, getFastingType } from '../src/paschalion.ts';
import { buildYearCalendar, loadLocale } from '../src/calendar.ts';
import { parseDoxologiaMonthHtml } from '../src/scrape-doxologia.ts';
import { parsePatriarhiaHtml, parseIcoanePangarMonthHtml, parseIcoanePangarDayHtml } from '../src/sync-ro.ts';
import path from 'node:path';

test('getOrthodoxEaster for years 2024-2030', () => {
  const cases: [number, string][] = [
    [2024, '2024-05-05'],
    [2025, '2025-04-20'],
    [2026, '2026-04-12'],
    [2027, '2027-05-02'],
    [2028, '2028-04-16'],
    [2029, '2029-04-08'],
    [2030, '2030-04-28'],
  ];

  for (const [year, expectedIso] of cases) {
    const easter = getOrthodoxEaster(year);
    const iso = easter.toISOString().split('T')[0];
    assert.equal(iso, expectedIso, `Easter for ${year}`);
  }
});

test('BOR fasting rules for key dates in 2026', () => {
  const easter2026 = getOrthodoxEaster(2026);

  const cases: [string, string, string][] = [
    ['2026-01-01', 'fast-free', 'Jan 1 fast-free'],
    ['2026-01-05', 'strict', 'Jan 5 strict'],
    ['2026-04-05', 'fish', 'Palm Sunday fish'],
    ['2026-04-10', 'strict', 'Great Friday strict'],
    ['2026-04-15', 'fast-free', 'Bright Week fast-free'],
    ['2026-08-06', 'fish', 'Transfiguration fish'],
    ['2026-08-04', 'strict', 'Dormition Fast weekday strict'],
    ['2026-03-04', 'strict', 'ordinary Wednesday strict'],
  ];

  for (const [dateStr, expectedFast, label] of cases) {
    const date = new Date(dateStr + 'T00:00:00Z');
    const fast = getFastingType(date, easter2026);
    assert.equal(fast, expectedFast, label);
  }
});

test('buildYearCalendar on ro.json for 2026 and leap 2028', async () => {
  const localePath = path.join(process.cwd(), 'data/locales/ro.json');
  const locale = await loadLocale(localePath);

  const cal2026 = buildYearCalendar(locale, 2026);
  assert.equal(cal2026.length, 365);

  const majorFeasts2026: [string, string][] = [
    ['2026-04-12', 'Pascha'],
    ['2026-04-05', 'Floriile'],
    ['2026-05-31', 'Rusalii'],
    ['2026-12-25', 'Crăciun'],
    ['2026-11-30', 'Sf. Andrei'],
    ['2026-12-06', 'Sf. Nicolae'],
  ];

  for (const [dateStr, name] of majorFeasts2026) {
    const day = cal2026.find(d => d.date === dateStr);
    assert.ok(day, `Found ${name} at ${dateStr}`);
    assert.equal(day.rank, 'red-cross', `${name} is red-cross`);
  }

  const cal2028 = buildYearCalendar(locale, 2028);
  assert.equal(cal2028.length, 366, 'Leap year 2028 has 366 days');
});

test('override merging preserves red-cross rank and applies imageUrl', async () => {
  const localePath = path.join(process.cwd(), 'data/locales/ro.json');
  const locale = await loadLocale(localePath);

  const overrides = {
    '2026-12-25': {
      imageUrl: 'https://example.com/craciun.jpg',
      saintTitle: 'Extra Title'
    }
  };

  const cal = buildYearCalendar(locale, 2026, overrides);
  const christmas = cal.find(d => d.date === '2026-12-25');
  assert.ok(christmas);
  assert.equal(christmas.rank, 'red-cross', 'Rank preserved');
  assert.equal(christmas.imageUrl, 'https://example.com/craciun.jpg', 'Image URL applied');
});

test('parseDoxologiaMonthHtml on realistic HTML snippet', () => {
  const html = `
    <div class="views-row" data-day="25">
      <span class="day-number">25</span>
      <div class="saint-title">Nașterea Domnului</div>
      <img src="/sites/default/files/icoana.jpg" />
    </div>
  `;
  const parsed = parseDoxologiaMonthHtml(html, 2026, 12);
  const day25 = parsed['2026-12-25'];
  assert.ok(day25);
  assert.equal(day25.saintTitle, 'Nașterea Domnului');
  assert.equal(day25.imageUrl, '/sites/default/files/icoana.jpg');
});

test('parsePatriarhiaHtml parses copData JSON, red-cross, fasting and strips HTML', () => {
  const html = `
    <script>
      var copData = {
        "calendarData": {
          "12": [
            {
              "data_zilei": "20261225",
              "titlu_acf": "<span style=\\"color: #e52b34\\">† Nașterea Domnului</span>",
              "subtitlu_acf": "<p>Dezlegare la pește</p>",
              "featured_image": "https://example.com/craciun.jpg",
              "link": "https://example.com/craciun"
            }
          ]
        }
      };
    </script>
  `;
  const res = parsePatriarhiaHtml(html, 2026);
  const override = res['2026-12-25'];
  assert.ok(override);
  assert.equal(override.title, 'Nașterea Domnului');
  assert.equal(override.rank, 'red-cross');
  assert.equal(override.fasting, 'fish');
  assert.equal(override.imageUrl, 'https://example.com/craciun.jpg');
});

test('parseIcoanePangarMonthHtml extracts day number, imageUrl and iconPageUrl', () => {
  const html = `
    <article class="agenda-item">
      <span class="agenda-dnum">25</span>
      <img src="/storage/catalog/icons/craciun.webp" />
    </article>
  `;
  const res = parseIcoanePangarMonthHtml(html, 2026, 12);
  const item = res['2026-12-25'];
  assert.ok(item);
  assert.equal(item.imageUrl, 'https://icoanepangar.ro/storage/catalog/icons/craciun.webp');
  assert.equal(item.iconPageUrl, 'https://icoanepangar.ro/calendar-ortodox/2026/12/25/');
});

test('parseIcoanePangarDayHtml extracts image from icon-art has-photo', () => {
  const html = `
    <a class="icon-art  has-photo" href="...">
      <img src="/storage/catalog/icoana-sfantul-ierarh-nicolae-sf74/icoana-sfantul-ierarh-nicolae-sf74-puGbD5TJ7-medium.webp">
    </a>
  `;
  const imgUrl = parseIcoanePangarDayHtml(html);
  assert.equal(imgUrl, 'https://icoanepangar.ro/storage/catalog/icoana-sfantul-ierarh-nicolae-sf74/icoana-sfantul-ierarh-nicolae-sf74-puGbD5TJ7-medium.webp');
});


