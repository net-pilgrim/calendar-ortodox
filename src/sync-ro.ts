import fs from 'node:fs/promises';
import path from 'node:path';
import type { DayOverride, YearOverrideFile, FeastRank, FastingType } from './types.ts';

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8211;/g, '–')
    .replace(/&#8217;/g, '’')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function parsePatriarhiaHtml(html: string, year: number): Record<string, DayOverride> {
  const result: Record<string, DayOverride> = {};
  const match = html.match(/var\s+copData\s*=\s*(\{[\s\S]*?\});/);
  if (!match) return result;

  let copData: any;
  try {
    copData = JSON.parse(match[1]);
  } catch {
    return result;
  }

  const calendarData = copData?.calendarData;
  if (!calendarData || typeof calendarData !== 'object') return result;

  for (const monthKey of Object.keys(calendarData)) {
    const monthEntries = calendarData[monthKey];
    if (!Array.isArray(monthEntries)) continue;

    for (const entry of monthEntries) {
      const dataZilei = String(entry.data_zilei || '');
      if (!dataZilei.startsWith(String(year))) continue;

      const yyyy = dataZilei.slice(0, 4);
      const mm = dataZilei.slice(4, 6);
      const dd = dataZilei.slice(6, 8);
      const dateStr = `${yyyy}-${mm}-${dd}`;

      let rawTitle = String(entry.titlu_acf || '');
      // Strip HTML tags
      rawTitle = rawTitle.replace(/<[^>]*>/g, '');
      rawTitle = decodeHtmlEntities(rawTitle);
      // Remove leading (†) / †) / †
      rawTitle = rawTitle.replace(/^[\(\s]*†[\)\s]*/, '').trim();
      // Collapse whitespace
      rawTitle = rawTitle.replace(/\s+/g, ' ');

      const subtitlu = decodeHtmlEntities(String(entry.subtitlu_acf || '').replace(/<[^>]*>/g, '').trim());

      // Detect rank
      let rank: FeastRank = 'simple';
      const originalTitlu = String(entry.titlu_acf || '');
      if (
        originalTitlu.includes('#e52b34') ||
        originalTitlu.includes('color: #') ||
        originalTitlu.includes('color:#') ||
        entry.crucea_zilei === 'rosie' ||
        entry.crucea_zilei === 'red'
      ) {
        rank = 'red-cross';
      } else if (originalTitlu.includes('†') || originalTitlu.includes('✚') || entry.crucea_zilei) {
        rank = 'black-cross';
      }

      // Detect fasting
      const textForFasting = (rawTitle + ' ' + subtitlu).toLowerCase();
      let fasting: FastingType | undefined = undefined;
      if (textForFasting.includes('dezlegare la pește') || textForFasting.includes('dezlegare la peste')) {
        fasting = 'fish';
      } else if (textForFasting.includes('dezlegare la ulei')) {
        fasting = 'oil-wine';
      } else if (textForFasting.includes('dezlegare la ouă') || textForFasting.includes('dezlegare la brânză') || textForFasting.includes('dezlegare la branza')) {
        fasting = 'dairy';
      } else if (textForFasting.includes('harți') || textForFasting.includes('harti')) {
        fasting = 'fast-free';
      } else if (textForFasting.includes('post negru') || textForFasting.includes('(post') || textForFasting.includes('. post)') || textForFasting.includes('zi de post')) {
        fasting = 'strict';
      }

      result[dateStr] = {
        title: rawTitle || undefined,
        allTitles: rawTitle ? [rawTitle] : undefined,
        rank,
        fasting,
        note: subtitlu || undefined,
        imageUrl: entry.featured_image || undefined,
        sourceUrl: entry.link || undefined
      };
    }
  }

  return result;
}

export function parseIcoanePangarDayHtml(html: string): string | undefined {
  const match = html.match(/class\s*=\s*"[^"]*icon-art\s+has-photo[^"]*"/);
  if (!match) return undefined;
  // Extract img src inside or near this block
  const imgMatch = html.match(/<img[^>]+src="(\/storage\/catalog\/[^"]+)"/);
  if (imgMatch) {
    return `https://icoanepangar.ro${imgMatch[1]}`;
  }
  return undefined;
}

export function parseIcoanePangarMonthHtml(html: string, year: number, month: number): Record<string, { imageUrl?: string; iconPageUrl: string }> {
  const result: Record<string, { imageUrl?: string; iconPageUrl: string }> = {};
  const mm = String(month).padStart(2, '0');

  // Match article blocks or agenda items
  const articleRegex = /<article[^>]*>([\s\S]*?)<\/article>/g;
  let match: RegExpExecArray | null;

  while ((match = articleRegex.exec(html)) !== null) {
    const block = match[1];

    // Extract day number
    let ddStr = '';
    const hrefMatch = block.match(new RegExp(`/calendar-ortodox/${year}/${mm}/(\\d{2})/`));
    if (hrefMatch) {
      ddStr = hrefMatch[1];
    } else {
      const dnumMatch = block.match(/<span class="agenda-dnum"[^>]*>(\d{1,2})<\/span>/);
      if (dnumMatch) {
        ddStr = dnumMatch[1].padStart(2, '0');
      }
    }

    if (!ddStr) continue;

    const dateStr = `${year}-${mm}-${ddStr}`;
    const iconPageUrl = `https://icoanepangar.ro/calendar-ortodox/${year}/${mm}/${ddStr}/`;

    // Extract image
    let imgUrl: string | undefined = undefined;
    const dataImgMatch = block.match(/data-img="(\/storage\/catalog\/[^"]+)"/);
    if (dataImgMatch) {
      imgUrl = `https://icoanepangar.ro${dataImgMatch[1]}`;
    } else {
      const srcMatch = block.match(/<img[^>]+src="(\/storage\/catalog\/[^"]+)"/);
      if (srcMatch) {
        imgUrl = `https://icoanepangar.ro${srcMatch[1]}`;
      }
    }

    result[dateStr] = {
      imageUrl: imgUrl,
      iconPageUrl
    };
  }

  return result;
}

export async function main() {
  const args = process.argv.slice(2);
  let year = new Date().getFullYear();
  let outDir = 'data/overrides';
  let optional = false;

  for (const arg of args) {
    if (arg.startsWith('--year=')) {
      year = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--out=')) {
      outDir = arg.split('=')[1];
    } else if (arg === '--optional') {
      optional = true;
    }
  }

  console.log(`Syncing BOR data for year ${year}...`);

  let patriarhiaHtml = '';
  try {
    const res = await fetch('https://calendar.patriarhia.ro/');
    if (!res.ok) throw new Error(`HTTP ${res.status} from calendar.patriarhia.ro`);
    patriarhiaHtml = await res.text();
  } catch (err) {
    if (optional) {
      console.warn(`Warning: failed to fetch Patriarhia calendar (optional):`, err);
      return;
    }
    throw err;
  }

  const overrides = parsePatriarhiaHtml(patriarhiaHtml, year);
  let daysCount = Object.keys(overrides).length;
  let iconsCount = 0;

  // Fetch IcoanePangar months 01..12
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const url = `https://icoanepangar.ro/calendar-ortodox/${year}/${mm}/`;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const monthHtml = await res.text();
        const pangarMap = parseIcoanePangarMonthHtml(monthHtml, year, m);
        for (const [dateStr, pangarData] of Object.entries(pangarMap)) {
          if (!overrides[dateStr]) {
            overrides[dateStr] = {};
          }
          if (pangarData.imageUrl) {
            overrides[dateStr].imageUrl = pangarData.imageUrl;
            iconsCount++;
          }
          if (pangarData.iconPageUrl) {
            overrides[dateStr].iconPageUrl = pangarData.iconPageUrl;
          }
        }

        // For days marked data-has-models="1" where month page didn't yield an imageUrl, fetch day page
        for (const [dateStr, pangarData] of Object.entries(pangarMap)) {
          if (!pangarData.imageUrl) {
            // Check if day had data-has-models="1" or similar in monthHtml, or just try fetching
            // Let's check monthHtml for data-has-models="1" for this date
            const [yyyy, mmStr, ddStr] = dateStr.split('-');
            const dayHasModelsRegex = new RegExp(`data-has-models="1"[^>]*href="[^"]*${yyyy}/${mmStr}/${ddStr}/"|href="[^"]*${yyyy}/${mmStr}/${ddStr}/"[^>]*data-has-models="1"`);
            // Or simpler: any article for this day with data-has-models="1"
            const dayArticleRegex = new RegExp(`<article[^>]*data-has-models="1"[^>]*>([\\s\\S]*?${yyyy}/${mmStr}/${ddStr}/[\\s\\S]*?)<\/article>`);
            if (dayHasModelsRegex.test(monthHtml) || monthHtml.includes(`${yyyy}/${mmStr}/${ddStr}/`)) {
              try {
                const dayUrl = pangarData.iconPageUrl;
                const dayRes = await fetch(dayUrl);
                if (dayRes.ok) {
                  const dayHtml = await dayRes.text();
                  const dayImg = parseIcoanePangarDayHtml(dayHtml);
                  if (dayImg) {
                    overrides[dateStr].imageUrl = dayImg;
                    iconsCount++;
                  }
                }
              } catch {}
              await new Promise((resolve) => setTimeout(resolve, 100));
            }
          }
        }
      }
    } catch (err) {
      if (!optional) {
        console.warn(`Warning: failed to fetch IcoanePangar for ${year}-${mm}:`, err);
      }
    }

    // 150ms delay
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  const fileData: YearOverrideFile = {
    source: 'calendar.patriarhia.ro + icoanepangar.ro',
    locale: 'ro',
    year,
    fetchedAt: new Date().toISOString(),
    days: overrides
  };

  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `ro-${year}.json`);
  await fs.writeFile(outPath, JSON.stringify(fileData, null, 2), 'utf8');

  console.log(`Synced ${daysCount} days from Patriarhia, found ${iconsCount} icons from IcoanePangar. Written to ${outPath}`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
