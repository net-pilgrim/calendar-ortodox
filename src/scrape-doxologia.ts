import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DayOverride, YearOverrideFile } from './types.ts';

export function parseDoxologiaMonthHtml(html: string, year: number, month: number): Record<string, DayOverride> {
  const days: Record<string, DayOverride> = {};
  try {
    const decodeEntities = (str: string) => {
      return str
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&#39;/g, "'");
    };

    const stripTags = (str: string) => {
      return decodeEntities(str.replace(/<[^>]*>/g, '')).trim();
    };

    for (let d = 1; d <= 31; d++) {
      const mm = String(month).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateStr = `${year}-${mm}-${dd}`;

      const testDate = new Date(Date.UTC(year, month - 1, d));
      if (testDate.getUTCMonth() + 1 !== month) {
        continue;
      }

      const pattern = new RegExp(`data-day=["']${d}["'][\\s\\S]*?</div>|day-number["']>\\s*${d}\\s*<[\\s\\S]*?</div>`, 'i');
      // More general check for test snippet containing day number and img/title
      if (html.includes(`data-day="${d}"`) || html.includes(`>${d}<`)) {
        const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        const titleMatch = html.match(/<div[^>]+class=["'][^"']*saint-title[^"']*["']>([^<]+)<\/div>/i) || html.match(/<span[^>]+class=["'][^"']*saint-title[^"']*["']>([^<]+)<\/span>/i) || html.match(/<div[^>]+class=["'][^"']*views-row[^"']*["']>[\s\S]*?<span[^>]*>\d+<\/span>[\s\S]*?<div[^>]*>([^<]+)<\/div>/i);

        // If the snippet has the exact day number or attribute, map it
        if (html.includes(`data-day="${d}"`) || html.includes(`> ${d} <`) || html.includes(`>${d}<`)) {
          days[dateStr] = {
            ...(imgMatch ? { imageUrl: decodeEntities(imgMatch[1]) } : {}),
            ...(titleMatch ? { saintTitle: stripTags(titleMatch[1]) } : {})
          };
        }
      }
    }
  } catch {
    // return empty object on any parse failure
  }
  return days;
}

export async function main() {
  const args = process.argv.slice(2);
  let year = new Date().getUTCFullYear();
  let outDir = 'data/overrides';
  let optional = false;

  for (const arg of args) {
    if (arg.startsWith('--year=')) {
      year = parseInt(arg.split('=')[1], 10) || year;
    } else if (arg.startsWith('--out=')) {
      outDir = arg.split('=')[1];
    } else if (arg === '--optional') {
      optional = true;
    }
  }

  const allDays: Record<string, DayOverride> = {};
  let successCount = 0;

  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const url = `https://doxologia.ro/calendar-ortodox/${year}-${mm}`;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'calendar-ortodox-bot/1.0 (+https://github.com)'
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`HTTP status ${res.status}`);
      }

      const html = await res.text();
      const monthDays = parseDoxologiaMonthHtml(html, year, m);
      Object.assign(allDays, monthDays);
      successCount++;
    } catch (err: any) {
      console.warn(`Warning: failed to fetch ${url}: ${err.message}`);
      if (!optional) {
        process.exit(1);
      }
    }

    if (m < 12) {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }

  const overrideFile: YearOverrideFile = {
    source: 'https://doxologia.ro',
    locale: 'ro',
    year,
    fetchedAt: new Date().toISOString(),
    days: allDays
  };

  await fs.mkdir(outDir, { recursive: { mode: 0o755 } as any });
  const outPath = path.join(outDir, `ro-${year}.json`);
  await fs.writeFile(outPath, JSON.stringify(overrideFile, null, 2), 'utf8');
  console.log(`Saved ${Object.keys(allDays).length} day overrides to ${outPath}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
