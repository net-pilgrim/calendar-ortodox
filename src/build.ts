import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadLocale, loadYearOverrides, buildYearCalendar } from './calendar.ts';
import { loadIconManifest, generateIconFiles, resolveIcon } from './icons.ts';
import { generateIcs } from './ics.ts';
import { generateQrSvgs, type QrFiles } from './qr.ts';

interface CliArgs {
  years: number[];
  baseUrl: string;
  out: string;
  locales: string[];
  noWeb: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const currentYear = new Date().getFullYear();
  const args: CliArgs = {
    years: [currentYear, currentYear + 1],
    baseUrl: process.env.BASE_URL || 'https://net-pilgrim.github.io/calendar-ortodox',
    out: 'dist',
    locales: [],
    noWeb: false
  };

  for (const arg of argv) {
    if (arg.startsWith('--years=')) {
      args.years = arg.replace('--years=', '').split(',').map(y => parseInt(y.trim(), 10)).filter(y => !isNaN(y));
    } else if (arg.startsWith('--base-url=')) {
      args.baseUrl = arg.replace('--base-url=', '').trim();
    } else if (arg.startsWith('--out=')) {
      args.out = arg.replace('--out=', '').trim();
    } else if (arg.startsWith('--locales=')) {
      args.locales = arg.replace('--locales=', '').split(',').map(l => l.trim()).filter(Boolean);
    } else if (arg === '--no-web') {
      args.noWeb = true;
    }
  }

  return args;
}

export async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outDir = path.resolve(args.out);
  const iconsOutDir = path.join(outDir, 'icons');
  const feedsOutDir = path.join(outDir, 'feeds');
  const dataOutDir = path.join(outDir, 'data');

  await fs.mkdir(iconsOutDir, { recursive: true });
  await fs.mkdir(feedsOutDir, { recursive: true });
  await fs.mkdir(dataOutDir, { recursive: true });

  // 1. Load icon manifest and generate SVG icons
  const manifestPath = path.resolve('data/icons/manifest.json');
  let iconManifestMap = new Map<string, any>();
  try {
    iconManifestMap = await loadIconManifest(manifestPath);
    await generateIconFiles(iconManifestMap, iconsOutDir);
  } catch (err) {
    console.warn('Warning: Could not load or generate icon manifest:', err);
  }

  const iconUrls: Record<string, string> = {};
  for (const [slug] of iconManifestMap) {
    iconUrls[slug] = `./icons/${slug}.svg`;
  }
  iconUrls['default'] = `./icons/default.svg`;

  // 2. Discover or load locales
  let localeCodes = args.locales;
  const localesDir = path.resolve('data/locales');
  if (localeCodes.length === 0) {
    try {
      const files = await fs.readdir(localesDir);
      localeCodes = files.filter(f => f.endsWith('.json')).map(f => path.basename(f, '.json'));
    } catch {
      localeCodes = ['ro'];
    }
  }

  let feedsWrittenCount = 0;

  for (const code of localeCodes) {
    const localePath = path.join(localesDir, `${code}.json`);
    const localeConfig = await loadLocale(localePath);

    const qrFiles = await generateQrSvgs(args.baseUrl, code, path.join(outDir, 'qr'));

    const overridesDir = path.resolve('data/overrides');
    const allDays: any[] = [];

    for (const year of args.years) {
      const overrides = await loadYearOverrides(overridesDir, code, year);
      const yearDays = buildYearCalendar(localeConfig, year, overrides);
      allDays.push(...yearDays);

      // Generate per-year ICS feed
      const yearIcs = generateIcs(yearDays, {
        locale: localeConfig,
        baseUrl: args.baseUrl,
        feedName: `${localeConfig.name} ${year}`,
        mode: 'all',
        resolveIcon: (d) => resolveIcon(d, args.baseUrl, iconManifestMap)
      });
      await fs.writeFile(path.join(feedsOutDir, `${code}-${year}.ics`), yearIcs, 'utf8');
      feedsWrittenCount++;
    }

    // Generate full & major ICS feeds
    const fullIcs = generateIcs(allDays, {
      locale: localeConfig,
      baseUrl: args.baseUrl,
      feedName: localeConfig.labels.feedTitle,
      mode: 'all',
      resolveIcon: (d) => resolveIcon(d, args.baseUrl, iconManifestMap)
    });
    await fs.writeFile(path.join(feedsOutDir, `${code}.ics`), fullIcs, 'utf8');
    feedsWrittenCount++;

    const majorIcs = generateIcs(allDays, {
      locale: localeConfig,
      baseUrl: args.baseUrl,
      feedName: localeConfig.labels.feedTitleMajor,
      mode: 'major',
      resolveIcon: (d) => resolveIcon(d, args.baseUrl, iconManifestMap)
    });
    await fs.writeFile(path.join(feedsOutDir, `${code}-major.ics`), majorIcs, 'utf8');
    feedsWrittenCount++;

    // Write compact JSON for web UI
    const compactDays = allDays.map(d => ({
      date: d.date,
      title: d.title,
      allTitles: d.allTitles,
      rank: d.rank,
      fasting: d.fasting,
      fastingLabel: d.fastingLabel,
      iconSlug: d.iconSlug,
      category: d.category,
      note: d.note,
      imageUrl: d.imageUrl,
      iconPageUrl: d.iconPageUrl,
      sourceUrl: d.sourceUrl,
      iconUrl: d.imageUrl ? d.imageUrl : `./icons/${d.iconSlug}.svg`
    }));

    await fs.writeFile(path.join(dataOutDir, `${code}.json`), JSON.stringify(compactDays), 'utf8');
  }

  // 3. Write meta.json
  const metaObj = {
    baseUrl: args.baseUrl,
    defaultLocale: localeCodes[0] || 'ro',
    locales: localeCodes
  };
  await fs.writeFile(path.join(dataOutDir, 'meta.json'), JSON.stringify(metaObj), 'utf8');

  // 4. Run Vite build unless --no-web is passed
  if (!args.noWeb) {
    const { build: viteBuild } = await import('vite');
    await viteBuild({
      configFile: path.resolve('vite.config.ts'),
      build: {
        outDir: path.resolve(outDir),
        emptyOutDir: false
      }
    });
  }

  // 5. Log concise build summary
  console.log(`Build complete! Locales: [${localeCodes.join(', ')}], Years: [${args.years.join(', ')}], Icons: ${iconManifestMap.size}, Feeds written: ${feedsWrittenCount}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error('Build failed:', err);
    process.exit(1);
  });
}
