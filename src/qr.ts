import { promises as fs } from 'node:fs';
import { join, relative } from 'node:path';
import QRCode from 'qrcode';

export interface QrFiles {
  allIos: string;
  allAndroid: string;
  majorIos: string;
  majorAndroid: string;
}

export function buildSubscribeUrls(baseUrl: string, localeCode: string) {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const webcalBase = normalizedBase.replace(/^https?:\/\//i, 'webcal://');

  const allHttps = `${normalizedBase}/feeds/${localeCode}.ics`;
  const allWebcal = `${webcalBase}/feeds/${localeCode}.ics`;
  const allGoogle = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(allWebcal)}`;

  const majorHttps = `${normalizedBase}/feeds/${localeCode}-major.ics`;
  const majorWebcal = `${webcalBase}/feeds/${localeCode}-major.ics`;
  const majorGoogle = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(majorWebcal)}`;

  return { allHttps, allWebcal, allGoogle, majorHttps, majorWebcal, majorGoogle };
}

export async function generateQrSvgs(baseUrl: string, localeCode: string, outQrDir: string): Promise<QrFiles> {
  await fs.mkdir(outQrDir, { recursive: true });

  const urls = buildSubscribeUrls(baseUrl, localeCode);

  const opts = {
    type: 'svg' as const,
    margin: 1,
    width: 260,
    color: { dark: '#3b1518', light: '#ffffff' },
  };

  const files = [
    { name: `${localeCode}-ios.svg`, url: urls.allWebcal },
    { name: `${localeCode}-android.svg`, url: urls.allGoogle },
    { name: `${localeCode}-major-ios.svg`, url: urls.majorWebcal },
    { name: `${localeCode}-major-android.svg`, url: urls.majorGoogle },
  ];

  for (const f of files) {
    const svgStr = await QRCode.toString(f.url, opts);
    await fs.writeFile(join(outQrDir, f.name), svgStr, 'utf8');
  }

  const relPath = (file: string) => {
    const r = relative(process.cwd(), join(outQrDir, file));
    return r.startsWith('.') ? r : `./${r}`;
  };

  return {
    allIos: relPath(`${localeCode}-ios.svg`),
    allAndroid: relPath(`${localeCode}-android.svg`),
    majorIos: relPath(`${localeCode}-major-ios.svg`),
    majorAndroid: relPath(`${localeCode}-major-android.svg`),
  };
}
